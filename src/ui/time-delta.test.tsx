// The time delta and the card drag's bounds (SCORE-1, INP-4, LINE-3; Matt, Dec 13).
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { clampOffset } from './card-drag'
import { TimeDelta } from './TimeDelta'

describe('time delta', () => {
  it('shows time added in red with a plus', () => {
    render(<TimeDelta deltaS={0.4249} />)
    const delta = screen.getByTestId('time-delta')
    expect(delta).toHaveTextContent('+0.42s')
    expect(delta).toHaveClass('time-delta-added')
    expect(delta).toHaveAccessibleName('0.42 seconds slower than the optimal inputs')
  })

  it('shows time saved in green with a minus', () => {
    render(<TimeDelta deltaS={-1.236} />)
    const delta = screen.getByTestId('time-delta')
    expect(delta).toHaveTextContent('−1.24s')
    expect(delta).toHaveClass('time-delta-saved')
  })

  it('hides a change that rounds to nothing', () => {
    render(<TimeDelta deltaS={-0.004} />)
    expect(screen.queryByTestId('time-delta')).not.toBeInTheDocument()
  })
})

describe('card drag bounds', () => {
  const bounds = { left: 0, top: 0, width: 400, height: 800 }
  const card = { left: 12, top: 600, width: 300, height: 150 }

  it('lets the card go anywhere inside', () => {
    expect(clampOffset({ x: 50, y: -300 }, card, { x: 0, y: 0 }, bounds)).toEqual({ x: 50, y: -300 })
  })

  it('stops the card at every edge, measured from where it sits now', () => {
    expect(clampOffset({ x: 500, y: 500 }, card, { x: 0, y: 0 }, bounds)).toEqual({ x: 88, y: 50 })
    expect(clampOffset({ x: -500, y: -900 }, card, { x: 0, y: 0 }, bounds)).toEqual({ x: -12, y: -600 })
    expect(clampOffset({ x: 500, y: 0 }, { ...card, left: 62 }, { x: 50, y: 0 }, bounds)).toEqual({ x: 88, y: 0 })
  })

  it('keeps the top-left corner in when the card is bigger than its bounds', () => {
    expect(clampOffset({ x: 30, y: 30 }, { ...card, width: 600 }, { x: 0, y: 0 }, bounds)).toEqual({ x: -12, y: 30 })
  })
})
