import { useCallback, useEffect, useMemo, useState } from 'react'
import './App.css'

type Direction = 'up' | 'right' | 'down' | 'left'
type TileKind = 'arrow' | 'vine' | 'lock' | 'flower' | 'crystal'
type Power = 'bloomBomb' | 'refresh' | 'crystalPulse'

type Tile = {
  id: number
  kind: TileKind
  direction?: Direction
  color: string
  hp?: number
}

const size = 8
const directions: Direction[] = ['up', 'right', 'down', 'left']
const palette = ['pink', 'blue', 'green', 'gold', 'red', 'violet']
const vector: Record<Direction, [number, number]> = {
  up: [-1, 0],
  right: [0, 1],
  down: [1, 0],
  left: [0, -1],
}

const arrowGlyph: Record<Direction, string> = {
  up: '↑',
  right: '→',
  down: '↓',
  left: '←',
}

let nextId = 1

function randomItem<T>(items: T[]) {
  return items[Math.floor(Math.random() * items.length)]
}

function makeArrow(): Tile {
  return {
    id: nextId++,
    kind: 'arrow',
    direction: randomItem(directions),
    color: randomItem(palette),
  }
}

function makeSpecial(index: number): Tile {
  if (index % 19 === 0) return { id: nextId++, kind: 'lock', color: 'ice', hp: 2 }
  if (index % 11 === 0) return { id: nextId++, kind: 'vine', color: 'vine', hp: 2 }
  if (index % 13 === 0) return { id: nextId++, kind: 'crystal', color: 'blue' }
  if (index % 17 === 0) return { id: nextId++, kind: 'flower', color: 'pink' }
  return makeArrow()
}

function createBoard() {
  return Array.from({ length: size * size }, (_, index) => makeSpecial(index + Math.floor(Math.random() * 5)))
}

function refill(board: Array<Tile | null>) {
  return board.map((tile) => tile ?? makeArrow())
}

function App() {
  const [board, setBoard] = useState<Array<Tile | null>>(() => createBoard())
  const [score, setScore] = useState(0)
  const [combo, setCombo] = useState(1)
  const [energy, setEnergy] = useState(5)
  const [moves, setMoves] = useState(24)
  const [flowers, setFlowers] = useState(0)
  const [crystals, setCrystals] = useState(0)
  const [vines, setVines] = useState(0)
  const [time, setTime] = useState(90)
  const [selectedPower, setSelectedPower] = useState<Power | null>(null)
  const [message, setMessage] = useState('Launch an arrow to bloom a line.')

  const goals = useMemo(
    () => ({
      flowers: 12,
      crystals: 10,
      vines: 16,
    }),
    [],
  )

  const finished = flowers >= goals.flowers && crystals >= goals.crystals && vines >= goals.vines
  const gameOver = time <= 0 || moves <= 0 || energy <= 0

  useEffect(() => {
    if (finished || gameOver) return
    const timer = window.setInterval(() => setTime((current) => Math.max(0, current - 1)), 1000)
    return () => window.clearInterval(timer)
  }, [finished, gameOver])

  const resetGame = useCallback(() => {
    setBoard(createBoard())
    setScore(0)
    setCombo(1)
    setEnergy(5)
    setMoves(24)
    setFlowers(0)
    setCrystals(0)
    setVines(0)
    setTime(90)
    setSelectedPower(null)
    setMessage('Launch an arrow to bloom a line.')
  }, [])

  const collectTile = useCallback((tile: Tile, multiplier: number) => {
    if (tile.kind === 'flower') setFlowers((value) => value + 1)
    if (tile.kind === 'crystal' || tile.kind === 'lock') setCrystals((value) => value + 1)
    if (tile.kind === 'vine') setVines((value) => value + 1)
    setScore((value) => value + 70 * multiplier + (tile.kind !== 'arrow' ? 110 : 0))
  }, [])

  const launchArrow = (index: number) => {
    if (finished || gameOver) return
    const origin = board[index]
    if (!origin) return

    if (selectedPower) {
      triggerPower(index, selectedPower)
      return
    }

    if (origin.kind !== 'arrow' || !origin.direction) {
      setMessage('Pick a glowing arrow tile, or arm a power-up first.')
      return
    }

    if (energy <= 0 || moves <= 0) return

    const [dr, dc] = vector[origin.direction]
    const nextBoard = [...board]
    const startRow = Math.floor(index / size)
    const startCol = index % size
    const hit = [index]

    let row = startRow + dr
    let col = startCol + dc
    while (row >= 0 && row < size && col >= 0 && col < size) {
      const targetIndex = row * size + col
      const target = nextBoard[targetIndex]
      if (target) {
        hit.push(targetIndex)
        if (target.kind === 'lock' && (target.hp ?? 1) > 1) {
          nextBoard[targetIndex] = { ...target, hp: (target.hp ?? 1) - 1 }
          break
        }
      }
      row += dr
      col += dc
    }

    const multiplier = Math.min(9, combo + Math.floor(hit.length / 4))
    hit.forEach((hitIndex) => {
      const tile = nextBoard[hitIndex]
      if (!tile) return
      if (tile.kind === 'lock' && (tile.hp ?? 1) > 1) return
      collectTile(tile, multiplier)
      nextBoard[hitIndex] = null
    })

    setBoard(refill(nextBoard))
    setCombo(multiplier)
    setEnergy((value) => Math.min(5, value - 1 + (hit.length >= 5 ? 1 : 0)))
    setMoves((value) => value - 1)
    setMessage(`Line rush cleared ${hit.length} tiles. Combo x${multiplier}.`)
  }

  const triggerPower = (index: number, power: Power) => {
    if (moves <= 0) return
    const nextBoard = [...board]
    const row = Math.floor(index / size)
    const col = index % size
    const affected: number[] = []

    if (power === 'refresh') {
      setBoard(refill(nextBoard.map((tile) => (tile?.kind === 'arrow' ? makeArrow() : tile))))
      setSelectedPower(null)
      setMoves((value) => value - 1)
      setMessage('The board shimmered into fresh arrows.')
      return
    }

    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        const tileIndex = r * size + c
        const distance = Math.abs(r - row) + Math.abs(c - col)
        if ((power === 'bloomBomb' && distance <= 1) || (power === 'crystalPulse' && (r === row || c === col))) {
          affected.push(tileIndex)
        }
      }
    }

    affected.forEach((tileIndex) => {
      const tile = nextBoard[tileIndex]
      if (!tile) return
      collectTile(tile, combo + 2)
      nextBoard[tileIndex] = null
    })

    setBoard(refill(nextBoard))
    setCombo((value) => Math.min(9, value + 2))
    setEnergy((value) => Math.max(0, value - 1))
    setMoves((value) => value - 1)
    setSelectedPower(null)
    setMessage(power === 'bloomBomb' ? 'Blossom bomb burst the cluster.' : 'Crystal pulse swept a cross beam.')
  }

  return (
    <main className="game-shell">
      <section className="left-panel" aria-label="Level goals">
        <div className="level-badge">Level 42</div>
        <h1>Arrow Bloom Rush</h1>
        <div className="goal-card">
          <span className="asset-icon flower">✿</span>
          <div>
            <strong>{flowers} / {goals.flowers}</strong>
            <small>flowers</small>
          </div>
        </div>
        <div className="goal-card">
          <span className="asset-icon crystal">◆</span>
          <div>
            <strong>{crystals} / {goals.crystals}</strong>
            <small>crystals</small>
          </div>
        </div>
        <div className="goal-card">
          <span className="asset-icon vine">✽</span>
          <div>
            <strong>{vines} / {goals.vines}</strong>
            <small>vines</small>
          </div>
        </div>
        <div className="moves">
          <span>Moves</span>
          <strong>{moves}</strong>
        </div>
        <button className="reset-button" type="button" onClick={resetGame}>Restart</button>
      </section>

      <section className="board-zone" aria-label="Arrow puzzle board">
        <div className="board">
          {board.map((tile, index) => (
            <button
              className={`tile ${tile?.kind ?? 'empty'} ${tile?.color ?? ''}`}
              key={tile?.id ?? index}
              type="button"
              onClick={() => launchArrow(index)}
              aria-label={`Tile ${index + 1}`}
            >
              {tile?.kind === 'arrow' && <span className="arrow">{arrowGlyph[tile.direction ?? 'up']}</span>}
              {tile?.kind === 'vine' && <span className="symbol">✿</span>}
              {tile?.kind === 'lock' && <span className="symbol">◆</span>}
              {tile?.kind === 'flower' && <span className="symbol">✿</span>}
              {tile?.kind === 'crystal' && <span className="symbol">◇</span>}
            </button>
          ))}
        </div>
        <div className="status-line">{finished ? 'Garden cleared. Rush complete.' : gameOver ? 'Run ended. Restart for another route.' : message}</div>
      </section>

      <section className="right-panel" aria-label="Score and power ups">
        <div className="score-card">
          <span>Score</span>
          <strong>{score.toLocaleString()}</strong>
        </div>
        <div className="combo">
          <strong>x{combo}</strong>
          <div>
            <span style={{ width: `${Math.min(100, combo * 12)}%` }} />
          </div>
        </div>
        <div className="clock">⏱ {Math.floor(time / 60)}:{String(time % 60).padStart(2, '0')}</div>
        <div className="energy">
          {Array.from({ length: 5 }, (_, index) => (
            <span className={index < energy ? 'filled' : ''} key={index} />
          ))}
        </div>
        <div className="power-tray">
          {([
            ['bloomBomb', '✿', 'Bomb'],
            ['refresh', '↻', 'Refresh'],
            ['crystalPulse', '◆', 'Pulse'],
          ] as const).map(([power, icon, label]) => (
            <button
              className={selectedPower === power ? 'armed' : ''}
              key={power}
              type="button"
              onClick={() => setSelectedPower((current) => current === power ? null : power)}
            >
              <span>{icon}</span>
              {label}
            </button>
          ))}
        </div>
      </section>
    </main>
  )
}

export default App
