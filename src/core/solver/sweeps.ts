/**
 * The quasi-steady-state speed profile: cornering limit, then forward and backward sweeps (SIM-1).
 *
 * @module core/solver/sweeps
 */
import type { MetersPerSecond } from '@core/units'
import type { VehicleParams } from '@core/vehicle'
import type { SolverGrid } from './resample'
import { corneringLimit, dragAccel, powerAccel, remainingGrip, topSpeed } from './vehicle-model'

/**
 * Cornering limit at every sample, capped at the car's top speed.
 *
 * @param car - The car.
 * @param grid - The solver grid.
 * @returns Fastest steady speed at each sample, m/s.
 */
export function limitProfile(car: VehicleParams, grid: SolverGrid): Float64Array {
  // On a flat track the car can never beat its top speed, so that caps straights too.
  const cap = topSpeed(car)
  const limit = new Float64Array(grid.s.length)
  for (let i = 0; i < limit.length; i++) limit[i] = corneringLimit(car, grid.curvature[i]!, cap)
  return limit
}

/**
 * Forward sweep: the fastest the car can accelerate, from the start speed.
 *
 * Acceleration is the smaller of engine push and grip left after cornering, minus drag.
 *
 * @param car - The car.
 * @param grid - The solver grid.
 * @param limit - Cornering limit at each sample, m/s.
 * @param startSpeed - Speed at the first sample, m/s.
 * @returns Acceleration-limited speed at each sample, m/s.
 */
export function forwardSweep(car: VehicleParams, grid: SolverGrid, limit: Float64Array, startSpeed: MetersPerSecond): Float64Array {
  // Step 1: start at the given speed, but never above the first sample's limit.
  const v = new Float64Array(limit.length)
  v[0] = Math.min(startSpeed, limit[0]!)
  // Step 2: v² grows by 2 a Δs over each step, with a from the speed at the step's start.
  for (let i = 0; i < v.length - 1; i++) {
    const vi = v[i]!
    const drive = Math.min(powerAccel(car, vi), remainingGrip(car, vi, grid.curvature[i]!))
    const accel = drive - dragAccel(car, vi)
    const next = Math.sqrt(Math.max(0, vi * vi + 2 * accel * grid.stepM))
    v[i + 1] = Math.min(next, limit[i + 1]!)
  }
  return v
}

/**
 * Backward sweep: the fastest the car can arrive at each sample and still slow down in time.
 *
 * Braking uses the grip left after cornering, helped by drag. It runs from the finish back to the start.
 *
 * @param car - The car.
 * @param grid - The solver grid.
 * @param limit - Cornering limit at each sample, m/s.
 * @returns Braking-limited speed at each sample, m/s.
 */
export function backwardSweep(car: VehicleParams, grid: SolverGrid, limit: Float64Array): Float64Array {
  // Step 1: the finish is free, so the last sample only has its cornering limit.
  const last = limit.length - 1
  const v = new Float64Array(limit.length)
  v[last] = limit[last]!
  // Step 2: walking backwards, v² can be higher by 2 a_brake Δs, with a_brake from the later speed.
  for (let i = last; i > 0; i--) {
    const vi = v[i]!
    const decel = remainingGrip(car, vi, grid.curvature[i]!) + dragAccel(car, vi)
    const before = Math.sqrt(vi * vi + 2 * decel * grid.stepM)
    v[i - 1] = Math.min(before, limit[i - 1]!)
  }
  return v
}

/**
 * The full speed profile: the lowest of the cornering limit, the forward sweep and the backward sweep.
 *
 * The car starts on a flying lap at its top speed, or slower if it must already brake for the first bend.
 *
 * @param car - The car.
 * @param grid - The solver grid.
 * @returns Speed at each sample, m/s.
 */
export function speedProfile(car: VehicleParams, grid: SolverGrid): Float64Array {
  // Step 1: the braking sweep sets the fastest possible arrival at every point, including the start.
  const limit = limitProfile(car, grid)
  const braking = backwardSweep(car, grid, limit)
  // Step 2: accelerate forward from that start speed; braking points pull the trace down where needed.
  const accelerating = forwardSweep(car, grid, braking, braking[0]!)
  return accelerating
}
