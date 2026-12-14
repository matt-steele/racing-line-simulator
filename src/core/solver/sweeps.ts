/**
 * The quasi-steady-state speed profile: cornering limit, then forward and backward sweeps (SIM-1, SIM-8).
 *
 * @module core/solver/sweeps
 */
import type { MetersPerSecond } from '@core/units'
import type { VehicleParams } from '@core/vehicle'
import type { BoundaryMode } from './contract'
import type { SampleLimits } from './limits'
import { dragAccel, powerAccel, topSpeed, tractionAccel } from './vehicle-model'
import { backwardLap, forwardLap } from './closed-lap'

/** Everything a sweep needs: the car, the per-sample limits, the grid size and spacing. */
export interface SweepContext {
  /** The car. */
  readonly car: VehicleParams
  /** Per-sample tyre and gravity limits. */
  readonly limits: SampleLimits
  /** Number of grid samples. */
  readonly count: number
  /** Grid spacing, metres. */
  readonly stepM: number
}

/**
 * Cornering limit at every sample, capped at the car's top speed.
 *
 * @param ctx - The sweep context.
 * @returns Fastest steady speed at each sample, m/s.
 */
export function limitProfile(ctx: SweepContext): Float64Array {
  // On the level the car can never beat its top speed, so that caps straights too.
  const cap = topSpeed(ctx.car)
  const limit = new Float64Array(ctx.count)
  for (let i = 0; i < limit.length; i++) limit[i] = ctx.limits.cornering(i, cap)
  return limit
}

/**
 * Forward sweep: the fastest the car can accelerate, from the start speed.
 *
 * Acceleration is the smaller of engine push and the tyres' drive limit, minus drag, plus gravity along the track.
 *
 * @param ctx - The sweep context.
 * @param ceiling - Highest allowed speed at each sample, m/s.
 * @param startSpeed - Speed at the first sample, m/s.
 * @returns Acceleration-limited speed at each sample, m/s.
 */
export function forwardSweep(ctx: SweepContext, ceiling: Float64Array, startSpeed: MetersPerSecond): Float64Array {
  // Step 1: start at the given speed, but never above the first sample's ceiling.
  const { car, limits, stepM } = ctx
  const v = new Float64Array(ceiling.length)
  v[0] = Math.min(startSpeed, ceiling[0]!)
  // Step 2: v² grows by 2 a Δs over each step, with a from the speed at the step's start.
  for (let i = 0; i < v.length - 1; i++) {
    const vi = v[i]!
    const drive = Math.min(powerAccel(car, vi), tractionAccel(car, limits.drive(i, vi)))
    const accel = drive - dragAccel(car, vi) + limits.gravityAlong(i)
    const next = Math.sqrt(Math.max(0, vi * vi + 2 * accel * stepM))
    v[i + 1] = Math.min(next, ceiling[i + 1]!)
  }
  return v
}

/**
 * Backward sweep: the fastest the car can arrive at each sample and still slow down in time.
 *
 * Braking uses the tyres' brake limit, helped by drag and by any uphill. It runs from the finish back to the start.
 *
 * @param ctx - The sweep context.
 * @param limit - Cornering limit at each sample, m/s.
 * @returns Braking-limited speed at each sample, m/s.
 */
export function backwardSweep(ctx: SweepContext, limit: Float64Array): Float64Array {
  // Step 1: the finish is free, so the last sample only has its cornering limit.
  const { car, limits, stepM } = ctx
  const last = limit.length - 1
  const v = new Float64Array(limit.length)
  v[last] = limit[last]!
  // Step 2: walking backwards, v² can be higher by 2 a_brake Δs, with a_brake from the later speed.
  for (let i = last; i > 0; i--) {
    const vi = v[i]!
    const decel = limits.brake(i, vi) + dragAccel(car, vi) - limits.gravityAlong(i)
    const before = Math.sqrt(Math.max(0, vi * vi + 2 * decel * stepM))
    v[i - 1] = Math.min(before, limit[i - 1]!)
  }
  return v
}

/**
 * The full speed profile: the lowest of the cornering limit, the forward sweep and the backward sweep.
 *
 * @param ctx - The sweep context.
 * @param boundary - How the run starts and finishes (SIM-8).
 * @returns Speed at each sample, m/s.
 */
export function speedProfile(ctx: SweepContext, boundary: BoundaryMode): Float64Array {
  // Step 1: the cornering limit everywhere; a circuit wraps both sweeps round the lap (TRK-12).
  const limit = limitProfile(ctx)
  if (boundary === 'closedLap' && limit.length > 2) return forwardLap(ctx, backwardLap(ctx, limit))
  // Step 2: the braking sweep sets the fastest possible arrival at every point, including the start.
  const braking = backwardSweep(ctx, limit)
  // Step 3: flying start and free finish: begin at the fastest arrival braking allows (at most top
  // speed) and accelerate forward; braking points pull the trace down where needed.
  switch (boundary) {
    case 'flyingStartFreeFinish':
    case 'closedLap':
      return forwardSweep(ctx, braking, braking[0]!)
  }
}
