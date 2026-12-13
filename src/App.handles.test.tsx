// Line points on the map: tap to select, sliders to move, and reset, with editor mode off (LINE-3, LINE-5, NFR-5).
import { act, fireEvent, render, screen } from '@testing-library/react'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { INITIAL_STATE, INITIAL_UI, useScenarioStore, useUiStore } from '@state'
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

describe('line handles on the map', () => {
  it('shows entry, apex and exit handles with editor mode off, and none with it on', () => {
    render(<App />)
    expect(screen.getByRole('button', { name: 'Apex point, corner 1' })).toBeInTheDocument()
    act(() => useUiStore.getState().setEditorOn(true))
    expect(screen.queryByRole('button', { name: 'Apex point, corner 1' })).not.toBeInTheDocument()
    // No static handle dots either: the track editor shows only the track.
    expect(document.querySelectorAll('circle.handle')).toHaveLength(0)
  })

  it('taps the apex to select it, slides it later and to the right, then resets the line', () => {
    render(<App />)
    const apex = screen.getByRole('button', { name: 'Apex point, corner 1' })
    fireEvent.click(apex)
    expect(apex).toHaveAttribute('aria-pressed', 'true')
    fireEvent.change(screen.getByRole('slider', { name: /Earlier/ }), { target: { value: '1.5' } })
    fireEvent.change(screen.getByRole('slider', { name: /Left/ }), { target: { value: '0.5' } })
    const edit = useScenarioStore.getState().lineEdits['c0-apex-0']
    expect(edit?.alongM).toBeCloseTo(1.5, 9)
    // Right is negative offset: positive offsets are to the left.
    expect(edit?.offsetM).toBeCloseTo(-0.5, 9)
    fireEvent.click(screen.getByRole('button', { name: 'Reset line' }))
    expect(useScenarioStore.getState().lineEdits).toEqual({})
    expect(screen.queryByRole('button', { name: 'Reset line' })).not.toBeInTheDocument()
  })

  it('closes the card with its close button or a second tap on the point', () => {
    render(<App />)
    const apex = screen.getByRole('button', { name: 'Apex point, corner 1' })
    fireEvent.click(apex)
    fireEvent.click(screen.getByRole('button', { name: 'Close point' }))
    expect(screen.queryByRole('slider', { name: /Earlier/ })).not.toBeInTheDocument()
    fireEvent.click(apex)
    fireEvent.click(apex)
    expect(screen.queryByRole('slider', { name: /Earlier/ })).not.toBeInTheDocument()
  })

  it('slides an added point to an absolute place, removes it from its card, and reset clears points', () => {
    render(<App />)
    act(() => useScenarioStore.getState().addPoint(5, 0))
    fireEvent.click(screen.getByRole('button', { name: 'Added point, on the line' }))
    fireEvent.change(screen.getByRole('slider', { name: /Earlier/ }), { target: { value: '2' } })
    expect(useScenarioStore.getState().addedPoints[0]?.trackS).toBeCloseTo(7, 9)
    expect(useScenarioStore.getState().lineEdits).toEqual({})
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }))
    expect(useScenarioStore.getState().addedPoints).toEqual([])
    expect(screen.queryByRole('button', { name: 'Added point, on the line' })).not.toBeInTheDocument()
    act(() => useScenarioStore.getState().addPoint(5, 0))
    fireEvent.click(screen.getByRole('button', { name: 'Reset line' }))
    expect(useScenarioStore.getState().addedPoints).toEqual([])
  })

  it('keeps the kerbs fixed to the track while the line moves (VIZ-6)', () => {
    render(<App />)
    const kerbs = () => screen.getByTestId('kerbs').innerHTML
    const before = kerbs()
    act(() => useScenarioStore.getState().moveHandle('c0-apex-0', { alongM: 2, offsetM: 1.5 }))
    act(() => useScenarioStore.getState().addPoint(5, 1))
    expect(kerbs()).toBe(before)
  })
})
