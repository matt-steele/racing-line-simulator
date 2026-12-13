/**
 * The default brake and throttle ribbons for a line: the optimal spots, read from the fastest
 * run and then tuned on the ghost so it follows the planned line (INP-5).
 *
 * Each braking stretch of the fastest run becomes a brake ribbon with the lightest start and
 * trail pressures that still keep the ghost on the line, and a throttle ribbon from 0 at
 * the slowest point to 100 where the fastest run is flat out again, started no earlier than
 * the ghost can take. Where the fastest run only lifts, a throttle ribbon dips to the highest
 * throttle that still holds the line and builds back to full.
 *
 * @module core/solver/default-inputs
 */
import type { InputPlan, InputRibbon, SolverResult, SolverSample } from './contract'
import type { PedalLevels } from './pedal-levels'
import { ghostEnv, type GhostSetup } from './ghost-run'
import { drive, type GhostState } from './ghost-step'
import { featuresOf, type Feature } from './input-features'
import { pruneInputs } from './prune-inputs'

/** How far the ghost may stray from the line with default inputs, metres. */
export const ON_LINE_TOLERANCE_M = 0.02

/** Default pedal values are whole multiples of this, percent: round numbers, and fewer tries while tuning. */
const PCT_STEP = 5

/** The pedal range in steps of {@link PCT_STEP}, searched from full pedal down. */
const PCT_STEPS_UP = { lo: 0, hi: 100 / PCT_STEP, safe: 'hi' } as const

/** A plan being tuned, with the car where the current feature starts. */
interface Tuning {
  /** The prepared line and car. */
  readonly setup: GhostSetup
  /** The fastest run's samples, on the same grid. */
  readonly samples: readonly SolverSample[]
  /** Where the tuning drive starts: where the previous feature is flat out again, the earliest a brake ribbon may move to. */
  readonly startIndex: number
  /** The car there. */
  readonly start: GhostState
  /** Pedal arrays every tuning drive reuses. */
  readonly scratch: PedalLevels
}

/** The car part-way into a tuning drive: every probe drives the same pedals up to here, so it is driven once. */
interface Checkpoint {
  /** The sample the probes start from. */
  readonly from: number
  /** The car there. */
  readonly car: GhostState
  /** The largest distance from the line on the way there, metres. */
  readonly dev: number
}

/**
 * The first sample at or after a distance along the line.
 *
 * @param s - Sample distances, ascending, metres.
 * @param at - The distance, metres.
 * @returns Its index.
 */
function indexAt(s: Float64Array, at: number): number {
  // Binary search for the first sample not before it.
  let lo = 0
  let hi = s.length - 1
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (s[mid]! < at - 1e-9) lo = mid + 1
    else hi = mid
  }
  return lo
}

/**
 * Drives the plan from the tuning start up to the first sample a change at a distance can affect.
 *
 * @param tuning - The setup, samples and starting car.
 * @param plan - Pedals every probe shares before that sample.
 * @param at - The earliest distance the probes change, metres.
 * @returns Where the probes start.
 */
function checkpoint(tuning: Tuning, plan: InputPlan, at: number): Checkpoint {
  // Never before the tuning start.
  const from = Math.max(tuning.startIndex, indexAt(tuning.setup.track.s, at))
  const { end, maxDev } = drive(ghostEnv(tuning.setup, plan, { from: tuning.startIndex, to: from }, tuning.scratch), { from: tuning.startIndex, to: from }, tuning.start)
  return { from, car: end, dev: maxDev }
}

/**
 * True when the ghost stays on the line through a feature with these ribbons.
 *
 * @param tuning - The setup, samples and starting car.
 * @param plan - The ribbons to try.
 * @param feature - The feature, for its window.
 * @param from - Where to start driving; the tuning start when absent.
 * @returns Whether it stays within tolerance.
 */
function holdsLine(tuning: Tuning, plan: InputPlan, feature: Feature, from?: Checkpoint): boolean {
  // Measure against where it started, so an earlier stray is not blamed on this feature; stop once it strays.
  const limit = Math.abs(tuning.start.n) + ON_LINE_TOLERANCE_M
  const at = from ?? { from: tuning.startIndex, car: tuning.start, dev: 0 }
  if (at.dev > limit) return false
  const env = ghostEnv(tuning.setup, plan, { from: at.from, to: feature.checkTo }, tuning.scratch)
  return drive(env, { from: at.from, to: feature.checkTo, limit }, at.car).maxDev <= limit
}

/**
 * The smallest (or largest) whole number in a range for which a test passes, by bisection.
 * The test must pass at the safe end.
 *
 * @param range - The range and which end is safe.
 * @param range.lo - Low end.
 * @param range.hi - High end.
 * @param range.safe - Which end always passes: 'hi' searches for the smallest pass, 'lo' for the largest.
 * @param passes - The test.
 * @returns The best value that passes.
 */
function bisect(range: { lo: number; hi: number; safe: 'lo' | 'hi' }, passes: (x: number) => boolean): number {
  // Keep a passing end and a failing end, and close them in.
  let good = range.safe === 'hi' ? range.hi : range.lo
  let bad = range.safe === 'hi' ? range.lo : range.hi
  if (passes(bad)) return bad
  while (Math.abs(good - bad) > 1) {
    const mid = Math.round((good + bad) / 2)
    if (passes(mid)) good = mid
    else bad = mid
  }
  return good
}

/**
 * Replaces one ribbon in a plan.
 *
 * @param plan - The plan.
 * @param ribbon - The new ribbon, matched by id.
 * @returns The plan with it swapped in.
 */
const withRibbon = (plan: InputPlan, ribbon: InputRibbon): InputPlan => {
  // Each kind keeps its own list.
  const swap = (list: readonly InputRibbon[]) => list.map((r) => (r.id === ribbon.id ? ribbon : r))
  return ribbon.kind === 'brake' ? { ...plan, brakes: swap(plan.brakes) } : { ...plan, throttles: swap(plan.throttles) }
}

/**
 * Tunes one feature's ribbons so the ghost holds the line through it.
 *
 * @param tuning - The setup, samples and starting car.
 * @param plan - The plan so far.
 * @param feature - The feature to tune.
 * @returns The plan with this feature tuned.
 */
function tuneFeature(tuning: Tuning, plan: InputPlan, feature: Feature): InputPlan {
  // Step 1: a brake ribbon gets the lightest pressures that hold the line: first where it starts, then the trail.
  let next = plan
  const s = (i: number) => tuning.samples[i]!.s
  if (feature.brake) {
    // If even full braking cannot make the corner (the car arrives faster than the fastest run did), brake earlier.
    let base = feature.brake
    if (!holdsLine(tuning, next, feature)) {
      const from = bisect({ lo: tuning.startIndex, hi: feature.from, safe: 'lo' }, (i) => holdsLine(tuning, withRibbon(next, { ...base, startS: s(i) }), feature))
      base = { ...base, startS: s(from) }
    }
    const at = checkpoint(tuning, withRibbon(next, base), base.startS)
    const startPct = PCT_STEP * bisect(PCT_STEPS_UP, (p) => holdsLine(tuning, withRibbon(next, { ...base, startPct: PCT_STEP * p }), feature, at))
    const endPct = PCT_STEP * bisect(PCT_STEPS_UP, (p) => holdsLine(tuning, withRibbon(next, { ...base, startPct, endPct: PCT_STEP * p }), feature, at))
    next = withRibbon(next, { ...base, startPct, endPct })
  }
  // Step 2: a throttle ribbon after braking starts as early as the line allows; a lift dips as little as it can.
  const t = feature.throttle
  if (feature.brake) {
    const at = checkpoint(tuning, next, s(t.fromIndex))
    const from = bisect({ lo: t.fromIndex, hi: t.toIndex, safe: 'hi' }, (i) => holdsLine(tuning, withRibbon(next, { ...t.ribbon, startS: s(i) }), feature, at))
    next = withRibbon(next, { ...t.ribbon, startS: s(from) })
  } else {
    const at = checkpoint(tuning, next, t.ribbon.startS)
    const startPct = PCT_STEP * bisect({ ...PCT_STEPS_UP, safe: 'lo' }, (p) => holdsLine(tuning, withRibbon(next, { ...t.ribbon, startPct: PCT_STEP * p }), feature, at))
    next = withRibbon(next, { ...t.ribbon, startPct })
  }
  return next
}

/**
 * The default ribbons for a line.
 *
 * @param setup - The prepared line and car.
 * @param fastest - The fastest run along the same line.
 * @returns Ribbons at the optimal spots, tuned so the ghost follows the line.
 */
export function defaultInputs(setup: GhostSetup, fastest: SolverResult): InputPlan {
  // Step 1: the braking and lifting features of the fastest run, with untuned ribbons.
  const samples = fastest.samples
  const features = featuresOf(samples)
  let plan: InputPlan = { brakes: features.flatMap((f) => (f.brake ? [f.brake] : [])), throttles: features.map((f) => f.throttle.ribbon) }
  // Step 2: tune each in driving order, carrying the car from one feature's flat-out point to the next.
  let car: GhostState = { n: 0, psi: 0, v: samples[0]?.speed ?? 0, t: 0 }
  const n = setup.track.s.length
  const scratch: PedalLevels = { brake: new Float64Array(n), throttle: new Float64Array(n) }
  let at = 0
  for (const feature of features) {
    plan = tuneFeature({ setup, samples, startIndex: at, start: car, scratch }, plan, feature)
    const exit = Math.max(at, Math.min(feature.throttle.toIndex, feature.next))
    car = drive(ghostEnv(setup, plan, { from: at, to: exit }, scratch), { from: at, to: exit }, car).end
    at = exit
  }
  // Step 3: drop the light dabs the ghost can do without.
  const pairs = features.map((f) => ({ ...(f.brake ? { brakeId: f.brake.id } : {}), throttleId: f.throttle.ribbon.id }))
  return pruneInputs(setup, { plan, pairs }, samples[0]?.speed ?? 0)
}
