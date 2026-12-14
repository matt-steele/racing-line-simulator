/**
 * Turns a speed profile into every SIM-2 channel: time, G, pedals and steering.
 *
 * @module core/solver/channels
 */
import type { VehicleParams } from '@core/vehicle'
import { GRAVITY } from './constants'
import type { SolverSample } from './contract'
import type { SolverGrid } from './resample'
import type { SweepContext } from './sweeps'
import { powerAccel } from './vehicle-model'

/**
 * Clamps a value into 0 to 1.
 *
 * @param value - Any number.
 * @returns The value limited to the unit range.
 */
const unit = (value: number): number => Math.min(1, Math.max(0, value))

/**
 * Acceleration over the step between two samples, from v₂² = v₁² + 2 a Δs.
 *
 * @param speed - Speed profile, m/s.
 * @param a - Index of the step's first sample.
 * @param stepM - Grid spacing, metres.
 * @returns Acceleration, m/s² (negative when slowing).
 */
function stepAccel(speed: Float64Array, a: number, stepM: number): number {
  // Constant acceleration over one step links the two speeds.
  const v1 = speed[a]!
  const v2 = speed[a + 1]!
  return (v2 * v2 - v1 * v1) / (2 * stepM)
}

/**
 * Longitudinal acceleration at a sample, matched to the sweep that produced it.
 *
 * The forward sweep sets each speeding-up step from the state at its start, and the
 * backward sweep sets each braking step from the state at its end. So a sample takes
 * the braking step that ends on it when there is one, otherwise the speeding-up step
 * that starts at it. On the sample where braking begins, neither applies: it is the
 * hand-over between pedals, so it reads as zero.
 *
 * @param speed - Speed profile, m/s.
 * @param i - Sample index.
 * @param stepM - Grid spacing, metres.
 * @returns Acceleration, m/s² (negative when slowing).
 */
function longAccelAt(speed: Float64Array, i: number, stepM: number): number {
  // Step 1: a single sample has no steps at all.
  if (speed.length < 2) return 0
  // Step 2: the braking step that ends here, if any (and always at the finish).
  const behind = i > 0 ? stepAccel(speed, i - 1, stepM) : 0
  if (behind < 0 || i === speed.length - 1) return behind
  // Step 3: the speeding-up step that starts here; zero where a braking zone begins.
  const ahead = stepAccel(speed, i, stepM)
  return ahead >= 0 ? ahead : 0
}

/**
 * Throttle and brake that produce a given acceleration at a sample.
 *
 * The tyres must supply the acceleration plus whatever drag, rolling, scrub and any uphill take away.
 * A push is a share of engine power; a pull is a share of the tyres' brake limit.
 *
 * @param ctx - The sweep context (car and limits).
 * @param i - Sample index.
 * @param speed - Speed at the sample, m/s.
 * @param accel - Longitudinal acceleration, m/s².
 * @returns Throttle and brake, each 0 to 1, never both above 0.
 */
function pedalsFor(ctx: SweepContext, i: number, speed: number, accel: number): { throttle: number; brake: number } {
  // Net push needed from the tyres once drag and gravity are accounted for.
  const push = accel + ctx.limits.resist(i, speed) - ctx.limits.gravityAlong(i)
  if (push >= 0) return { throttle: unit(push / powerAccel(ctx.car, speed)), brake: 0 }
  // Braking: share of the brake limit; if cornering uses all the grip, any braking is full braking.
  const grip = ctx.limits.brake(i, speed)
  return { throttle: 0, brake: grip > 0 ? unit(-push / grip) : 1 }
}

/**
 * Steering wheel angle from the bicycle model: road wheel angle ≈ atan(wheelbase × κ), times the steering ratio.
 *
 * @param car - The car.
 * @param curvature - Line curvature, 1/m.
 * @returns Steering wheel angle, radians. Positive turns left.
 */
const steeringFor = (car: VehicleParams, curvature: number): number => Math.atan(car.wheelbaseM * curvature) * car.steeringRatio

/**
 * Builds every sample with all its channels.
 *
 * @param ctx - The sweep context (car and limits).
 * @param grid - The solver grid.
 * @param speed - Speed at each grid sample, m/s.
 * @returns The samples, start to finish.
 */
export function buildSamples(ctx: SweepContext, grid: SolverGrid, speed: Float64Array): SolverSample[] {
  const samples: SolverSample[] = []
  let t = 0
  for (let i = 0; i < speed.length; i++) {
    // Step 1: time grows by Δs over the average speed of the step just driven.
    if (i > 0) t += (2 * grid.stepM) / (speed[i - 1]! + speed[i]!)
    // Step 2: accelerations and pedals at this sample.
    const v = speed[i]!
    const k = grid.curvature[i]!
    const accel = longAccelAt(speed, i, grid.stepM)
    const { throttle, brake } = pedalsFor(ctx, i, v, accel)
    // Step 3: assemble the sample, with G channels in multiples of gravity.
    samples.push({
      s: grid.s[i]!,
      t,
      x: grid.x[i]!,
      y: grid.y[i]!,
      speed: v,
      latG: (v * v * k) / GRAVITY,
      longG: accel / GRAVITY,
      throttle,
      brake,
      steeringRad: steeringFor(ctx.car, k),
    })
  }
  return samples
}
