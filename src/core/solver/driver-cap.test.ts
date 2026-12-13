// Untouched ribbons adapt to the speed the car arrives at; the user's changes are followed exactly
// through the corner they shape (INP-4; Matt, Dec 13).
import { describe, expect, it } from 'vitest'
import { arcIntegratorGeometry, type TrackSpec } from '@core/geometry'
import { getVehiclePreset } from '@core/vehicle'
import { chicane, corner, straight } from '@test/track-arbitraries'
import type { InputPlan, InputRibbon, SolverResult } from './contract'
import { defaultInputs } from './default-inputs'
import { driverCap } from './driver-cap'
import { ghostRun, prepareGhost, type GhostSetup } from './ghost-run'
import { applyInputEdits } from './input-edits'
import { quasiSteadySolver } from './qss-solver'
import { inputFor } from './solver-contract.suite'

/** A track shaped like Matt's: a long braking zone into corner 1, a hairpin, esses and a last hairpin. */
const MATT_LIKE: TrackSpec = {
  elements: [
    straight('e1', { lengthM: 34.20695913127016 }),
    corner('e2', { direction: 'right', tightness: 0.3013836279797292, turnDeg: 80.45264907202342 }),
    straight('e3', { lengthM: 74.32943191348083 }),
    corner('e4', { direction: 'right', tightness: 0.6278904374353078, turnDeg: 134.6432548084498 }),
    corner('e5', { direction: 'left', tightness: 0.4592574762922048, turnDeg: 94.00401727389732 }),
    straight('e6', { lengthM: 35.42424258516368 }),
    chicane('e7', { direction: 'left-right', restriction: 0.3061282211477534 }),
    straight('e8', { lengthM: 40.8805132116566 }),
    corner('e9', { direction: 'left', tightness: 0.8342097602757671, turnDeg: 138.09479549997243 }),
    straight('e10', { lengthM: 36.22939698781324 }),
  ],
}

/**
 * The fastest run, the ghost setup and the default ribbons for a track.
 *
 * @param spec - The track.
 * @returns What the ghost drives with.
 */
function prepared(spec: TrackSpec): { fastest: SolverResult; setup: GhostSetup; plan: InputPlan } {
  // Same steps as the app.
  const input = inputFor(spec)
  const fastest = quasiSteadySolver.compute(input)
  const setup = prepareGhost(input.line, arcIntegratorGeometry.compute(spec), getVehiclePreset('kart'))
  return { fastest, setup, plan: defaultInputs(setup, fastest) }
}

/**
 * A ribbon for a test.
 *
 * @param id - Its id; a leading b makes a brake ribbon.
 * @param startS - Start, metres.
 * @param endS - End, metres.
 * @returns The ribbon.
 */
const ribbon = (id: string, startS: number, endS: number): InputRibbon => ({ id, kind: id.startsWith('b') ? 'brake' : 'throttle', startS, endS, startPct: 100, endPct: 50 })

describe('where the driver adapts', () => {
  // A 100 m grid every metre, with the fastest run at 20 m/s throughout.
  const s = Float64Array.from({ length: 101 }, (_, i) => i)
  const setup = { track: { s } } as unknown as GhostSetup
  const fastest = { samples: Array.from(s, () => ({ speed: 20 })) } as unknown as SolverResult
  const plan: InputPlan = { brakes: [ribbon('b0', 10, 20), ribbon('b1', 50, 55), ribbon('b2', 80, 85)], throttles: [ribbon('t0', 25, 30), ribbon('t1', 60, 65)] }
  const followed = (cap: Float64Array) => Array.from(cap.keys()).filter((i) => cap[i] === Infinity)

  it('adapts everywhere with no changes', () => {
    expect(followed(driverCap(setup, plan, {}, fastest))).toEqual([])
  })

  it('follows a changed ribbon exactly from its start to the next untouched brake ribbon', () => {
    const cap = followed(driverCap(setup, plan, { t0: { endPct: 20 } }, fastest))
    expect([cap[0], cap.at(-1)]).toEqual([25, 49])
  })

  it('counts a ribbon moved earlier from its new start, and one moved later through its new end', () => {
    expect(followed(driverCap(setup, plan, { b0: { startShiftM: -5 } }, fastest))[0]).toBe(5)
    expect(followed(driverCap(setup, plan, { b0: { endShiftM: 35 } }, fastest)).at(-1)).toBe(79)
  })

  it('follows a removed ribbon and an added one, through to the next untouched brake', () => {
    expect(followed(driverCap(setup, plan, { b1: { removed: true } }, fastest)).at(-1)).toBe(79)
    const added = { kind: 'throttle', startS: 70, endS: 75, startPct: 100, endPct: 70 } as const
    expect(followed(driverCap(setup, plan, { x1: { added } }, fastest))).toEqual(Array.from({ length: 10 }, (_, i) => 70 + i))
  })
})

describe('a change at corner 1 (Matt, Dec 13)', () => {
  it('no longer sends the car wide corners later, while the changed corner still costs time', () => {
    // Braking all the way to a point 40 m later used to leave the car faster out of the hairpin, and 8 m wide at the last corner.
    const { fastest, setup, plan } = prepared(MATT_LIKE)
    const edits = { b0: { endShiftM: 40, endPct: 100 } }
    const v0 = fastest.samples[0]!.speed
    const fixed = ghostRun(setup, applyInputEdits(plan, edits), v0)
    const adapting = ghostRun(setup, applyInputEdits(plan, edits), v0, driverCap(setup, plan, edits, fastest))
    const lastCorner = (run: typeof fixed) => Math.max(...run.samples.flatMap((q, i) => (q.s > 300 ? [Math.abs(run.deviationM[i]!)] : [])))
    expect(lastCorner(fixed)).toBeGreaterThan(1)
    expect(lastCorner(adapting)).toBeLessThan(0.3)
    const optimal = ghostRun(setup, plan, v0, driverCap(setup, plan, {}, fastest))
    expect(adapting.totalTimeS).toBeGreaterThan(optimal.totalTimeS + 1)
  })

  it('still runs wide in the corner the user changed', () => {
    // Coming off the brakes early at corner 1 runs wide there, as before (INP-4).
    const { fastest, setup, plan } = prepared(MATT_LIKE)
    const edits = { b0: { endShiftM: -15, endPct: 0, startPct: 30 } }
    const run = ghostRun(setup, applyInputEdits(plan, edits), fastest.samples[0]!.speed, driverCap(setup, plan, edits, fastest))
    expect(run.maxDeviationM).toBeGreaterThan(1)
  })
})
