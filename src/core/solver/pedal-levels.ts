/**
 * Brake and throttle levels along the line from the driver's ribbons (INP-1, INP-2).
 *
 * Brake follows each brake ribbon linearly from its start value to its end value and is
 * off elsewhere. Throttle follows each throttle ribbon the same way; after a ribbon it holds
 * its end value until the next brake ribbon starts, and from there it is off until the next
 * throttle ribbon. Before the first brake ribbon the car is flat out.
 *
 * @module core/solver/pedal-levels
 */
import type { InputPlan, InputRibbon } from './contract'

/** A stretch of samples by index, first to last inclusive. */
export interface SampleRange {
  /** First sample. */
  readonly from: number
  /** Last sample. */
  readonly to: number
}

/** Brake and throttle at each grid sample, 0 (off) to 1 (full). */
export interface PedalLevels {
  /** Brake pressure: 1 is the most braking the tyres can give in a straight line. */
  readonly brake: Float64Array
  /** Throttle: 1 is full power. */
  readonly throttle: Float64Array
}

/**
 * A ribbon's value at a distance inside it, 0 to 1.
 *
 * @param r - The ribbon.
 * @param s - Distance along the line, metres, between its start and end.
 * @returns The pedal level there.
 */
function ribbonAt(r: InputRibbon, s: number): number {
  // Linear from start to end; a zero-length ribbon uses its end value.
  const span = r.endS - r.startS
  const f = span > 0 ? (s - r.startS) / span : 1
  return (r.startPct + (r.endPct - r.startPct) * f) / 100
}

/**
 * Brake level at every sample.
 *
 * @param brakes - Brake ribbons in driving order.
 * @param s - Distance of each sample along the line, metres.
 * @param range - The samples to fill; the rest are left as they are.
 * @param out - Where to write, one entry per sample.
 * @returns Brake at each sample, 0 to 1.
 */
function brakeLevels(brakes: readonly InputRibbon[], s: Float64Array, range: SampleRange, out: Float64Array): Float64Array {
  // Walk the samples and ribbons together; outside every ribbon the brake is off.
  let r = 0
  for (let i = range.from; i <= range.to; i++) {
    while (r < brakes.length && brakes[r]!.endS < s[i]!) r++
    const ribbon = brakes[r]
    out[i] = ribbon && ribbon.startS <= s[i]! ? ribbonAt(ribbon, s[i]!) : 0
  }
  return out
}

/**
 * Throttle outside every throttle ribbon: held at the last ribbon's end value until a brake
 * ribbon starts after it, then off; flat out before any brake ribbon.
 *
 * @param ribbon - The last throttle ribbon started, if any.
 * @param lastBrakeS - Start of the last brake ribbon passed, metres; -Infinity when none.
 * @returns Throttle, 0 to 1.
 */
function heldThrottle(ribbon: InputRibbon | undefined, lastBrakeS: number): number {
  // A brake started at or after the ribbon's end lifts the throttle.
  if (Number.isFinite(lastBrakeS) && lastBrakeS >= (ribbon?.endS ?? -Infinity)) return 0
  return ribbon ? ribbon.endPct / 100 : 1
}

/**
 * Throttle level at every sample.
 *
 * @param plan - The driver's ribbons.
 * @param s - Distance of each sample along the line, metres.
 * @param range - The samples to fill; the rest are left as they are.
 * @param out - Where to write, one entry per sample.
 * @returns Throttle at each sample, 0 to 1.
 */
function throttleLevels(plan: InputPlan, s: Float64Array, range: SampleRange, out: Float64Array): Float64Array {
  // Step 1: track the last brake start and the last throttle ribbon started, both passed so far.
  let b = 0
  let t = 0
  let lastBrakeS = -Infinity
  for (let i = range.from; i <= range.to; i++) {
    const at = s[i]!
    while (b < plan.brakes.length && plan.brakes[b]!.startS <= at) lastBrakeS = plan.brakes[b++]!.startS
    while (t < plan.throttles.length && plan.throttles[t]!.startS <= at) t++
    const ribbon = plan.throttles[t - 1]
    // Step 2: inside a ribbon follow it; after it hold its end value until a brake ribbon starts.
    out[i] = ribbon && at <= ribbon.endS ? ribbonAt(ribbon, at) : heldThrottle(ribbon, lastBrakeS)
  }
  return out
}

/**
 * Brake and throttle at every sample.
 *
 * @param plan - The driver's ribbons.
 * @param s - Distance of each sample along the line, metres.
 * @param range - Only these samples, when a drive needs only a stretch; every sample when absent.
 * @param into - Arrays to reuse, so repeated short drives allocate nothing; new arrays when absent.
 * @returns The pedal levels.
 */
export function pedalLevels(plan: InputPlan, s: Float64Array, range: SampleRange = { from: 0, to: s.length - 1 }, into?: PedalLevels): PedalLevels {
  // The two pedals are independent; where the ribbons overlap, both apply.
  const out = into ?? { brake: new Float64Array(s.length), throttle: new Float64Array(s.length) }
  return { brake: brakeLevels(plan.brakes, s, range, out.brake), throttle: throttleLevels(plan, s, range, out.throttle) }
}
