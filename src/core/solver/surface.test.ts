// SIM-6, SIM-8, T-083, T-085: the solver reads the track conditions under the line instead of
// fixed gravity and grip, and takes its start and finish from a named mode.
import { describe, expect, it } from 'vitest'
import { FLAT_CROSS_SLOPE, uniformCrossSlope } from '@core/geometry'
import type { RacingLine } from '@core/line'
import { pieceInput, pieceLine, testCar, type SurfaceAt } from '@test/line-builders'
import { BOUNDARY_MODES } from './contract'
import { quasiSteadySolver } from './qss-solver'

/** A long left arc of 20 m radius, where the cornering limit holds for most of it. */
const arc = pieceLine([{ lengthM: 80, curvature: 1 / 20 }])

/** Speed in the middle of the arc on a given surface, for a car with no drag or downforce. */
const midSpeed = (surface?: SurfaceAt, line: RacingLine = arc) => {
  const result = quasiSteadySolver.compute(pieceInput(line, testCar({ dragCdA: 0, rollingResistance: 0, corneringDrag: 0, downforceClA: 0 }), surface))
  return result.samples[Math.floor(result.samples.length / 2)]!.speed
}

describe('track conditions (SIM-6)', () => {
  const flat = midSpeed()

  it('gives exactly the flat answer for neutral conditions', () => {
    expect(midSpeed(() => ({ slopeRad: 0, crossSlope: FLAT_CROSS_SLOPE, verticalCurvature: 0, gripFactor: 1 }))).toBe(flat)
  })

  it('corners slower on a lower-grip surface, as √(grip factor)', () => {
    expect(midSpeed(() => ({ gripFactor: 0.5 }))).toBeCloseTo(flat * Math.sqrt(0.5), 6)
  })

  it('corners faster on banking that leans into the turn, slower on adverse camber', () => {
    expect(midSpeed(() => ({ crossSlope: uniformCrossSlope(0.1) }))).toBeGreaterThan(flat)
    expect(midSpeed(() => ({ crossSlope: uniformCrossSlope(-0.1) }))).toBeLessThan(flat)
  })

  it('reads a crowned road at the line\'s own offset: the inside half helps a left turn, the outside half hurts', () => {
    // Crown: each half falls away from the middle, toward its own edge.
    const crown = { offsetsM: [-5, -0.5, 0.5, 5], slopesRad: [-0.05, -0.05, 0.05, 0.05] }
    const shifted = (offsetM: number): RacingLine => ({ ...arc, points: arc.points.map((p) => ({ ...p, offsetM })) })
    expect(midSpeed(() => ({ crossSlope: crown }), shifted(2))).toBeGreaterThan(flat)
    expect(midSpeed(() => ({ crossSlope: crown }), shifted(-2))).toBeLessThan(flat)
    expect(midSpeed(() => ({ crossSlope: crown }), shifted(0))).toBeCloseTo(flat, 9)
  })

  it('corners faster through a dip and slower over a crest', () => {
    expect(midSpeed(() => ({ verticalCurvature: 0.005 }))).toBeGreaterThan(flat)
    expect(midSpeed(() => ({ verticalCurvature: -0.005 }))).toBeLessThan(flat)
  })

  it('takes longer up a hill than down it', () => {
    const straight = pieceLine([{ lengthM: 20, curvature: 1 / 8 }, { lengthM: 200, curvature: 0 }])
    const time = (slopeRad: number) => quasiSteadySolver.compute(pieceInput(straight, testCar(), () => ({ slopeRad }))).totalTimeS
    expect(time(0.05)).toBeGreaterThan(time(0))
    expect(time(-0.05)).toBeLessThan(time(0))
  })
})

describe('start and finish mode (SIM-8)', () => {
  it('offers flying start, free finish, and a closed lap for circuits (TRK-12)', () => {
    expect(BOUNDARY_MODES).toEqual(['flyingStartFreeFinish', 'closedLap'])
  })
})
