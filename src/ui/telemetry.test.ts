// The info marker reads the run's telemetry between samples (SCORE-1; Matt, Dec 13).
import { describe, expect, it } from 'vitest'
import type { SolverSample } from '@core/solver'
import { lateralText, telemetryAt } from './telemetry'

/**
 * A sample with the fields the telemetry reads.
 *
 * @param s - Distance, metres.
 * @param t - Time, seconds.
 * @param speed - Speed, m/s.
 * @param latG - Lateral load, g.
 * @returns The sample.
 */
const sample = (s: number, t: number, speed: number, latG: number): SolverSample => ({ s, t, x: s, y: 0, speed, latG, longG: 0, throttle: 1, brake: 0, steeringRad: 0 })

describe('telemetryAt', () => {
  const run = [sample(0, 0, 10, 0), sample(10, 1, 20, 1), sample(20, 1.5, 20, -0.5)]

  it('blends between the samples either side', () => {
    const at = telemetryAt(run, 5)!
    expect(at.t).toBeCloseTo(0.5)
    expect(at.speed).toBeCloseTo(15)
    expect(at.latG).toBeCloseTo(0.5)
    expect(at.x).toBeCloseTo(5)
  })

  it('holds a distance past either end to the run, and has nothing for an empty run', () => {
    expect(telemetryAt(run, -3)!.s).toBe(0)
    expect(telemetryAt(run, 99)).toMatchObject({ s: 20, t: 1.5, latG: -0.5 })
    expect(telemetryAt([], 1)).toBeNull()
  })
})

describe('lateralText', () => {
  it('names the side the load pulls to, and none when it is too small', () => {
    expect(lateralText(1.214)).toBe('1.21 g left')
    expect(lateralText(-0.5)).toBe('0.50 g right')
    expect(lateralText(0.001)).toBe('0.00 g')
  })
})
