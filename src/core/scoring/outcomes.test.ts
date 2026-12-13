// SCORE-1, T-029: the outcome numbers match the solver output.
import { describe, expect, it } from 'vitest'
import { quasiSteadySolver } from '@core/solver'
import { pieceLine, testCar } from '@test/line-builders'
import { summarizeRun } from './outcomes'

describe('summarizeRun (SCORE-1)', () => {
  const result = quasiSteadySolver.compute({ line: pieceLine([{ lengthM: 100, curvature: 0 }, { lengthM: 30, curvature: 1 / 10 }, { lengthM: 100, curvature: 0 }]), vehicle: testCar() })
  const summary = summarizeRun(result)

  it('reports total time and distance straight from the solver', () => {
    expect(summary.totalTimeS).toBe(result.totalTimeS)
    expect(summary.lengthM).toBe(result.lengthM)
  })

  it('finds the slowest and fastest samples', () => {
    const speeds = result.samples.map((p) => p.speed)
    expect(summary.minSpeed).toBe(Math.min(...speeds))
    expect(summary.maxSpeed).toBe(Math.max(...speeds))
  })

  it('averages as distance over time, between the slowest and fastest', () => {
    expect(summary.averageSpeed).toBeCloseTo(result.lengthM / result.totalTimeS, 12)
    expect(summary.averageSpeed).toBeGreaterThan(summary.minSpeed)
    expect(summary.averageSpeed).toBeLessThan(summary.maxSpeed)
  })

  it('reads an empty run as zeros', () => {
    expect(summarizeRun({ samples: [], totalTimeS: 0, lengthM: 0 })).toEqual({ totalTimeS: 0, lengthM: 0, averageSpeed: 0, minSpeed: 0, maxSpeed: 0 })
  })
})
