/**
 * The default brake and throttle ribbons for a line: the optimal spots, read from the fastest
 * run and then tuned on the ghost so it follows the planned line (INP-5).
 *
 * The corners are read from the whole lap's speed, never from the track's elements (see
 * input-features), so a real circuit built from many short pieces gets a brake before each tight
 * corner or complex and a lift wherever speed only needs scrubbing (Matt, Dec 14). Each brake
 * ribbon gets the lightest start and trail pressures that still keep the ghost on the line. After
 * braking, the throttle comes back at the brake's end, at a partial throttle if the line allows,
 * and squeezes on to full as early as it can (Beckman, The Physics of Racing, parts 5, 17 and 18).
 * A lift dips to the highest throttle that holds the line; a brake that needs no pressure is shown
 * as a lift, or as a stretch with the throttle off; a lift that need not dip at all is dropped.
 * Each corner is tuned with the rest of the lap driven at the fastest run's speed, as the app
 * drives untouched ribbons, so one corner's slack is never spent in another.
 *
 * @module core/solver/default-inputs
 */
import type { VehicleParams } from '@core/vehicle'
import type { InputPlan, InputRibbon, SolverResult, SolverSample } from './contract'
import type { PedalLevels } from './pedal-levels'
import { ghostEnv, type GhostSetup } from './ghost-run'
import { drive, type GhostState } from './ghost-step'
import { lapFeatures, type Feature } from './input-features'

/**
 * Which way of placing the default ribbons this is. The user's ribbon changes are saved against
 * ribbon ids, which belong to the defaults they were made on; raise this whenever the defaults are
 * placed differently, so changes saved against older defaults are not applied to the wrong corners.
 */
export const DEFAULT_INPUTS_VERSION = 4

/**
 * Share of the tyres' grip the default inputs are planned for. They are a sensible lap, not the
 * limit: braking a little early, turning in and squeezing the throttle with grip in hand, so the
 * user has time to find. At four fifths, a KA100-like kart on Matt's Perris layout laps in about
 * 47 s on the defaults against a 42.3 s fastest run, as a real one would (Matt, Dec 14).
 */
export const DEFAULT_GRIP_SHARE = 0.8

/**
 * The car the default inputs are planned for: the real car with {@link DEFAULT_GRIP_SHARE} of its
 * grip for turning and accelerating, but all of its braking: a driver keeps grip in hand through a
 * corner, yet brakes hard and short in a straight line before it (Matt, Dec 14). Its fastest run sets where the defaults brake and lift and how fast untouched ribbons are
 * driven; the ghost itself still has the real car's grip.
 *
 * @param car - The real car.
 * @returns The car to plan with.
 */
export const plannerCar = (car: VehicleParams): VehicleParams => ({ ...car, gripMu: car.gripMu * DEFAULT_GRIP_SHARE, brakeGrip: (car.brakeGrip ?? 1) / DEFAULT_GRIP_SHARE })

/** How far the ghost may stray from the line with default inputs, metres. */
export const ON_LINE_TOLERANCE_M = 0.15

/** The throttle's start and end are tuned in steps of this many samples (2 m on the solver grid). */
const END_STEP = 8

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
  /**
   * The driver's speed limit at each sample, as the app drives untouched ribbons: the fastest run's
   * speed, except through this feature, whose ribbons are followed exactly up to the next feature.
   */
  readonly cap: Float64Array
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
  const { end, maxDev } = drive({ ...ghostEnv(tuning.setup, plan, { from: tuning.startIndex, to: from }, tuning.scratch), cap: tuning.cap }, { from: tuning.startIndex, to: from }, tuning.start)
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
  const env = { ...ghostEnv(tuning.setup, plan, { from: at.from, to: feature.checkTo }, tuning.scratch), cap: tuning.cap }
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
 * @returns The plan with this feature tuned, and the feature as it ended up: a braking zone that
 *   needs no brake becomes a lift.
 */
function tuneFeature(tuning: Tuning, plan: InputPlan, feature: Feature): { plan: InputPlan; feature: Feature } {
  // Step 1: a brake ribbon gets the lightest pressures that hold the line.
  let next = plan
  const s = (i: number) => tuning.samples[i]!.s
  if (feature.brake) {
    // If even full braking cannot make the corner (the car arrives faster than the fastest run did), brake earlier if that helps.
    let base = feature.brake
    if (!holdsLine(tuning, next, feature)) {
      const tries = (i: number) => holdsLine(tuning, withRibbon(next, { ...base, startS: s(i) }), feature)
      const from = bisect({ lo: tuning.startIndex, hi: feature.from, safe: 'lo' }, tries)
      // Only when braking earlier works: braking from far back to a crawl is no answer; the next, finer reading is.
      if (tries(from)) base = { ...base, startS: s(from) }
    }
    const at = checkpoint(tuning, withRibbon(next, base), base.startS)
    // Hard first, trailing off: the lightest trail with full pressure at the start, then the lightest start no lighter than the trail.
    const endPct = PCT_STEP * bisect(PCT_STEPS_UP, (p) => holdsLine(tuning, withRibbon(next, { ...base, endPct: PCT_STEP * p }), feature, at))
    const startPct = PCT_STEP * bisect({ ...PCT_STEPS_UP, lo: endPct / PCT_STEP }, (p) => holdsLine(tuning, withRibbon(next, { ...base, startPct: PCT_STEP * p, endPct }), feature, at))
    // A brake tuned to no pressure only lifts the throttle: try it as a lift, which reads as what it is.
    if (startPct === 0) {
      next = withRibbon(next, { ...base, startPct, endPct })
      const lift = asLift(tuning, next, { ...feature, brake: { ...base, startPct, endPct } })
      if (lift) return lift
    } else {
      // A brake that is needed at all is a stab: full pressure at the start, trailing off (Matt, Dec 14: kart brakes bite).
      next = withRibbon(next, { ...base, startPct: 100, endPct })
    }
  }
  // Step 2: then the throttle ribbon; a brake that still needs no pressure is shown as what it is, the throttle off.
  const tuned = tuneThrottle(tuning, next, feature)
  const brake = next.brakes.find((r) => r.id === feature.brake?.id)
  return { plan: brake && brake.startPct === 0 ? offThrottle(tuned, brake, feature.throttle.ribbon.id) : tuned, feature }
}

/**
 * Turns an empty brake ribbon into the throttle-off stretch it really is: a throttle ribbon held at
 * none from where the brake started to where the corner's throttle ribbon starts. The ghost drives
 * it the same way, since a brake ribbon only lifts the throttle until the next throttle ribbon.
 *
 * @param plan - The tuned plan, with the empty brake ribbon.
 * @param brake - The empty brake ribbon.
 * @param throttleId - The corner's throttle ribbon.
 * @returns The plan with the brake ribbon swapped for a throttle-off ribbon.
 */
function offThrottle(plan: InputPlan, brake: InputRibbon, throttleId: string): InputPlan {
  // The off stretch ends where the throttle comes back on.
  const on = plan.throttles.find((r) => r.id === throttleId)!
  const off: InputRibbon = { id: brake.id.replace(/^b/, 'c'), kind: 'throttle', startS: brake.startS, endS: on.startS, startPct: 0, endPct: 0 }
  const throttles = [...plan.throttles, off].sort((a, b) => a.startS - b.startS)
  return { brakes: plan.brakes.filter((r) => r.id !== brake.id), throttles }
}

/**
 * A braking zone tuned to no brake pressure, turned into a lift: the brake ribbon goes, and the
 * throttle ribbon comes off where it started, dips as little as the line allows and builds back to full.
 *
 * @param tuning - The setup, samples and starting car.
 * @param plan - The plan with the zone's empty brake ribbon.
 * @param feature - The zone, with that brake ribbon.
 * @returns The plan and feature as a lift, or null when the ghost cannot hold the line with it.
 */
function asLift(tuning: Tuning, plan: InputPlan, feature: Feature): { plan: InputPlan; feature: Feature } | null {
  // The throttle ribbon takes over the brake's start; its untuned end is where the car is flat out.
  const brake = feature.brake!
  const t = feature.throttle
  const ribbon: InputRibbon = { ...t.ribbon, startS: brake.startS, endS: tuning.samples[t.toIndex]!.s, startPct: 0, endPct: 100 }
  const lift: Feature = { from: feature.from, next: feature.next, checkTo: feature.checkTo, throttle: { ribbon, fromIndex: feature.from, toIndex: t.toIndex } }
  const without = { brakes: plan.brakes.filter((r) => r.id !== brake.id), throttles: plan.throttles }
  const tuned = tuneThrottle(tuning, withRibbon(without, ribbon), lift)
  const final = tuned.throttles.find((r) => r.id === ribbon.id)!
  return holdsLine(tuning, tuned, lift) ? { plan: tuned, feature: { ...lift, throttle: { ...lift.throttle, ribbon: final } } } : null
}

/**
 * The first sample at or after a distance, kept within a throttle ribbon's samples. Sample distances
 * are whole steps, but dividing one by the step can come out a hair above the whole number, which
 * once pointed past the last sample and crashed the app on Matt's closed track (Dec 14).
 *
 * @param alongM - Distance from the first sample, metres.
 * @param stepM - Spacing between samples, metres.
 * @param range - The ribbon's first and last sample indexes.
 * @param range.fromIndex - First sample index.
 * @param range.toIndex - Last sample index.
 * @returns The sample index, between fromIndex and toIndex.
 */
export function firstIndexFrom(alongM: number, stepM: number, range: { readonly fromIndex: number; readonly toIndex: number }): number {
  // Allow for rounding before taking the next whole sample, then stay within the ribbon.
  const index = Math.ceil(alongM / stepM - 1e-6)
  return Math.min(range.toIndex, Math.max(range.fromIndex, index))
}

/**
 * Tunes a feature's throttle ribbon: after braking it starts as early as the line allows, a lift
 * dips as little as it can, and then either reaches full as soon as the line allows.
 *
 * @param tuning - The setup, samples and starting car.
 * @param plan - The plan with the feature's brake ribbon tuned.
 * @param feature - The feature.
 * @returns The plan with its throttle ribbon tuned.
 */
function tuneThrottle(tuning: Tuning, plan: InputPlan, feature: Feature): InputPlan {
  // Step 1: the start (in steps), or the depth of a lift.
  const s = (i: number) => tuning.samples[i]!.s
  const t = feature.throttle
  const at = checkpoint(tuning, plan, s(t.fromIndex))
  const holds = (r: InputRibbon) => holdsLine(tuning, withRibbon(plan, r), feature, at)
  let ribbon = t.ribbon
  const span = Math.floor((t.toIndex - t.fromIndex) / END_STEP)
  const startAt = (k: number) => (k === span ? t.toIndex : t.fromIndex + k * END_STEP)
  // After braking: back on a partial throttle where the brake ends, as much as the line allows; if even none is too
  // much there, the throttle waits instead, as long as it must.
  const partial = { ...ribbon, startS: s(t.fromIndex) }
  if (feature.brake && holds(partial)) ribbon = { ...partial, startPct: PCT_STEP * bisect({ ...PCT_STEPS_UP, safe: 'lo' }, (p) => holds({ ...partial, startPct: PCT_STEP * p })) }
  else if (feature.brake) ribbon = { ...ribbon, startS: s(startAt(bisect({ lo: 0, hi: span, safe: 'hi' }, (k) => holds({ ...ribbon, startS: s(startAt(k)) })))) }
  else ribbon = { ...ribbon, startPct: PCT_STEP * bisect({ ...PCT_STEPS_UP, safe: 'lo' }, (p) => holds({ ...ribbon, startPct: PCT_STEP * p })) }
  // Step 2: the end, in steps of a few samples: full throttle as soon as the line allows.
  const first = firstIndexFrom(ribbon.startS - s(0), tuning.setup.track.stepM, t)
  const steps = Math.floor((t.toIndex - first) / END_STEP)
  const end = bisect({ lo: 0, hi: steps, safe: 'hi' }, (k) => holds({ ...ribbon, endS: k === steps ? ribbon.endS : s(first + k * END_STEP) }))
  return withRibbon(plan, end === steps ? ribbon : { ...ribbon, endS: s(first + end * END_STEP) })
}

/**
 * The most speed the driver allows where the ribbons are untouched: the fastest run's speed (see driverCap).
 *
 * @param samples - The fastest run's samples.
 * @param n - Samples on the grid.
 * @returns The limit at each sample, m/s.
 */
const speedLimit = (samples: readonly SolverSample[], n: number): Float64Array => Float64Array.from({ length: n }, (_, i) => samples[i]?.speed ?? Infinity)

/**
 * Tunes every feature's ribbons in driving order, carrying the car from one feature's flat-out point to the next.
 *
 * @param setup - The prepared line and car.
 * @param samples - The fastest run's samples.
 * @param features - The features, with untuned ribbons.
 * @returns The tuned plan, and the features as they ended up.
 */
function tuneAll(setup: GhostSetup, samples: readonly SolverSample[], features: readonly Feature[]): { plan: InputPlan; features: Feature[] } {
  // Start from the untuned ribbons, then tune one feature at a time.
  let plan: InputPlan = { brakes: features.flatMap((f) => (f.brake ? [f.brake] : [])), throttles: features.map((f) => f.throttle.ribbon) }
  let car: GhostState = { n: 0, psi: 0, v: samples[0]?.speed ?? 0, t: 0 }
  const n = setup.track.s.length
  const scratch: PedalLevels = { brake: new Float64Array(n), throttle: new Float64Array(n) }
  const limit = speedLimit(samples, n)
  let at = 0
  const tuned: Feature[] = []
  features.forEach((given, k) => {
    const cap = Float64Array.from(limit).fill(Infinity, given.from, features[k + 1]?.from ?? n)
    const step = tuneFeature({ setup, samples, startIndex: at, start: car, scratch, cap }, plan, given)
    plan = step.plan
    const feature = step.feature
    // A lift tuned to full throttle does nothing: it goes.
    const lift = plan.throttles.find((r) => r.id === feature.throttle.ribbon.id)
    const idle = !feature.brake && lift !== undefined && lift.startPct >= 100
    if (idle) plan = { ...plan, throttles: plan.throttles.filter((r) => r.id !== feature.throttle.ribbon.id) }
    else tuned.push(feature)
    const exit = Math.max(at, Math.min(feature.throttle.toIndex, feature.next))
    car = drive({ ...ghostEnv(setup, plan, { from: at, to: exit }, scratch), cap: limit }, { from: at, to: exit }, car).end
    at = exit
  })
  return { plan, features: tuned }
}

/**
 * The default ribbons for a line: a brake and a throttle ribbon for each corner that needs braking,
 * and a lift for each that only needs speed scrubbed, as a driver would use them. The corners come
 * from the fastest run's speed over the whole lap, not from the track's elements.
 *
 * @param setup - The prepared line and car.
 * @param fastest - The fastest run along the same line.
 * @returns Ribbons at the optimal spots, tuned so the ghost follows the line.
 */
export function defaultInputs(setup: GhostSetup, fastest: SolverResult): InputPlan {
  // The lap's corners, each tuned in driving order.
  return tuneAll(setup, fastest.samples, lapFeatures(fastest.samples)).plan
}
