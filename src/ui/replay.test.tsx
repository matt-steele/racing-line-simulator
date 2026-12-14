// The replay bar and the vehicle icon (SCORE-1; Matt, Dec 13).
import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SolverResult, SolverSample } from '@core/solver'
import type { Projection } from '@render'
import { INITIAL_STATE, INITIAL_UI, useScenarioStore, useUiStore } from '@state'
import { ReplayBar } from './ReplayBar'
import { VehicleIcon } from './VehicleIcon'

/**
 * A sample on a straight run north at 10 m/s, one second per 10 m.
 *
 * @param t - Time, seconds.
 * @returns The sample.
 */
const sample = (t: number): SolverSample => ({ s: 10 * t, t, x: 0, y: 10 * t, speed: 10, latG: 0.5, longG: 0, throttle: 1, brake: 0, steeringRad: 0 })

/** A two-second run. */
const run: SolverResult = { samples: [sample(0), sample(1), sample(2)], totalTimeS: 2, lengthM: 20 }

/** A projection that keeps metres as pixels and flips y, as the map does. */
const projection: Projection = { id: 'test', toScreen: (p) => ({ x: p.x, y: -p.y }), toWorld: (p) => ({ x: p.x, y: -p.y }) } as Projection

/** The time readout as a number. */
const shownTime = () => Number.parseFloat(screen.getByTestId('replay-time').textContent ?? '')

beforeEach(() => {
  useScenarioStore.setState(INITIAL_STATE)
  useUiStore.setState({ ...INITIAL_UI, editorOn: false })
})

describe('replay bar', () => {
  it('shows time, speed and lateral load at the playhead', () => {
    useUiStore.setState({ playheadT: 0.5 })
    render(<ReplayBar run={run} />)
    expect(shownTime()).toBe(0.5)
    expect(screen.getByTestId('replay-speed')).toHaveTextContent('36 km/h')
    expect(screen.getByTestId('replay-lateral')).toHaveTextContent('0.50 g left')
  })

  it('steps a tenth of a second either way, held to the run', () => {
    render(<ReplayBar run={run} />)
    fireEvent.click(screen.getByRole('button', { name: 'Step forward' }))
    fireEvent.click(screen.getByRole('button', { name: 'Step forward' }))
    expect(shownTime()).toBeCloseTo(0.2)
    for (let i = 0; i < 5; i++) fireEvent.click(screen.getByRole('button', { name: 'Step back' }))
    expect(shownTime()).toBe(0)
  })

  it('scrubs to a time and pauses', () => {
    useUiStore.setState({ playing: true })
    render(<ReplayBar run={run} />)
    fireEvent.change(screen.getByRole('slider', { name: 'Replay position' }), { target: { value: '1.5' } })
    expect(shownTime()).toBe(1.5)
    expect(useUiStore.getState().playing).toBe(false)
  })

  describe('playing', () => {
    afterEach(() => vi.unstubAllGlobals())

    it('runs with the clock and loops at the finish', () => {
      // Step 1: a frame clock the test drives.
      const frames: FrameRequestCallback[] = []
      vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb))
      vi.stubGlobal('cancelAnimationFrame', () => {})
      const now = performance.now()
      render(<ReplayBar run={run} />)
      fireEvent.click(screen.getByRole('button', { name: 'Play' }))
      // Step 2: 1.2 s, then 1.3 s more wraps past the 2 s finish to 0.5 s, still playing.
      act(() => frames.shift()?.(now + 1200))
      expect(shownTime()).toBeCloseTo(1.2, 1)
      act(() => frames.shift()?.(now + 2500))
      expect(shownTime()).toBeCloseTo(0.5, 1)
      expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument()
    })

    it('starts again from the start when played at the finish', () => {
      vi.stubGlobal('requestAnimationFrame', () => 0)
      vi.stubGlobal('cancelAnimationFrame', () => {})
      useUiStore.setState({ playheadT: 2 })
      render(<ReplayBar run={run} />)
      fireEvent.click(screen.getByRole('button', { name: 'Play' }))
      expect(shownTime()).toBe(0)
    })
  })
})

describe('vehicle icon', () => {
  it('sits at the playhead, faces the way the car drives and matches the car type', () => {
    useUiStore.setState({ playheadT: 1 })
    const { rerender } = render(<VehicleIcon run={run} projection={projection} />)
    const icon = screen.getByTestId('vehicle-icon')
    expect(icon).toHaveAttribute('data-type', 'kart')
    expect(icon.style.top).toBe('-10px')
    // North on the map is up the screen: a quarter turn anticlockwise from the icon's right-facing nose.
    expect(icon.style.transform).toContain('rotate(-90deg)')
    act(() => useScenarioStore.setState({ car: { ...INITIAL_STATE.car, type: 'openWheel' } }))
    rerender(<VehicleIcon run={run} projection={projection} />)
    expect(screen.getByTestId('vehicle-icon')).toHaveAttribute('data-type', 'openWheel')
  })

  it('is drawn to the real size of the car at the current zoom, and never too small to find', () => {
    // Step 1: at 10 px a metre a 1.8 m kart is 18 px long and an open-wheeler 44 px.
    const zoomed: Projection = { ...projection, toScreen: (p) => ({ x: 10 * p.x, y: -10 * p.y }) }
    const { rerender } = render(<VehicleIcon run={run} projection={zoomed} />)
    expect(Number(screen.getByTestId('vehicle-icon').getAttribute('width'))).toBeCloseTo(18)
    act(() => useScenarioStore.setState({ car: { ...INITIAL_STATE.car, type: 'openWheel' } }))
    rerender(<VehicleIcon run={run} projection={zoomed} />)
    expect(Number(screen.getByTestId('vehicle-icon').getAttribute('width'))).toBeCloseTo(44)
    // Step 2: zoomed far out, it holds a 10 px minimum length.
    rerender(<VehicleIcon run={run} projection={projection} />)
    expect(Number(screen.getByTestId('vehicle-icon').getAttribute('width'))).toBeCloseTo(10)
  })

  it('draws nothing for a run with no samples', () => {
    render(<VehicleIcon run={{ ...run, samples: [] }} projection={projection} />)
    expect(screen.queryByTestId('vehicle-icon')).not.toBeInTheDocument()
  })
})
