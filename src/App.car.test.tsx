// The Vehicle editor: pick a type and tune it from the header menu, and the lap changes (CAR-1, CAR-2).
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
const lapTime = () => Number(screen.getByTestId('outcome-time').textContent)

/** Opens the Vehicle editor from the header menu. */
const openCar = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Menu' }))
  fireEvent.click(screen.getByRole('menuitem', { name: /Vehicle editor/ }))
}

describe('vehicle editor', () => {
  it('opens from the menu and closes with its button', () => {
    render(<App />)
    openCar()
    expect(screen.getByRole('dialog', { name: 'Vehicle editor' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Close vehicle editor' }))
    expect(screen.queryByRole('dialog', { name: 'Vehicle editor' })).not.toBeInTheDocument()
  })

  it('lists the car under the open outcomes strip, and follows the editor (SCORE-1)', () => {
    render(<App />)
    expect(screen.getByTestId('car-summary')).toHaveTextContent('Kart · 4-stroke')
    openCar()
    fireEvent.click(screen.getByRole('radio', { name: 'Coupe' }))
    expect(screen.getByTestId('car-summary')).toHaveTextContent(/^Coupe · .+ · RWD · \d+ kW · \d+ kg · μ [\d.]+ · [\d.]+ m² ClA$/)
    act(() => useUiStore.getState().setOutcomesOpen(false))
    expect(screen.queryByTestId('car-summary')).not.toBeInTheDocument()
  })

  it('switches car type and changes the lap time', () => {
    render(<App />)
    openCar()
    const kart = lapTime()
    expect(screen.getByRole('radio', { name: 'Kart' })).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(screen.getByRole('radio', { name: 'Open-wheel' }))
    expect(useScenarioStore.getState().car.type).toBe('openWheel')
    expect(lapTime()).toBeLessThan(kart)
  })

  it('tunes power with its slider, shows the real number, and resets', () => {
    render(<App />)
    openCar()
    const before = lapTime()
    const reset = screen.getByRole('button', { name: 'Reset sliders' })
    expect(reset).toBeDisabled()
    fireEvent.change(screen.getByRole('slider', { name: /Power/ }), { target: { value: '150' } })
    expect(screen.getByText(/% · 15 kW/)).toBeInTheDocument()
    expect(lapTime()).toBeLessThan(before)
    fireEvent.click(reset)
    expect(lapTime()).toBe(before)
  })

  it('offers ICE or EV and FWD, RWD or AWD on a coupe, and only engines on a kart (CAR-3)', () => {
    render(<App />)
    openCar()
    expect(screen.getByRole('radio', { name: '4-stroke' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.queryByRole('radiogroup', { name: 'Drive' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('radio', { name: 'Coupe' }))
    expect(screen.getByRole('radio', { name: 'ICE' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('radio', { name: 'RWD' })).toHaveAttribute('aria-checked', 'true')
    const rwd = lapTime()
    fireEvent.click(screen.getByRole('radio', { name: 'FWD' }))
    expect(lapTime()).toBeGreaterThan(rwd)
    fireEvent.click(screen.getByRole('radio', { name: 'EV' }))
    expect(useScenarioStore.getState().car.driveline).toEqual({ drive: 'fwd', power: 'ev' })
  })
})

describe('reset inputs from the vehicle editor', () => {
  it('is off until a ribbon changes, then puts every ribbon back at the new car\'s defaults in one undo step', () => {
    render(<App />)
    openCar()
    const reset = screen.getByRole('button', { name: 'Reset inputs' })
    expect(reset).toBeDisabled()
    act(() => useScenarioStore.getState().editRibbon('b0', { startShiftM: 12, endShiftM: 12 }))
    fireEvent.click(screen.getByRole('radio', { name: 'Coupe' }))
    expect(reset).toBeEnabled()
    fireEvent.click(reset)
    expect(useScenarioStore.getState().inputEdits).toEqual({})
    expect(useScenarioStore.getState().car.type).toBe('coupe')
    expect(reset).toBeDisabled()
    act(() => useScenarioStore.getState().undo())
    expect(useScenarioStore.getState().inputEdits).toHaveProperty('b0')
  })
})
