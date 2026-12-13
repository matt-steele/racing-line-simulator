// The Line / Pedals pill and the pedal markers on the map, with editor mode off (PREF-5, INP-1 to INP-4).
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

/** The lap time shown in the outcomes strip. */
const lapTime = () => document.querySelector('.outcomes-time')?.textContent

describe('pedal markers on the map', () => {
  it('switches between the line points and the pedal markers', () => {
    render(<App />)
    expect(screen.getByRole('button', { name: 'Apex point, corner 1' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Brake point, corner 1' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('radio', { name: 'Pedals' }))
    expect(screen.getByRole('button', { name: 'Brake point, corner 1' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Turn-in point, corner 1' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Throttle point, corner 1' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Apex point, corner 1' })).not.toBeInTheDocument()
  })

  it('hides the pill and the markers in track editor mode', () => {
    useUiStore.setState({ tool: 'pedals' })
    render(<App />)
    act(() => useUiStore.getState().setEditorOn(true))
    expect(screen.queryByRole('radiogroup', { name: 'Map tool' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Brake point, corner 1' })).not.toBeInTheDocument()
  })

  it('a late brake overcooks: the time goes up, a flag shows the cost, and reset puts it back', () => {
    useUiStore.setState({ tool: 'pedals' })
    render(<App />)
    const fastest = lapTime()
    expect(screen.queryByTestId('overcook-flag')).not.toBeInTheDocument()
    act(() => useScenarioStore.getState().movePedal('b0', 'brake', 12))
    expect(lapTime()).not.toBe(fastest)
    expect(screen.getByTestId('overcook-flag')).toHaveTextContent(/\+\d\.\d\d s/)
    fireEvent.click(screen.getByRole('button', { name: 'Reset pedals' }))
    expect(lapTime()).toBe(fastest)
    expect(screen.queryByTestId('overcook-flag')).not.toBeInTheDocument()
  })

  it('drags a marker along the line into a stored move', () => {
    useUiStore.setState({ tool: 'pedals' })
    render(<App />)
    const brake = screen.getByRole('button', { name: 'Brake point, corner 1' })
    fireEvent.pointerDown(brake, { pointerId: 1, clientX: 100, clientY: 100, buttons: 1 })
    fireEvent.pointerMove(brake, { pointerId: 1, clientX: 400, clientY: 300, buttons: 1 })
    expect(useScenarioStore.getState().planEdits['b0']?.brake).toEqual(expect.any(Number))
  })
})
