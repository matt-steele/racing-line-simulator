// SCORE-1, VIZ-5, T-029, T-030: the outcomes strip shows the solver's numbers, collapses on
// tap, follows the units switch and updates after a change; the line is coloured by speed.
import { fireEvent, render, screen } from '@testing-library/react'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { arcIntegratorGeometry } from '@core/geometry'
import { widestArcLine } from '@core/line'
import { summarizeRun } from '@core/scoring'
import { quasiSteadySolver } from '@core/solver'
import { buildVehicle, DEFAULT_CAR } from '@core/vehicle'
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
  useUiStore.setState(INITIAL_UI)
})

/** What the solver says for the store's current track. */
const expected = () => {
  const geometry = arcIntegratorGeometry.compute(useScenarioStore.getState().track)
  const vehicle = buildVehicle(DEFAULT_CAR)
  const line = widestArcLine.compute({ geometry, edgeMarginM: vehicle.widthM / 2 + 0.1 })
  return summarizeRun(quasiSteadySolver.compute({ line, track: geometry, vehicle, boundary: 'flyingStartFreeFinish' }))
}

describe('outcomes strip (SCORE-1)', () => {
  it('shows total time, average, slowest and fastest speed matching the solver', () => {
    render(<App />)
    const s = expected()
    expect(screen.getByTestId('outcome-time')).toHaveTextContent(s.totalTimeS.toFixed(2))
    expect(screen.getByTestId('outcome-avg')).toHaveTextContent((s.averageSpeed * 3.6).toFixed(0))
    expect(screen.getByTestId('outcome-min')).toHaveTextContent((s.minSpeed * 3.6).toFixed(0))
    expect(screen.getByTestId('outcome-max')).toHaveTextContent((s.maxSpeed * 3.6).toFixed(0))
  })

  it('collapses to the time alone on tap, and opens again', () => {
    render(<App />)
    const strip = screen.getByTestId('outcomes')
    fireEvent.click(strip)
    expect(strip).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByTestId('outcome-time')).toBeInTheDocument()
    expect(screen.queryByTestId('outcome-avg')).not.toBeInTheDocument()
    expect(useUiStore.getState().outcomesOpen).toBe(false)
    fireEvent.click(strip)
    expect(screen.getByTestId('outcome-avg')).toBeInTheDocument()
  })

  it('stays on the map with track editor mode off', () => {
    useUiStore.setState({ editorOn: false })
    render(<App />)
    expect(screen.getByTestId('outcomes')).toBeInTheDocument()
  })

  it('switches speeds to mph with the units', () => {
    useScenarioStore.setState({ units: 'imperial' })
    render(<App />)
    expect(screen.getByTestId('outcomes')).toHaveTextContent('mph')
    expect(screen.getByTestId('outcome-max')).toHaveTextContent((expected().maxSpeed * 2.236936292).toFixed(0))
  })

  it('updates after a change to the track', () => {
    render(<App />)
    const before = screen.getByTestId('outcome-time').textContent
    fireEvent.click(screen.getByRole('button', { name: 'Add element' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Straight' }))
    expect(screen.getByTestId('outcome-time').textContent).not.toBe(before)
    expect(screen.getByTestId('outcome-time')).toHaveTextContent(expected().totalTimeS.toFixed(2))
  })
})

describe('speed-coloured line (VIZ-5)', () => {
  it('draws the line in more than one speed colour', () => {
    render(<App />)
    const paths = screen.getByTestId('speed-line').querySelectorAll('path')
    const colours = new Set([...paths].map((p) => p.getAttribute('stroke')))
    expect(colours.size).toBeGreaterThan(3)
  })
})
