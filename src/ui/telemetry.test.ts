// The replay reads the run's telemetry between samples (SCORE-1; Matt, Dec 13).
import { describe, expect, it } from 'vitest'
import type { SolverSample } from '@core/solver'
import { lateralText, telemetryAtTime } from './telemetry'

/**
 * A sample with the fields the telemetry reads.
 *
 * @param at - Distance (also the east position), time, speed and lateral load.
 * @param y - North position, metres.
 * @returns The sample.
 */
const sample = ([s, t, speed, latG]: readonly [number, number, number, number], y = 0): SolverSample => ({ s, t, x: s, y, speed, latG, longG: 0, throttle: 1, brake: 0, steeringRad: 0 })

describe('telemetryAtTime', () => {
  const run = [sample([0, 0, 10, 0]), sample([10, 1, 20, 1]), sample([20, 1.5, 20, -0.5], 10)]

  it('blends between the samples either side, and points from one to the next', () => {
    const at = telemetryAtTime(run, 0.5)!
    expect(at.s).toBeCloseTo(5)
    expect(at.speed).toBeCloseTo(15)
    expect(at.latG).toBeCloseTo(0.5)
    expect(at.heading).toBeCloseTo(0)
    expect(telemetryAtTime(run, 1.25)!.heading).toBeCloseTo(Math.PI / 4)
  })

  it('holds a time past either end to the run, and has nothing for an empty run', () => {
    expect(telemetryAtTime(run, -3)!.t).toBe(0)
    expect(telemetryAtTime(run, 99)).toMatchObject({ s: 20, t: 1.5, latG: -0.5 })
    expect(telemetryAtTime([], 1)).toBeNull()
  })
})

describe('lateralText', () => {
  it('names the side the load pulls to, and none when it is too small', () => {
    expect(lateralText(1.214)).toBe('1.21 g left')
    expect(lateralText(-0.5)).toBe('0.50 g right')
    expect(lateralText(0.001)).toBe('0.00 g')
  })
})
