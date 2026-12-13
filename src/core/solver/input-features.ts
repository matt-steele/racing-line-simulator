/**
 * Where the fastest run brakes and lifts: the features the default ribbons are built from (INP-5).
 *
 * @module core/solver/input-features
 */
import type { InputRibbon, SolverSample } from './contract'

/** Pedal level above which a sample counts as braking, 0 to 1. */
const BRAKING = 0.02
/** Throttle below which a sample counts as lifting, 0 to 1. */
const LIFTING = 0.98
/** A lift counts only if the throttle drops at least this low, 0 to 1. */
const REAL_LIFT = 0.9
/** A lift that ends this close before a braking zone is part of it, metres. */
const LIFT_JOIN_M = 3
/** After the last feature the tuning drive runs this far past the flat-out point, so the car can settle, metres. */
const SETTLE_M = 10
/** Stretches closer than this merge into one, metres. */
const MERGE_GAP_M = 2

/** A stretch of samples, by index. */
interface Stretch {
  /** First sample. */
  readonly from: number
  /** Last sample. */
  readonly to: number
}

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
 * Stretches of samples that pass a test, merging any closer together than {@link MERGE_GAP_M}.
 *
 * @param samples - The fastest run's samples.
 * @param inside - The test.
 * @returns The stretches in order.
 */
function stretches(samples: readonly SolverSample[], inside: (p: SolverSample, i: number) => boolean): Stretch[] {
  // Open a stretch on the first passing sample, close it on the last, and merge short gaps.
  const out: Stretch[] = []
  let open = -1
  samples.forEach((p, i) => {
    const yes = inside(p, i)
    if (yes && open < 0) open = i
    if ((!yes || i === samples.length - 1) && open >= 0) {
      const to = yes ? i : i - 1
      const last = out.at(-1)
      if (last && samples[open]!.s - samples[last.to]!.s < MERGE_GAP_M) out[out.length - 1] = { from: last.from, to }
      else out.push({ from: open, to })
      open = -1
    }
  })
  return out
}

/**
 * Index of the slowest sample in a range.
 *
 * @param samples - The samples.
 * @param from - First index.
 * @param to - Last index (included).
 * @returns The index.
 */
function slowest(samples: readonly SolverSample[], from: number, to: number): number {
  // Plain scan.
  let best = from
  for (let i = from; i <= to; i++) if (samples[i]!.speed < samples[best]!.speed) best = i
  return best
}

/**
 * First sample at or after an index where the fastest run is flat out again, before a limit.
 *
 * @param samples - The samples.
 * @param from - Where to start looking.
 * @param limit - Last index allowed.
 * @returns The index, or the limit.
 */
function flatOutFrom(samples: readonly SolverSample[], from: number, limit: number): number {
  // Full throttle with no brake.
  for (let i = from; i <= limit; i++) if (samples[i]!.throttle >= LIFTING && samples[i]!.brake === 0) return i
  return limit
}

/**
 * True when a lift matters on its own: the throttle drops well below full, and it does not run
 * straight into a braking zone (that lift is just the start of the braking).
 *
 * @param samples - The samples.
 * @param lift - The lifting stretch.
 * @param brakeStarts - Where each braking zone starts, metres.
 * @returns Whether to give it its own throttle ribbon.
 */
function isRealLift(samples: readonly SolverSample[], lift: Stretch, brakeStarts: readonly number[]): boolean {
  // Deep enough, and clear of the next braking zone.
  let low = 1
  for (let i = lift.from; i <= lift.to; i++) low = Math.min(low, samples[i]!.throttle)
  const end = samples[lift.to]!.s
  return low <= REAL_LIFT && !brakeStarts.some((b) => b >= end && b - end < LIFT_JOIN_M)
}

/**
 * The braking and lifting features of the fastest run, in driving order, with untuned, safe ribbons:
 * full brake pressure to the end of braking, and the throttle back only where the fastest run is flat out.
 *
 * @param samples - The fastest run's samples.
 * @returns The features.
 */
export function featuresOf(samples: readonly SolverSample[]): Feature[] {
  // Step 1: braking zones, then lifts that sit outside them.
  const last = samples.length - 1
  const brakes = stretches(samples, (p) => p.brake > BRAKING)
  const covered = new Uint8Array(samples.length)
  const zones = brakes.map((b, k) => {
    const limit = (brakes[k + 1]?.from ?? last + 1) - 1
    const apex = slowest(samples, b.from, limit)
    const full = Math.max(apex, flatOutFrom(samples, apex, limit))
    covered.fill(1, b.from, full + 1)
    return { from: b.from, to: b.to, apex, full }
  })
  const brakeStarts = brakes.map((b) => samples[b.from]!.s)
  const lifts = stretches(samples, (p, i) => !covered[i] && p.brake === 0 && p.throttle < LIFTING).filter((l) => isRealLift(samples, l, brakeStarts))
  // Step 2: one feature each, sorted, each tuned up to the next one's start.
  const raw = [...zones.map((z) => ({ ...z, braking: true })), ...lifts.map((l) => ({ from: l.from, to: l.to, apex: l.from, full: l.to + 1 > last ? last : l.to + 1, braking: false }))].sort((a, b) => a.from - b.from)
  let nb = 0
  let nt = 0
  return raw.map((f, k) => {
    const s = (i: number) => samples[i]!.s
    const brake: InputRibbon | undefined = f.braking ? { id: `b${nb++}`, kind: 'brake', startS: s(f.from), endS: s(f.to), startPct: 100, endPct: 100 } : undefined
    // Untuned ribbons start safe: after braking the throttle waits for the flat-out point; a lift starts fully off.
    const ribbon: InputRibbon = { id: `t${nt++}`, kind: 'throttle', startS: s(f.braking ? f.full : f.apex), endS: s(f.full), startPct: 0, endPct: 100 }
    const checkTo = checkEnd(samples, raw[k + 1] ?? null, f.full)
    return { from: f.from, next: raw[k + 1]?.from ?? last, checkTo, ...(brake ? { brake } : {}), throttle: { ribbon, fromIndex: f.apex, toIndex: f.full } }
  })
}
