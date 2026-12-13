// The time delta, its adjustment clock and the card drag's bounds (SCORE-1, INP-4, LINE-3; Matt, Dec 13).
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clampOffset } from './card-drag'
import { TimeDelta } from './TimeDelta'
import { DELTA_FADE_MS, DELTA_HOLD_MS, useAdjustmentDelta } from './use-adjustment-delta'

describe('time delta', () => {
  it('shows time added in red with a plus', () => {
    render(<TimeDelta deltaS={0.4249} />)
    const delta = screen.getByTestId('time-delta')
    expect(delta).toHaveTextContent('+0.42s')
    expect(delta).toHaveClass('time-delta-added')
    expect(delta).toHaveAccessibleName('This change makes the lap 0.42 seconds slower')
  })

  it('shows time saved in green with a minus', () => {
    render(<TimeDelta deltaS={-1.236} />)
    const delta = screen.getByTestId('time-delta')
    expect(delta).toHaveTextContent('−1.24s')
    expect(delta).toHaveClass('time-delta-saved')
  })

  it('shows a grey 0.00 for a change that rounds to nothing', () => {
    render(<TimeDelta deltaS={-0.004} />)
    expect(screen.getByTestId('time-delta')).toHaveTextContent(/^0\.00s$/)
    expect(screen.getByTestId('time-delta')).toHaveClass('time-delta-even')
  })

  it('fades out while not shown', () => {
    render(<TimeDelta deltaS={0.2} shown={false} />)
    expect(screen.getByTestId('time-delta')).toHaveClass('time-delta-fading')
  })
})

describe('adjustment delta', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())
  const start = (lap = 60) => renderHook(({ lap, ctx }) => useAdjustmentDelta(lap, ctx), { initialProps: { lap, ctx: 'inputs' } })

  it('shows nothing until the lap time changes', () => {
    expect(start().result.current).toBeNull()
  })

  it('measures from the lap time when the adjustment began, across several changes', () => {
    const hook = start()
    hook.rerender({ lap: 60.3, ctx: 'inputs' })
    expect(hook.result.current).toEqual({ deltaS: expect.closeTo(0.3, 9), shown: true })
    act(() => vi.advanceTimersByTime(DELTA_HOLD_MS - 100))
    hook.rerender({ lap: 59.8, ctx: 'inputs' })
    expect(hook.result.current?.deltaS).toBeCloseTo(-0.2, 9)
  })

  it('fades a moment after the last change, then the next adjustment starts from zero', () => {
    const hook = start()
    hook.rerender({ lap: 60.5, ctx: 'inputs' })
    act(() => vi.advanceTimersByTime(DELTA_HOLD_MS))
    expect(hook.result.current).toEqual({ deltaS: expect.closeTo(0.5, 9), shown: false })
    act(() => vi.advanceTimersByTime(DELTA_FADE_MS))
    expect(hook.result.current).toBeNull()
    hook.rerender({ lap: 60.4, ctx: 'inputs' })
    expect(hook.result.current?.deltaS).toBeCloseTo(-0.1, 9)
  })

  it('stays up while a pointer is held down, and fades after it lifts', () => {
    const hook = start()
    hook.rerender({ lap: 60.5, ctx: 'inputs' })
    fireEvent.pointerDown(window)
    act(() => vi.advanceTimersByTime(DELTA_HOLD_MS * 3))
    expect(hook.result.current?.shown).toBe(true)
    fireEvent.pointerUp(window)
    act(() => vi.advanceTimersByTime(DELTA_HOLD_MS + DELTA_FADE_MS))
    expect(hook.result.current).toBeNull()
  })

  it('takes another tool or mode as a new starting point, not an adjustment', () => {
    const hook = start()
    hook.rerender({ lap: 60.5, ctx: 'inputs' })
    hook.rerender({ lap: 59, ctx: 'line' })
    expect(hook.result.current).toBeNull()
    hook.rerender({ lap: 59.2, ctx: 'line' })
    expect(hook.result.current?.deltaS).toBeCloseTo(0.2, 9)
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
