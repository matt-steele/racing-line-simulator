/**
 * The corners of the fastest run, and the brake and throttle ribbons a driver would use for each (INP-5).
 *
 * The corners are read from the whole lap, never from the track's elements: a real circuit built
 * from many short pieces has a corner wherever the car really has to slow, however many elements
 * make it up (Matt, Dec 14). The lap splits into sectors at its flat-out stretches: the straights
 * and near-straights where the fastest run is on full throttle for a good while. Inside a sector,
 * every heavy stop (one that sheds a good share of the speed) is a corner with its own brake ribbon,
 * braking in a straight line down to the corner's speed (Beckman, The Physics of Racing, parts 5
 * and 18). The lighter dabs and lifts that follow a slow corner, or fill a medium-speed sector,
 * are not stops of their own: the driver holds a partial throttle through them, and squeezes on
 * to full as early as the line allows before the next straight (parts 17 and 18). A sector with no
 * heavy stop gets a lift: a throttle ribbon that comes off to a partial throttle and builds back to full.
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
/**
 * Braking pauses shorter than this stay one stop, metres: the fastest run brakes in dabs wherever
 * the line's curvature wobbles from one short element to the next, and a driver brakes once for the lot.
 */
export const MERGE_GAP_M = 10
/** A flat-out stretch at least this long ends a sector: the car is on a straight between corners, metres. */
const SECTOR_GAP_M = 15
/** A stop that sheds at least this share of the speed it starts at is heavy: a corner with its own brake. */
const HEAVY_SHARE = 0.15
/** ... and at least this much speed, m/s, so a dab at a crawl is never a corner. */
const HEAVY_MIN_MS = 2.5
/** Once back on full throttle this far, the next lighter stop is a lift of its own, metres. */
const FULL_AGAIN_M = 8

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
  /** Where the brake ribbon starts, for a braking corner: the stop's hardest burst of braking. */
  readonly brakeFrom?: number
  /** Where the brake ribbon ends, for a braking corner. */
  readonly brakeTo?: number
  /** Where the throttle is full again: the start of the next straight, or just before the next corner's brake. */
  readonly full: number
}

/** A stretch of samples, both ends included. */
interface Span {
  /** First sample. */
  readonly from: number
  /** Last sample. */
  readonly to: number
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
 * True where the fastest run is flat out: full throttle, no brake.
 *
 * @param p - A sample.
 * @returns Whether it is flat out.
 */
const flatOut = (p: SolverSample): boolean => p.throttle >= LIFTING && p.brake <= BRAKING

/**
 * The lap's sectors: the stretches between flat-out runs of at least {@link SECTOR_GAP_M}, each from
 * the first sample off full throttle to the first sample of the next long flat-out run.
 *
 * @param samples - The fastest run's samples.
 * @returns The sectors in driving order; a sector still going at the finish ends at the last sample.
 */
export function sectorsOf(samples: readonly SolverSample[]): Span[] {
  // Walk the lap, opening a sector off full throttle and closing it once a long flat-out run begins.
  const last = samples.length - 1
  const out: Span[] = []
  let open = -1
  let flatFrom = -1
  for (let i = 0; i <= last; i++) {
    const p = samples[i]!
    if (!flatOut(p)) {
      if (open < 0) open = i
      flatFrom = -1
      continue
    }
    if (flatFrom < 0) flatFrom = i
    if (open >= 0 && p.s - samples[flatFrom]!.s >= SECTOR_GAP_M) {
      out.push({ from: open, to: flatFrom })
      open = -1
    }
  }
  if (open >= 0) out.push({ from: open, to: flatFrom >= 0 ? flatFrom : last })
  return out
}

/**
 * The stops in a stretch: braking, bridging pauses shorter than {@link MERGE_GAP_M}.
 *
 * @param samples - The samples.
 * @param range - The stretch.
 * @returns Each stop's first and last braking sample, in driving order.
 */
function stopsIn(samples: readonly SolverSample[], range: Span): Span[] {
  // Open a stop at the first braking sample; it runs on while the next braking comes soon enough.
  const out: Span[] = []
  for (let i = range.from; i <= range.to; i++) {
    if (samples[i]!.brake <= BRAKING) continue
    let end = i
    for (let j = i; j <= range.to; j++) {
      if (samples[j]!.brake > BRAKING) end = j
      else if (samples[j]!.s - samples[end]!.s >= MERGE_GAP_M) break
    }
    out.push({ from: i, to: end })
    i = end
  }
  return out
}

/**
 * True when a stop is heavy: it sheds at least {@link HEAVY_SHARE} of its entry speed, and {@link HEAVY_MIN_MS}.
 *
 * @param samples - The samples.
 * @param stop - The stop.
 * @returns Whether the driver brakes for it as a corner of its own.
 */
function heavy(samples: readonly SolverSample[], stop: Span): boolean {
  // Compare the speed lost with the speed it started at.
  const v0 = samples[stop.from]!.speed
  const lost = v0 - samples[stop.to]!.speed
  return lost >= HEAVY_MIN_MS && lost >= HEAVY_SHARE * v0
}

/**
 * The burst of braking that sheds the most speed in a stop: the fastest run brakes in a few hard
 * stabs through a complex, and the driver's one hard brake is the biggest of them (Matt, Dec 14:
 * kart brakes bite, so they are short and hard, not a long gentle squeeze over the whole complex).
 *
 * @param samples - The samples.
 * @param stop - The stop.
 * @returns The burst's first and last braking sample.
 */
function hardestBurst(samples: readonly SolverSample[], stop: Span): Span {
  // Walk the stop's braking runs, keeping the one that loses the most speed.
  let best: Span = stop
  let bestLoss = -1
  for (let i = stop.from; i <= stop.to; i++) {
    if (samples[i]!.brake <= BRAKING) continue
    let end = i
    while (end < stop.to && samples[end + 1]!.brake > BRAKING) end++
    const loss = samples[i]!.speed - samples[end]!.speed
    if (loss > bestLoss) {
      best = { from: i, to: end }
      bestLoss = loss
    }
    i = end
  }
  return best
}

/**
 * How far the fastest run has been flat out just before a sample, metres.
 *
 * @param samples - The samples.
 * @param at - The sample.
 * @param from - The earliest sample to look back to.
 * @returns The length of the flat-out run ending just before it.
 */
function flatBefore(samples: readonly SolverSample[], at: number, from: number): number {
  // Walk back while flat out.
  let i = at
  while (i > from && flatOut(samples[i - 1]!)) i--
  return samples[at]!.s - samples[i]!.s
}

/**
 * Where the throttle first comes off on the way into a stop: the start of the stretch off full throttle that holds it.
 *
 * @param samples - The samples.
 * @param at - The stop's first sample.
 * @param from - The earliest sample allowed.
 * @returns The sample.
 */
function liftStart(samples: readonly SolverSample[], at: number, from: number): number {
  // Walk back while off full throttle.
  let i = at
  while (i > from && !flatOut(samples[i - 1]!)) i--
  return i
}

/**
 * The corners of one sector. Every heavy stop is a braking corner. The lighter stops and lifts are
 * the throttle's: right after a corner the driver holds a partial throttle through them, but once
 * back on full throttle for a while ({@link FULL_AGAIN_M}) the next ones are a lift of their own, a
 * medium-speed scrub. Each corner's throttle runs on to the next corner or the straight after the sector.
 *
 * @param samples - The fastest run's samples.
 * @param sector - The sector.
 * @returns Its corners, in driving order; none when the fastest run is flat out throughout.
 */
function sectorCorners(samples: readonly SolverSample[], sector: Span): Corner[] {
  // Step 1: where each corner starts: a heavy stop, or a lighter stop after a while on full throttle (or the sector's start).
  const starts: { from: number; brakeFrom?: number; brakeTo?: number }[] = []
  for (const stop of stopsIn(samples, sector)) {
    const prev = starts[starts.length - 1]
    if (heavy(samples, stop)) {
      const burst = hardestBurst(samples, stop)
      starts.push({ from: stop.from, brakeFrom: burst.from, brakeTo: burst.to })
    }
    else if (!prev) starts.push({ from: sector.from })
    else if (flatBefore(samples, stop.from, prev.from) >= FULL_AGAIN_M) starts.push({ from: liftStart(samples, stop.from, prev.from) })
  }
  // Step 2: a sector of lifts alone is one lift from its start.
  if (starts.length === 0) return sector.to > sector.from ? [{ from: sector.from, full: sector.to }] : []
  // Step 3: each corner's throttle is full by the next corner, or by the straight after the sector.
  return starts.map((c, k) => ({ ...c, full: Math.max(c.brakeTo ?? c.from, (starts[k + 1]?.from ?? sector.to + 1) - 1) }))
}

/**
 * The corners of the whole lap, in driving order: every sector's corners.
 *
 * @param samples - The fastest run's samples.
 * @returns The corners.
 */
export function lapCorners(samples: readonly SolverSample[]): Corner[] {
  // Each sector stands alone: a long flat-out run lies between any two.
  return sectorsOf(samples).flatMap((sector) => sectorCorners(samples, sector))
}

/**
 * The lap's features with untuned, safe ribbons: full brake pressure through each braking zone,
 * and the throttle back only where the corner is flat out.
 *
 * @param samples - The fastest run's samples.
 * @returns A brake ribbon (if it brakes) and a throttle ribbon for each corner.
 */
export function lapFeatures(samples: readonly SolverSample[]): Feature[] {
  // Ids count each kind separately; a lift corner has no brake ribbon.
  const corners = lapCorners(samples)
  const last = samples.length - 1
  let nb = 0
  return corners.map((c, k) => {
    const s = (i: number) => samples[i]!.s
    const braking = c.brakeTo !== undefined
    const brake: InputRibbon | undefined = braking ? { id: `b${nb++}`, kind: 'brake', startS: s(c.brakeFrom ?? c.from), endS: s(c.brakeTo!), startPct: 100, endPct: 100 } : undefined
    // Untuned ribbons start safe: after braking the throttle waits for the flat-out point; a lift starts fully off.
    const ribbon: InputRibbon = { id: `t${k}`, kind: 'throttle', startS: s(braking ? c.full : c.from), endS: s(c.full), startPct: 0, endPct: 100 }
    const checkTo = checkEnd(samples, corners[k + 1] ?? null, c.full)
    return { from: c.from, next: corners[k + 1]?.from ?? last, checkTo, ...(brake ? { brake } : {}), throttle: { ribbon, fromIndex: braking ? c.brakeTo! : c.from, toIndex: c.full } }
  })
}
