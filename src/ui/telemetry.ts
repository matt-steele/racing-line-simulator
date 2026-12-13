/**
 * The run's telemetry at a moment of the replay (SCORE-1; Matt, Dec 13): where the car is and
 * which way it points, the time since the start, its speed and its lateral load, read between
 * the solver's samples.
 *
 * @module ui/telemetry
 */
import type { SolverSample } from '@core/solver'

/** Telemetry at one point of the run. */
export interface Telemetry {
  /** Distance along the line, metres. */
  readonly s: number
  /** Time since the start, seconds, held to the run. */
  readonly t: number
  /** Speed, metres per second. */
  readonly speed: number
  /** Lateral load, g; positive pulls left. */
  readonly latG: number
  /** East position, metres. */
  readonly x: number
  /** North position, metres. */
  readonly y: number
  /** Direction of travel, radians from east, counter-clockwise. */
  readonly heading: number
}

/**
 * The index of the last sample at or before a time, by binary search.
 *
 * @param samples - The run's samples, in time order.
 * @param t - The time, seconds, already held to the run.
 * @returns The index; the next sample is at or after the time.
 */
function sampleBefore(samples: readonly SolverSample[], t: number): number {
  // Halve the range until the two ends are neighbours.
  let lo = 0
  let hi = samples.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (samples[mid]!.t <= t) lo = mid
    else hi = mid
  }
  return lo
}

/**
 * The run's telemetry at a time, straight-line blended between the two samples either side.
 *
 * @param samples - The run's samples, in time order.
 * @param t - Time since the start, seconds.
 * @returns The telemetry then, or null for a run with no samples.
 */
export function telemetryAtTime(samples: readonly SolverSample[], t: number): Telemetry | null {
  // Step 1: hold the time to the run and find the samples either side.
  const first = samples[0]
  const last = samples.at(-1)
  if (!first || !last) return null
  const at = Math.min(last.t, Math.max(first.t, t))
  const lo = Math.min(sampleBefore(samples, at), Math.max(0, samples.length - 2))
  const a = samples[lo]!
  const b = samples[lo + 1] ?? a
  // Step 2: blend them; the heading is the way from one to the other.
  const f = b.t > a.t ? (at - a.t) / (b.t - a.t) : 0
  const mix = (u: number, v: number) => u + (v - u) * f
  const heading = b === a ? 0 : Math.atan2(b.y - a.y, b.x - a.x)
  return { s: mix(a.s, b.s), t: at, speed: mix(a.speed, b.speed), latG: mix(a.latG, b.latG), x: mix(a.x, b.x), y: mix(a.y, b.y), heading }
}

/**
 * Lateral load in words: its size and which way it pulls.
 *
 * @param latG - Lateral load, g; positive pulls left.
 * @returns For example "1.21 g left", or "0.00 g" when it is too small to have a side.
 */
export const lateralText = (latG: number): string => {
  // Below a hundredth of a g the side is noise.
  const size = Math.abs(latG).toFixed(2)
  return size === '0.00' ? '0.00 g' : `${size} g ${latG > 0 ? 'left' : 'right'}`
}
