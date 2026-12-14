/**
 * The closed-lap speed profile (SIM-8, TRK-12): on a circuit the car crosses the line at the
 * speed it finishes the lap with, so the sweeps wrap round the lap instead of starting from
 * a flying start.
 *
 * @module core/solver/closed-lap
 */
import type { SweepContext } from './sweeps'
import { dragAccel, powerAccel, tractionAccel } from './vehicle-model'

/**
 * Index of the smallest value among the lap's own samples (the closing sample repeats the first).
 *
 * @param v - Speeds, the last repeating the first.
 * @returns The index, 0 to length - 2.
 */
function slowestIndex(v: Float64Array): number {
  // A plain scan; ties take the first.
  let best = 0
  for (let i = 1; i < v.length - 1; i++) if (v[i]! < v[best]!) best = i
  return best
}

/**
 * Backward sweep round the lap from the slowest cornering limit, where the car can be no faster.
 *
 * @param ctx - The sweep context.
 * @param limit - Cornering limit at each sample, the last repeating the first.
 * @returns Braking-limited speed at each sample, the last equal to the first.
 */
export function backwardLap(ctx: SweepContext, limit: Float64Array): Float64Array {
  // Step 1: start at the slowest point, which no braking can make slower still.
  const { car, limits, stepM } = ctx
  const period = limit.length - 1
  const v = Float64Array.from(limit)
  const start = slowestIndex(limit)
  // Step 2: walk backwards one whole lap: v² can be higher by 2 a_brake Δs, with a_brake from the later speed.
  for (let k = 0; k < period; k++) {
    const after = (start - k + period) % period
    const before = (after - 1 + period) % period
    const va = v[after]!
    const decel = limits.brake(after, va) + dragAccel(car, va) - limits.gravityAlong(after)
    v[before] = Math.min(Math.sqrt(Math.max(0, va * va + 2 * decel * stepM)), limit[before]!)
  }
  v[period] = v[0]!
  return v
}

/**
 * Forward sweep round the lap from the slowest point of the braking trace, run twice so the
 * speed at the start line is the speed the lap finishes with.
 *
 * @param ctx - The sweep context.
 * @param ceiling - Braking-limited speed at each sample, the last repeating the first.
 * @returns Speed at each sample, the last equal to the first.
 */
export function forwardLap(ctx: SweepContext, ceiling: Float64Array): Float64Array {
  // Step 1: start at the slowest point of the braking trace.
  const { car, limits, stepM } = ctx
  const period = ceiling.length - 1
  const v = Float64Array.from(ceiling)
  const start = slowestIndex(ceiling)
  // Step 2: v² grows by 2 a Δs over each step; the second lap starts from where the first one ended.
  for (let k = 0; k < 2 * period; k++) {
    const i = (start + k) % period
    const next = (i + 1) % period
    const vi = v[i]!
    const drive = Math.min(powerAccel(car, vi), tractionAccel(car, limits.drive(i, vi)))
    const accel = drive - dragAccel(car, vi) + limits.gravityAlong(i)
    v[next] = Math.min(Math.sqrt(Math.max(0, vi * vi + 2 * accel * stepM)), ceiling[next]!)
  }
  v[period] = v[0]!
  return v
}
