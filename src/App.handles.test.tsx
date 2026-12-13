// Draggable line handles and reset on the map, with editor mode off (LINE-3, LINE-5, NFR-5).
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

  it('drags the apex to a new track position, then resets the line', () => {
    render(<App />)
    const apex = screen.getByRole('button', { name: 'Apex point, corner 1' })
    fireEvent.pointerDown(apex, { pointerId: 1, clientX: 400, clientY: 300, buttons: 1 })
    fireEvent.pointerMove(apex, { pointerId: 1, clientX: 420, clientY: 310, buttons: 1 })
    const edit = useScenarioStore.getState().lineEdits['c0-apex-0']
    expect(edit).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: 'Reset line' }))
    expect(useScenarioStore.getState().lineEdits).toEqual({})
    expect(screen.queryByRole('button', { name: 'Reset line' })).not.toBeInTheDocument()
  })

  it('shows an added point, and removes it after a tap on it', () => {
    render(<App />)
    const handles = useScenarioStore.getState()
    act(() => handles.addPoint(5, 0))
    const point = screen.getByRole('button', { name: 'Added point, on the line' })
    // A press that does not move is a tap: it shows the remove button.
    fireEvent.pointerDown(point, { pointerId: 2, clientX: 100, clientY: 100, buttons: 1 })
    fireEvent.pointerUp(point, { pointerId: 2, clientX: 100, clientY: 100 })
    fireEvent.click(screen.getByRole('button', { name: 'Remove point' }))
    expect(useScenarioStore.getState().addedPoints).toEqual([])
    expect(screen.queryByRole('button', { name: 'Added point, on the line' })).not.toBeInTheDocument()
  })

  it('drags an added point to an absolute place, and reset clears it', () => {
    render(<App />)
    act(() => useScenarioStore.getState().addPoint(5, 0))
    const point = screen.getByRole('button', { name: 'Added point, on the line' })
    fireEvent.pointerDown(point, { pointerId: 3, clientX: 400, clientY: 300, buttons: 1 })
    fireEvent.pointerMove(point, { pointerId: 3, clientX: 420, clientY: 310, buttons: 1 })
    expect(useScenarioStore.getState().addedPoints[0]?.id).toBe('u1')
    expect(useScenarioStore.getState().lineEdits).toEqual({})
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
