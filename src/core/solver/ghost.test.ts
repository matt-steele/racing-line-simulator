// The ghost driving the input ribbons: the optimal defaults hold the planned line, a late
// brake runs the car wide and costs time, and the defaults stay close on random tracks (INP-1 to INP-5, T-112).
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { arcIntegratorGeometry, type TrackSpec } from '@core/geometry'
import { getVehiclePreset } from '@core/vehicle'
import { chicane, corner, straight, trackArb } from '@test/track-arbitraries'
import { defaultInputs } from './default-inputs'
import { driverCap } from './driver-cap'
import { ghostRun, prepareGhost } from './ghost-run'
import { applyInputEdits } from './input-edits'
import { quasiSteadySolver } from './qss-solver'
import { inputFor } from './solver-contract.suite'

/** How far the ghost may stray from the line driven as the app drives it, metres: a few per cent of a kart track's width, under what is drawn. */
const DRIVEN_TOLERANCE_M = 0.25

/**
 * The fastest run, the ghost setup, the default ribbons and their ghost for a track.
 *
 * @param spec - The track.
 * @returns Everything a test drives with.
 */
function driveTrack(spec: TrackSpec) {
  // Same steps as the app: solve, place the defaults, drive them as untouched ribbons are driven.
  const input = inputFor(spec)
  const fastest = quasiSteadySolver.compute(input)
  const setup = prepareGhost(input.line, arcIntegratorGeometry.compute(spec), getVehiclePreset('kart'))
  const plan = defaultInputs(setup, fastest)
  const startSpeed = fastest.samples[0]?.speed ?? 0
  return { fastest, setup, plan, startSpeed, optimal: ghostRun(setup, plan, startSpeed, driverCap(setup, plan, {}, fastest)) }
}

/** A straight into a tight hairpin and out onto a straight. */
const HAIRPIN: TrackSpec = { elements: [straight('a', { lengthM: 60 }), corner('b', { direction: 'right', tightness: 1, turnDeg: 180 }), straight('c', { lengthM: 60 })] }

describe('ghost run (INP-4)', () => {
  it('holds the planned line with the default ribbons, close to the fastest run', () => {
    const { fastest, plan, optimal } = driveTrack(HAIRPIN)
    expect(plan.brakes.length).toBeGreaterThan(0)
    expect(optimal.maxDeviationM).toBeLessThanOrEqual(DRIVEN_TOLERANCE_M)
    // Driven as the app drives untouched ribbons, held to the fastest run's speed, so it never gains time back.
    // Within 5%: since the fastest run steers through the line's kinks (Dec 14) it is quicker, and the
    // ghost, held within a hand's width of the drawn line, gives a little more of that back.
    expect(Math.abs(optimal.totalTimeS - fastest.totalTimeS) / fastest.totalTimeS).toBeLessThan(0.05)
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
    expect(early.maxDeviationM).toBeLessThanOrEqual(DRIVEN_TOLERANCE_M)
    expect(early.totalTimeS).toBeGreaterThan(optimal.totalTimeS)
  })

  it('places one brake and one throttle ribbon through a long constant corner, not a cluster of dabs', () => {
    const spec: TrackSpec = { elements: [straight('a'), corner('b', { direction: 'right', tightness: 0.5, turnDeg: 120 }), straight('c')] }
    const { plan, optimal } = driveTrack(spec)
    expect(plan.brakes).toHaveLength(1)
    expect(plan.throttles).toHaveLength(1)
    expect(optimal.maxDeviationM).toBeLessThanOrEqual(DRIVEN_TOLERANCE_M)
  })

  it('reads one brake and one throttle ribbon per corner of a long track, braking hard first and trailing off', () => {
    const spec: TrackSpec = {
      elements: [
        straight('a', { lengthM: 40 }),
        corner('b', { direction: 'right', tightness: 0.4, turnDeg: 100 }),
        straight('c', { lengthM: 50 }),
        corner('d', { direction: 'right', tightness: 0.5, turnDeg: 150 }),
        corner('e', { direction: 'left', tightness: 0.5, turnDeg: 110 }),
        straight('f', { lengthM: 30 }),
        chicane('g', { direction: 'left-right', restriction: 0.4 }),
        straight('h', { lengthM: 30 }),
        corner('i', { direction: 'left', tightness: 0.6, turnDeg: 160 }),
        straight('j', { lengthM: 40 }),
      ],
    }
    const { fastest, plan, optimal } = driveTrack(spec)
    expect(plan.brakes.length).toBeLessThanOrEqual(4)
    expect(plan.throttles.length).toBeLessThanOrEqual(4)
    for (const b of plan.brakes) expect(b.startPct).toBeGreaterThanOrEqual(b.endPct)
    expect(optimal.maxDeviationM).toBeLessThanOrEqual(DRIVEN_TOLERANCE_M)
    expect(optimal.totalTimeS).toBeLessThanOrEqual(fastest.totalTimeS * 1.03)
  })

  it('gives a chicane the fastest run takes flat out no inputs', () => {
    const spec: TrackSpec = { elements: [straight('a'), corner('b'), straight('c'), chicane('d'), straight('e')] }
    const { plan } = driveTrack(spec)
    expect(plan.brakes).toHaveLength(1)
  })

  it('keeps the planned line within the pruned tolerance on random tracks with the defaults', () => {
    fc.assert(
      fc.property(trackArb, (spec) => {
        const { fastest, optimal } = driveTrack(spec)
        expect(optimal.maxDeviationM).toBeLessThanOrEqual(DRIVEN_TOLERANCE_M)
        expect(optimal.totalTimeS).toBeLessThanOrEqual(fastest.totalTimeS * 1.08)
      }),
      { numRuns: 8, seed: 112, endOnFailure: true },
    )
  }, 60_000)
})
