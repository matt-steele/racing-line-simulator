/**
 * The corners of the fastest run, and the brake and throttle ribbons a driver would use for each (INP-5).
 *
 * A corner is a dip in the fastest run's speed: the speed falls from a peak to a low point (the
 * apex) and rises again, each by at least a set swing. Smaller wobbles, where the line's curvature
 * flickers through a long corner, are not corners; the driver just holds the throttle there. Each
 * corner gets the classic inputs (Beckman, The Physics of Racing, parts 4 and 23): one brake ribbon
 * from where the fastest run starts braking toward the apex, trailing off as the car turns in, then
 * one throttle ribbon squeezing on from the end of braking to full at the exit. A corner taken
 * without braking gets a lift instead: a throttle ribbon that dips and builds back to full.
 *
 * @module core/solver/input-features
 */
import type { InputRibbon, SolverSample } from './contract'

/** Pedal level above which a sample counts as braking, 0 to 1. */
export const BRAKING = 0.02
/** Throttle below which a sample counts as lifting, 0 to 1. */
export const LIFTING = 0.98
/** After the last feature the tuning drive runs this far past the flat-out point, so the car can settle, metres. */
const SETTLE_M = 10
/** Braking ends once this share of the corner's speed loss is shed; the rest is trail and coasting. */
const BRAKE_SHED = 0.85
/** The throttle is full by the time the car has won back this share of the speed it lost. */
const THROTTLE_REGAIN = 0.5
/** Braking pauses shorter than this stay one braking stretch, metres. */
export const MERGE_GAP_M = 2
/** The smallest speed swing that can make a corner, m/s, whatever the share of speed asked for. */
const MIN_SWING_MS = 0.5

/** A place where the driver must slow: a braking zone, or a lift with no braking. */
export interface Feature {
  /** First sample of the feature. */
  readonly from: number
  /** First sample of the next feature, or the last sample. */
  readonly next: number
  /** End of the window the feature is tuned over: to the next feature's flat-out point, so slowing too little here cannot spoil it. */
  readonly checkTo: number
  /** The brake ribbon, for a braking zone. */
  readonly brake?: InputRibbon
  /** The throttle ribbon, and the samples its start may be tuned between. */
  readonly throttle: { readonly ribbon: InputRibbon; readonly fromIndex: number; readonly toIndex: number }
}

/** A corner found in the fastest run, by sample index. */
export interface Corner {
  /** Where the driver first brakes or lifts for it. */
  readonly from: number
  /** Last braking sample, for a braking corner. */
  readonly brakeTo?: number
  /** The slowest point. */
  readonly apex: number
  /** Where the fastest run is flat out again. */
  readonly full: number
}

/**
 * Where a feature's tuning drive can stop: at the next feature's flat-out point, so slowing too little here
 * cannot spoil it; after the last feature, a short way past its own flat-out point.
 *
 * @param samples - The fastest run's samples.
 * @param next - The next feature, or null for the last.
 * @param full - This feature's flat-out sample.
 * @returns The last sample to check.
 */
function checkEnd(samples: readonly SolverSample[], next: { readonly full: number } | null, full: number): number {
  // Past the next feature's flat-out point, or past the settle distance, the car is on its way again.
  if (next) return next.full
  let i = full
  while (i < samples.length - 1 && samples[i]!.s - samples[full]!.s < SETTLE_M) i++
  return i
}

/**
 * First sample at or after an index where the fastest run is flat out again, before a limit.
 *
 * @param samples - The samples.
 * @param from - Where to start looking.
 * @param limit - Last index allowed.
 * @returns The index, or the limit.
 */
export function flatOutFrom(samples: readonly SolverSample[], from: number, limit: number): number {
  // Full throttle with no brake.
  for (let i = from; i <= limit; i++) if (samples[i]!.throttle >= LIFTING && samples[i]!.brake === 0) return i
  return limit
}

/**
 * The speed's peaks and low points, ignoring swings smaller than a share of the speed.
 *
 * @param samples - The fastest run's samples.
 * @param swing - The smallest swing that counts, as a share of the speed (0.1 is 10%).
 * @returns Indices of the low points (apexes), each with the peak before it.
 */
export function speedDips(samples: readonly SolverSample[], swing: number): { peak: number; apex: number }[] {
  // Zigzag: follow the speed down from a peak until it climbs back by the swing, then up again.
  const big = (v: number) => Math.max(MIN_SWING_MS, swing * v)
  const out: { peak: number; apex: number }[] = []
  let hi = 0
  let lo = -1
  samples.forEach((p, i) => {
    if (lo < 0) {
      if (p.speed > samples[hi]!.speed) hi = i
      else if (samples[hi]!.speed - p.speed >= big(samples[hi]!.speed)) lo = i
    } else if (p.speed < samples[lo]!.speed) lo = i
    else if (p.speed - samples[lo]!.speed >= big(samples[lo]!.speed)) {
      out.push({ peak: hi, apex: lo })
      hi = i
      lo = -1
    }
  })
  if (lo >= 0) out.push({ peak: hi, apex: lo })
  return out
}

/**
 * The first sample in a range whose speed passes a level, or the range's end.
 *
 * @param samples - The samples.
 * @param range - The indices to search.
 * @param range.from - First index.
 * @param range.to - Last index.
 * @param passes - The test, given the speed and the sample.
 * @returns The index, or the range's end when none passes.
 */
export function firstWhere(samples: readonly SolverSample[], range: { from: number; to: number }, passes: (v: number, p: SolverSample) => boolean): number {
  // Walk from one end to the other.
  const to = Math.min(range.to, samples.length - 1)
  for (let i = range.from; i <= to; i++) if (passes(samples[i]!.speed, samples[i]!)) return i
  return range.to
}

/**
 * One corner's inputs from its dip. Braking runs from the start of the fastest run's last braking
 * stretch before the apex until most of that stretch's speed is shed ({@link BRAKE_SHED}); the last bit of slowing into the apex is left to the trail
 * and to coasting. The throttle builds to full by the time the car has won back part of the speed it
 * lost ({@link THROTTLE_REGAIN}), or by the flat-out point if that is later.
 *
 * @param samples - The fastest run's samples.
 * @param dip - The peaks around the corner and its apex.
 * @param dip.peak - The peak before.
 * @param dip.apex - The apex.
 * @param dip.after - The peak after, or the last sample.
 * @returns The corner, or null when the fastest run neither brakes nor lifts for it.
 */
function cornerOf(samples: readonly SolverSample[], dip: { peak: number; apex: number; after: number }): Corner | null {
  // Step 1: where the throttle first lifts after the peak, and the last braking before the apex.
  const v = (i: number) => samples[i]!.speed
  const apexV = v(dip.apex)
  const lift = firstWhere(samples, { from: dip.peak, to: dip.apex + 1 }, (_, p) => p.brake > BRAKING || p.throttle < LIFTING)
  if (lift > dip.apex) return null
  const regain = apexV + THROTTLE_REGAIN * (v(dip.after) - apexV)
  const full = Math.max(firstWhere(samples, { from: dip.apex, to: dip.after }, (x) => x >= regain), flatOutFrom(samples, dip.apex, dip.after))
  const lastBrake = lastBraking(samples, lift, dip.apex)
  if (lastBrake < 0) return { from: lift, apex: dip.apex, full }
  // Step 2: the braking stretch that leads into the corner, and where most of the speed is shed.
  const first = brakingStart(samples, lift, lastBrake)
  const shed = v(first) - BRAKE_SHED * (v(first) - apexV)
  return { from: first, brakeTo: Math.max(first, firstWhere(samples, { from: first, to: lastBrake }, (x) => x <= shed)), apex: dip.apex, full }
}

/**
 * The last braking sample in a range.
 *
 * @param samples - The samples.
 * @param from - First index.
 * @param to - Last index.
 * @returns Its index, or -1 when nothing in the range brakes.
 */
export function lastBraking(samples: readonly SolverSample[], from: number, to: number): number {
  // Scan back from the end.
  for (let i = to; i >= from; i--) if (samples[i]!.brake > BRAKING) return i
  return -1
}

/**
 * Where the braking stretch ending at a sample starts, bridging gaps shorter than {@link MERGE_GAP_M}.
 * Earlier, separate dabs on the way in are not part of it; the driver holds the throttle there.
 *
 * @param samples - The samples.
 * @param from - Earliest index allowed.
 * @param end - The stretch's last braking sample.
 * @returns The stretch's first braking sample.
 */
function brakingStart(samples: readonly SolverSample[], from: number, end: number): number {
  // Walk back while the braking keeps going (or pauses only briefly).
  let first = end
  for (let i = end; i >= from; i--) {
    if (samples[i]!.brake > BRAKING) first = i
    else if (samples[first]!.s - samples[i]!.s >= MERGE_GAP_M) break
  }
  return first
}

/**
 * The corners of the fastest run, in driving order, with untuned, safe ribbons: full brake pressure
 * through the braking, and the throttle back only where the fastest run is flat out.
 *
 * @param samples - The fastest run's samples.
 * @param swing - The smallest speed swing that makes a corner, as a share of the speed.
 * @returns One feature per corner.
 */
export function featuresOf(samples: readonly SolverSample[], swing: number): Feature[] {
  // The corners, each kept clear of the next one's peak.
  const last = samples.length - 1
  const dips = speedDips(samples, swing)
  return featuresFrom(samples, dips.flatMap((d, k) => cornerOf(samples, { ...d, after: Math.max(d.apex, (dips[k + 1]?.peak ?? last + 1) - 1) }) ?? []))
}

/**
 * Features from corners, in driving order, with untuned, safe ribbons: full brake pressure through
 * the braking, and the throttle back only where the corner is flat out.
 *
 * @param samples - The fastest run's samples.
 * @param corners - The corners, in driving order.
 * @returns A brake ribbon (if it brakes) and a throttle ribbon for each.
 */
export function featuresFrom(samples: readonly SolverSample[], corners: readonly Corner[]): Feature[] {
  // Ids count each kind separately; a lift corner has no brake ribbon.
  const last = samples.length - 1
  let nb = 0
  return corners.map((c, k) => {
    const s = (i: number) => samples[i]!.s
    const braking = c.brakeTo !== undefined
    const brake: InputRibbon | undefined = braking ? { id: `b${nb++}`, kind: 'brake', startS: s(c.from), endS: s(c.brakeTo!), startPct: 100, endPct: 100 } : undefined
    // Untuned ribbons start safe: after braking the throttle waits for the flat-out point; a lift starts fully off.
    const ribbon: InputRibbon = { id: `t${k}`, kind: 'throttle', startS: s(braking ? c.full : c.from), endS: s(c.full), startPct: 0, endPct: 100 }
    const checkTo = checkEnd(samples, corners[k + 1] ?? null, c.full)
    return { from: c.from, next: corners[k + 1]?.from ?? last, checkTo, ...(brake ? { brake } : {}), throttle: { ribbon, fromIndex: braking ? c.brakeTo! : c.from, toIndex: c.full } }
  })
}
