// The ghost driving the input ribbons: the optimal defaults hold the planned line, a late
// brake runs the car wide and costs time, and the defaults stay close on random tracks (INP-1 to INP-5, T-112).
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { arcIntegratorGeometry, type TrackSpec } from '@core/geometry'
import { getVehiclePreset } from '@core/vehicle'
import { corner, straight, trackArb } from '@test/track-arbitraries'
import { defaultInputs } from './default-inputs'
import { ghostRun, prepareGhost } from './ghost-run'
import { applyInputEdits } from './input-edits'
import { PRUNED_TOLERANCE_M } from './prune-inputs'
import { quasiSteadySolver } from './qss-solver'
import { inputFor } from './solver-contract.suite'

/**
 * The fastest run, the ghost setup, the default ribbons and their ghost for a track.
 *
 * @param spec - The track.
 * @returns Everything a test drives with.
 */
function driveTrack(spec: TrackSpec) {
  // Same steps as the app: solve, place the defaults, drive them.
  const input = inputFor(spec)
  const fastest = quasiSteadySolver.compute(input)
  const setup = prepareGhost(input.line, arcIntegratorGeometry.compute(spec), getVehiclePreset('kart'))
  const plan = defaultInputs(setup, fastest)
  const startSpeed = fastest.samples[0]?.speed ?? 0
  return { fastest, setup, plan, startSpeed, optimal: ghostRun(setup, plan, startSpeed) }
}

/** A straight into a tight hairpin and out onto a straight. */
const HAIRPIN: TrackSpec = { elements: [straight('a', { lengthM: 60 }), corner('b', { direction: 'right', tightness: 1, turnDeg: 180 }), straight('c', { lengthM: 60 })] }

describe('ghost run (INP-4)', () => {
  it('holds the planned line with the default ribbons, close to the fastest run', () => {
    const { fastest, plan, optimal } = driveTrack(HAIRPIN)
    expect(plan.brakes.length).toBeGreaterThan(0)
    expect(optimal.maxDeviationM).toBeLessThanOrEqual(PRUNED_TOLERANCE_M)
    expect(Math.abs(optimal.totalTimeS - fastest.totalTimeS) / fastest.totalTimeS).toBeLessThan(0.03)
    expect(optimal.offTrack.every((v) => v === 0)).toBe(true)
  })

  it('a brake well past its spot runs the car wide and costs time', () => {
    const { setup, plan, startSpeed, optimal } = driveTrack(HAIRPIN)
    const late = ghostRun(setup, applyInputEdits(plan, { b0: { startShiftM: 10, endShiftM: 10 } }), startSpeed)
    expect(late.maxDeviationM).toBeGreaterThan(1)
    expect(late.totalTimeS).toBeGreaterThan(optimal.totalTimeS + 0.2)
  })

  it('a light brake also runs wide; full pressure on a longer ribbon only costs time', () => {
    const { setup, plan, startSpeed, optimal } = driveTrack(HAIRPIN)
    const light = ghostRun(setup, applyInputEdits(plan, { b0: { startPct: 20, endPct: 20 } }), startSpeed)
    expect(light.maxDeviationM).toBeGreaterThan(0.5)
    const early = ghostRun(setup, applyInputEdits(plan, { b0: { startShiftM: -8 } }), startSpeed)
    expect(early.maxDeviationM).toBeLessThanOrEqual(PRUNED_TOLERANCE_M)
    expect(early.totalTimeS).toBeGreaterThan(optimal.totalTimeS)
  })

  it('places one brake and one throttle ribbon through a long constant corner, not a cluster of dabs', () => {
    const spec: TrackSpec = { elements: [straight('a'), corner('b', { direction: 'right', tightness: 0.5, turnDeg: 120 }), straight('c')] }
    const { plan, optimal } = driveTrack(spec)
    expect(plan.brakes).toHaveLength(1)
    expect(plan.throttles).toHaveLength(1)
    expect(optimal.maxDeviationM).toBeLessThanOrEqual(PRUNED_TOLERANCE_M)
  })

  it('keeps the planned line within the pruned tolerance on random tracks with the defaults', () => {
    fc.assert(
      fc.property(trackArb, (spec) => {
        const { optimal } = driveTrack(spec)
        expect(optimal.maxDeviationM).toBeLessThanOrEqual(PRUNED_TOLERANCE_M)
      }),
      { numRuns: 8, seed: 112, endOnFailure: true },
    )
  }, 60_000)
})
