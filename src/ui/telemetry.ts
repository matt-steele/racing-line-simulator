/**
 * The run's telemetry at a distance along the line (SCORE-1; Matt, Dec 13): where the car is,
 * the time since the start, its speed and its lateral load, read between the solver's samples.
 *
 * @module ui/telemetry
 */
import type { SolverSample } from '@core/solver'

/** Telemetry at one point of the run. */
export interface Telemetry {
  /** Distance along the line, metres, held to the run's ends. */
  readonly s: number
  /** Time since the start, seconds. */
  readonly t: number
  /** Speed, metres per second. */
  readonly speed: number
  /** Lateral load, g; positive pulls left. */
  readonly latG: number
  /** East position, metres. */
  readonly x: number
  /** North position, metres. */
  readonly y: number
}

/**
 * The run's telemetry at a distance along the line, straight-line blended between the two samples either side.
 *
 * @param samples - The run's samples, in order of distance.
 * @param s - Distance along the line, metres.
 * @returns The telemetry there, or null for a run with no samples.
 */
export function telemetryAt(samples: readonly SolverSample[], s: number): Telemetry | null {
  // Step 1: hold the distance to the run, then find the first sample at or past it.
  const first = samples[0]
  const last = samples.at(-1)
  if (!first || !last) return null
  const at = Math.min(last.s, Math.max(first.s, s))
  let lo = 0
  let hi = samples.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (samples[mid]!.s <= at) lo = mid
    else hi = mid
  }
  // Step 2: blend the two samples either side.
  const a = samples[lo]!
  const b = samples[hi]!
  const f = b.s > a.s ? (at - a.s) / (b.s - a.s) : 0
  const mix = (u: number, v: number) => u + (v - u) * f
  return { s: at, t: mix(a.t, b.t), speed: mix(a.speed, b.speed), latG: mix(a.latG, b.latG), x: mix(a.x, b.x), y: mix(a.y, b.y) }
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
