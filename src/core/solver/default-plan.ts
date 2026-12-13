/**
 * The pedal plan the fastest run uses, as a starting point for the driver's markers
 * (INP-1 to INP-3, an early INP-5).
 *
 * @module core/solver/default-plan
 */
import type { BrakeZone, DriverPlan, SolverResult, SolverSample } from './contract'

/** Brake above this share counts as braking. */
const BRAKING = 0.02

/** Throttle at or above this share counts as full throttle. */
const FULL_THROTTLE = 0.98

/** Braking stretches shorter than this, metres, are ignored as noise. */
const MIN_ZONE_M = 0.5

/**
 * The end of the braking stretch that starts at a sample.
 *
 * @param samples - The fastest run's samples.
 * @param from - First braking sample.
 * @returns Index of the last braking sample.
 */
function brakingEnd(samples: readonly SolverSample[], from: number): number {
  // Walk while the car is braking.
  let k = from
  while (k + 1 < samples.length && samples[k + 1]!.brake > BRAKING) k++
  return k
}

/**
 * Braking stretches belong to one corner, and share a zone, when the car gains less than this
 * share of its speed between them (a lift or dab mid-corner rather than a new corner).
 */
const MERGE_SPEED_GAIN = 0.1

/** Braking stretches closer together than this, metres, also belong to one corner. */
const MERGE_GAP_M = 8

/** A braking stretch, as sample indices. */
interface Stretch {
  /** First braking sample. */
  readonly from: number
  /** Last braking sample. */
  readonly to: number
}

/**
 * The braking stretches of a run, ignoring very short ones, grouped by corner.
 *
 * @param samples - The fastest run's samples.
 * @returns Groups of stretches, each group one corner, in driving order.
 */
function cornerGroups(samples: readonly SolverSample[]): Stretch[][] {
  // Step 1: every braking stretch long enough to matter.
  const stretches: Stretch[] = []
  for (let i = 0; i < samples.length; i++) {
    if (samples[i]!.brake <= BRAKING) continue
    const to = brakingEnd(samples, i)
    if (samples[to]!.s - samples[i]!.s >= MIN_ZONE_M) stretches.push({ from: i, to })
    i = to
  }
  // Step 2: stretches the car barely speeds up between belong to the same corner.
  const groups: Stretch[][] = []
  for (const st of stretches) {
    const last = groups[groups.length - 1]
    const prev = last?.[last.length - 1]
    if (last && prev && sameCorner(samples, prev, st)) last.push(st)
    else groups.push([st])
  }
  return groups
}

/**
 * True when two braking stretches belong to one corner: little distance or little speed gained between them.
 *
 * @param samples - The run's samples.
 * @param prev - The earlier stretch.
 * @param next - The later stretch.
 * @returns Whether they share a zone.
 */
function sameCorner(samples: readonly SolverSample[], prev: Stretch, next: Stretch): boolean {
  // Close together, or the car barely speeds up in between.
  if (samples[next.from]!.s - samples[prev.to]!.s < MERGE_GAP_M) return true
  return peakSpeed(samples, prev.to, next.from) < (1 + MERGE_SPEED_GAIN) * samples[prev.to]!.speed
}

/**
 * Highest speed in a stretch of samples.
 *
 * @param samples - The run's samples.
 * @param from - First index.
 * @param to - Last index, inclusive.
 * @returns The highest speed, m/s.
 */
function peakSpeed(samples: readonly SolverSample[], from: number, to: number): number {
  // A plain scan.
  let best = 0
  for (let k = from; k <= to; k++) best = Math.max(best, samples[k]!.speed)
  return best
}

/**
 * Index of the first full-throttle sample at or after a sample.
 *
 * @param samples - The fastest run's samples.
 * @param from - Where to start looking.
 * @returns The index, or the last sample.
 */
function fullThrottleFrom(samples: readonly SolverSample[], from: number): number {
  // Walk until the car is flat out.
  let k = from
  while (k + 1 < samples.length && samples[k]!.throttle < FULL_THROTTLE) k++
  return k
}

/**
 * The plan the fastest run drives: one brake zone per corner, in driving order. Braking
 * starts where the first braking stretch starts, turn-in is where it ends, and the throttle
 * point is where the car is next flat out after the corner's last braking.
 * Following it reproduces the fastest run closely and never overcooks.
 *
 * @param fastest - The fastest run for the line (no plan given).
 * @returns The plan.
 */
export function fastestPlan(fastest: SolverResult): DriverPlan {
  // One zone per group of braking stretches.
  const { samples } = fastest
  const groups = cornerGroups(samples)
  const zones = groups.map((group, n): BrakeZone => {
    const first = group[0]!
    const last = group[group.length - 1]!
    // Back on the throttle by the next corner's brake point at the latest, so zones never overlap.
    const nextBrake = groups[n + 1]?.[0]?.from ?? samples.length - 1
    const throttle = Math.min(fullThrottleFrom(samples, last.to), nextBrake)
    return { id: `b${n}`, brakeS: samples[first.from]!.s, turnInS: samples[first.to]!.s, throttleS: samples[throttle]!.s }
  })
  return { zones }
}
