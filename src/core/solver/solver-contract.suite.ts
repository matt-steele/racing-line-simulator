/**
 * Contract test suite every speed solver must pass (NFR-12), covering SIM-1 and SIM-2.
 *
 * @module core/solver/solver-contract.suite
 */
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { describePhysicsContract } from '@core/contract/physics-contract.suite'
import { arcIntegratorGeometry, type TrackSpec } from '@core/geometry'
import { widestArcLine } from '@core/line'
import { getVehiclePreset, type VehicleParams } from '@core/vehicle'
import { pieceInput, pieceLine, testCar } from '@test/line-builders'
import { chicane, corner, mirrorTrack, straight, trackArb } from '@test/track-arbitraries'
import { GRAVITY, MAX_SAMPLE_STEP_M } from './constants'
import { frictionCircleGrip } from '@core/grip'
import type { SolverInput, SolverResult, SpeedSolver } from './contract'
import { resistAccel } from './vehicle-model'

/** Kart half width plus a 0.1 m gap, as the app uses. */
const MARGIN_M = 0.8

/** The default line for a track spec. */
export const lineFor = (spec: TrackSpec) => widestArcLine.compute({ geometry: arcIntegratorGeometry.compute(spec), edgeMarginM: MARGIN_M })

/** Solver input for a track spec: its geometry, default line and the given car, flying start. */
export const inputFor = (spec: TrackSpec, vehicle: VehicleParams = getVehiclePreset('kart')): SolverInput => {
  const track = arcIntegratorGeometry.compute(spec)
  return { line: widestArcLine.compute({ geometry: track, edgeMarginM: MARGIN_M }), track, vehicle, boundary: 'flyingStartFreeFinish' }
}

/** Total grip on flat ground with normal surface, m/s² (the grip model's lateral limit). */
const flatGrip = (car: VehicleParams, speed: number) =>
  frictionCircleGrip.lateralLimit({ car, speed, loadAccel: GRAVITY, gripFactor: 1, lateralAccel: 0 })

/** Checks the shape rules every solver result must meet. */
function expectWellFormed(result: SolverResult, lengthM: number, car: VehicleParams): void {
  const { samples } = result
  expect(samples[0]!.s).toBe(0)
  expect(samples[0]!.t).toBe(0)
  expect(samples[samples.length - 1]!.s).toBeCloseTo(lengthM, 6)
  expect(result.totalTimeS).toBe(samples[samples.length - 1]!.t)
  for (let i = 0; i < samples.length; i++) {
    const p = samples[i]!
    expect(Number.isFinite(p.speed) && p.speed > 0).toBe(true)
    expect(p.throttle >= 0 && p.throttle <= 1 && p.brake >= 0 && p.brake <= 1).toBe(true)
    expect(p.throttle > 0 && p.brake > 0).toBe(false)
    // The tyres never give more than the friction circle allows (1% for the finite step); it reaches
    // further along the car under braking when the car brakes harder than it turns.
    // Drag, rolling and scrub slow the car on top of the tyres, so they are added back to get the tyres' share.
    const tyreLong = p.longG * GRAVITY + resistAccel(car, p.speed, p.latG * GRAVITY)
    const grip = flatGrip(car, p.speed)
    const along = tyreLong < 0 ? grip * (car.brakeGrip ?? 1) : grip
    expect(Math.hypot(p.latG * GRAVITY / grip, tyreLong / along)).toBeLessThanOrEqual(1.01 + 1e-9)
    if (i === 0) continue
    const gap = p.s - samples[i - 1]!.s
    expect(gap).toBeGreaterThan(0)
    expect(gap).toBeLessThanOrEqual(MAX_SAMPLE_STEP_M + 1e-9)
    expect(p.t).toBeGreaterThan(samples[i - 1]!.t)
  }
}

/**
 * Registers the solver contract tests for one implementation.
 *
 * @param solver - The implementation under test.
 */
export function describeSolverContract(solver: SpeedSolver): void {
  const kart = getVehiclePreset('kart')
  describePhysicsContract(solver, () => [
    inputFor({ elements: [straight('a'), corner('b'), straight('c')] }),
    pieceInput(pieceLine([{ lengthM: 20, curvature: 0 }, { lengthM: 15, curvature: -0.1 }]), kart),
  ])

  describe(`solver contract: ${solver.id}`, () => {
    it('samples at least every 0.1 m with every channel well formed (SIM-2)', () => {
      expect.hasAssertions()
      fc.assert(
        fc.property(trackArb, (spec) => {
          const input = inputFor(spec)
          expectWellFormed(solver.compute(input), input.line.lengthM, kart)
        }),
        { numRuns: 25 },
      )
    })

    it('is never slower with more grip or power, or less mass (SIM-1)', () => {
      const input = inputFor({ elements: [straight('a'), corner('b', { tightness: 0.8 }), chicane('c'), straight('d')] })
      const time = (car: VehicleParams) => solver.compute({ ...input, vehicle: car }).totalTimeS
      fc.assert(
        fc.property(fc.double({ min: 1, max: 1.5, noNaN: true }), (gain) => {
          const base = time(testCar())
          expect(time(testCar({ gripMu: kart.gripMu * gain }))).toBeLessThanOrEqual(base + 1e-9)
          expect(time(testCar({ powerW: kart.powerW * gain }))).toBeLessThanOrEqual(base + 1e-9)
          expect(time(testCar({ massKg: kart.massKg / gain }))).toBeLessThanOrEqual(base + 1e-9)
        }),
        { numRuns: 15 },
      )
    })

    it('gives equal times for left and right versions of a track', () => {
      fc.assert(
        fc.property(trackArb, (spec) => {
          const left = solver.compute(inputFor(spec)).totalTimeS
          const right = solver.compute(inputFor(mirrorTrack(spec))).totalTimeS
          expect(right).toBeCloseTo(left, 6)
        }),
        { numRuns: 15 },
      )
    })
  })
}
