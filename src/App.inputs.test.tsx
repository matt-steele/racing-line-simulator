// The Line / Inputs pill, the brake and throttle ribbons on the map and the ghost line, with
// editor mode off (PREF-5, INP-1 to INP-5, T-112).
import { act, fireEvent, render, screen } from '@testing-library/react'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { INITIAL_STATE, INITIAL_UI, useScenarioStore, useUiStore } from '@state'
import { DELTA_FADE_MS, DELTA_HOLD_MS } from '@ui'
import App from './App'

beforeAll(() => {
  // jsdom has no ResizeObserver; the track view only needs it to exist.
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
})

beforeEach(() => {
  useScenarioStore.setState(INITIAL_STATE)
  useUiStore.setState({ ...INITIAL_UI, editorOn: false })
})

/** The lap time shown in the outcomes strip. */
const lapTime = () => screen.getByTestId('outcome-time').textContent

describe('input ribbons on the map', () => {
  it('switches between the line points and the input circles, each labelled with its value', () => {
    render(<App />)
    expect(screen.getByRole('button', { name: 'Apex point, corner 1' })).toBeInTheDocument()
    expect(screen.queryByTestId('ribbon-b0-start')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('radio', { name: 'Inputs' }))
    expect(screen.queryByRole('button', { name: 'Apex point, corner 1' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Brake 1 start, \d+ percent$/ })).toHaveTextContent(/^\d+$/)
    expect(screen.getByRole('button', { name: /^Throttle 1 end, 100 percent$/ })).toHaveTextContent('100')
    expect(document.querySelectorAll('.ribbon-brake').length).toBeGreaterThan(0)
    expect(document.querySelectorAll('.ribbon-throttle').length).toBeGreaterThan(0)
  })

  it('hides the pill and the circles in track editor mode', () => {
    useUiStore.setState({ tool: 'inputs' })
    render(<App />)
    act(() => useUiStore.getState().setEditorOn(true))
    expect(screen.queryByRole('radiogroup', { name: 'Map tool' })).not.toBeInTheDocument()
    expect(screen.queryByTestId('ribbon-b0-start')).not.toBeInTheDocument()
  })

  it('shows no ghost line or time lost with the optimal inputs', () => {
    useUiStore.setState({ tool: 'inputs' })
    render(<App />)
    expect(screen.queryByTestId('ghost-line')).not.toBeInTheDocument()
    expect(screen.queryByTestId('time-delta')).not.toBeInTheDocument()
  })

  it('a brake well past its spot draws the ghost off the line and costs time; reset puts it back', () => {
    useUiStore.setState({ tool: 'inputs' })
    render(<App />)
    const optimal = lapTime()
    // 30 m: the defaults keep grip in hand (Dec 14), so a brake a little late can even gain time.
    act(() => useScenarioStore.getState().editRibbon('b0', { startShiftM: 30, endShiftM: 30 }))
    expect(screen.getByTestId('ghost-line')).toBeInTheDocument()
    expect(Number(lapTime())).toBeGreaterThan(Number(optimal))
    expect(screen.getByTestId('time-delta')).toHaveTextContent(/^\+\d+\.\d\ds$/)
    expect(screen.getByTestId('time-delta')).toHaveClass('time-delta-added')
    fireEvent.click(screen.getByRole('button', { name: 'Reset inputs' }))
    expect(lapTime()).toBe(optimal)
    expect(screen.queryByTestId('ghost-line')).not.toBeInTheDocument()
  })

  it('the delta shows only the adjustment in progress, then fades (SCORE-1; Matt, Dec 13)', () => {
    vi.useFakeTimers()
    try {
      useUiStore.setState({ tool: 'inputs' })
      render(<App />)
      // Step 1: a late brake fades the delta in, red; undoing it straight away is the same adjustment, back to 0.00.
      act(() => useScenarioStore.getState().editRibbon('b0', { startShiftM: 30, endShiftM: 30 }))
      expect(screen.getByTestId('time-delta')).toHaveClass('time-delta-added')
      fireEvent.click(screen.getByRole('button', { name: 'Reset inputs' }))
      expect(screen.getByTestId('time-delta')).toHaveTextContent(/^0\.00s$/)
      // Step 2: once the user stops, it fades out and goes.
      act(() => vi.advanceTimersByTime(DELTA_HOLD_MS))
      expect(screen.getByTestId('time-delta')).toHaveClass('time-delta-fading')
      act(() => vi.advanceTimersByTime(DELTA_FADE_MS))
      expect(screen.queryByTestId('time-delta')).not.toBeInTheDocument()
      // Step 3: the next adjustment starts from the lap time then, not from the optimal inputs.
      act(() => useScenarioStore.getState().editRibbon('b0', { startShiftM: 30, endShiftM: 30 }))
      act(() => vi.advanceTimersByTime(DELTA_HOLD_MS + DELTA_FADE_MS))
      act(() => useScenarioStore.getState().editRibbon('b0', { startShiftM: 0, endShiftM: 0 }))
      expect(screen.getByTestId('time-delta')).toHaveClass('time-delta-saved')
      // Step 4: switching tool shows another run, which is not an adjustment.
      act(() => vi.advanceTimersByTime(DELTA_HOLD_MS + DELTA_FADE_MS))
      fireEvent.click(screen.getByRole('radio', { name: 'Line' }))
      expect(screen.queryByTestId('time-delta')).not.toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })

  it('taps a circle for its sliders, which store the change; a second tap closes the card', () => {
    useUiStore.setState({ tool: 'inputs' })
    render(<App />)
    const start = screen.getByTestId('ribbon-b0-start')
    fireEvent.click(start)
    fireEvent.change(screen.getByRole('slider', { name: /Earlier/ }), { target: { value: '3' } })
    expect(useScenarioStore.getState().inputEdits['b0']?.startShiftM).toBeCloseTo(3, 9)
    fireEvent.change(screen.getByRole('slider', { name: /^Brake pressure/ }), { target: { value: '40' } })
    expect(useScenarioStore.getState().inputEdits['b0']?.startPct).toBe(40)
    expect(screen.getByTestId('ribbon-b0-start')).toHaveTextContent('40')
    fireEvent.click(screen.getByTestId('ribbon-b0-start'))
    expect(screen.queryByRole('slider', { name: /Earlier/ })).not.toBeInTheDocument()
  })

  it('names the throttle slider for a throttle circle', () => {
    useUiStore.setState({ tool: 'inputs' })
    render(<App />)
    fireEvent.click(screen.getByTestId('ribbon-t0-start'))
    expect(screen.getByRole('slider', { name: /^Throttle/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Close marker' }))
    expect(screen.queryByRole('slider', { name: /^Throttle/ })).not.toBeInTheDocument()
  })

  it('drags the card by its header, keeps it there for the next card, and leaves its close button a button', () => {
    useUiStore.setState({ tool: 'inputs' })
    render(<App />)
    fireEvent.click(screen.getByTestId('ribbon-b0-start'))
    const head = screen.getByText('⠿').parentElement as HTMLElement
    fireEvent.pointerDown(head, { pointerId: 1, clientX: 100, clientY: 400 })
    fireEvent.pointerMove(head, { pointerId: 1, clientX: 150, clientY: 470 })
    fireEvent.pointerUp(head, { pointerId: 1 })
    expect(useUiStore.getState().cardOffset).toEqual({ x: 50, y: 70 })
    fireEvent.pointerMove(head, { pointerId: 1, clientX: 400, clientY: 400 })
    expect(useUiStore.getState().cardOffset).toEqual({ x: 50, y: 70 })
    fireEvent.click(screen.getByRole('button', { name: 'Close marker' }))
    fireEvent.click(screen.getByTestId('ribbon-t0-start'))
    expect(screen.getByRole('group', { name: /settings$/ })).toHaveStyle({ transform: 'translate(50px, 70px)' })
  })

  it('removes a pair from its card, which costs time until undo brings it back (Matt, Dec 13)', () => {
    useUiStore.setState({ tool: 'inputs' })
    render(<App />)
    fireEvent.click(screen.getByTestId('ribbon-t0-start'))
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }))
    expect(screen.queryByTestId('ribbon-t0-start')).not.toBeInTheDocument()
    expect(screen.queryByTestId('ribbon-t0-end')).not.toBeInTheDocument()
    expect(screen.queryByRole('group', { name: /settings$/ })).not.toBeInTheDocument()
    expect(screen.getByTestId('time-delta')).toHaveClass('time-delta-added')
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(screen.getByTestId('ribbon-t0-start')).toBeInTheDocument()
  })

  it('shows and opens a ribbon the user added', () => {
    useUiStore.setState({ tool: 'inputs' })
    render(<App />)
    act(() => {
      const id = useScenarioStore.getState().addRibbon({ kind: 'throttle', startS: 1, endS: 5, startPct: 100, endPct: 70 })
      useUiStore.getState().setSelectedRibbon({ id, end: 'start' })
    })
    expect(screen.getByTestId('ribbon-x1-end')).toHaveTextContent('70')
    expect(screen.getByRole('group', { name: 'Throttle 1 start settings' })).toBeInTheDocument()
  })

  it('slides a start no later than its own end, and an end no earlier than its start (Matt, Dec 13)', () => {
    useUiStore.setState({ tool: 'inputs' })
    render(<App />)
    fireEvent.click(screen.getByTestId('ribbon-b0-start'))
    const startMax = Number(screen.getByRole('slider', { name: /Earlier/ }).getAttribute('max'))
    fireEvent.click(screen.getByRole('button', { name: 'Close marker' }))
    fireEvent.click(screen.getByTestId('ribbon-b0-end'))
    const endMin = Number(screen.getByRole('slider', { name: /Earlier/ }).getAttribute('min'))
    expect(startMax).toBeGreaterThan(0)
    expect(endMin).toBeCloseTo(-startMax, 1)
  })

  it('spans the slider to where the neighbouring marker is now, even after it moved (Matt, Dec 13)', () => {
    useUiStore.setState({ tool: 'inputs' })
    render(<App />)
    fireEvent.click(screen.getByTestId('ribbon-b0-start'))
    const before = Number(screen.getByRole('slider', { name: /Earlier/ }).getAttribute('max'))
    act(() => useScenarioStore.getState().editRibbon('b0', { endShiftM: -1 }))
    expect(Number(screen.getByRole('slider', { name: /Earlier/ }).getAttribute('max'))).toBeCloseTo(before - 1, 6)
    act(() => useScenarioStore.getState().editRibbon('b0', { endShiftM: 3 }))
    expect(Number(screen.getByRole('slider', { name: /Earlier/ }).getAttribute('max'))).toBeCloseTo(before + 3, 6)
  })
})
