/**
 * Point-mass car model: the friction circle, power and drag (SIM-1).
 *
 * Every function here returns an acceleration in m/s² (force divided by mass),
 * so the sweeps can add and compare them directly.
 *
 * @module core/solver/vehicle-model
 */
import type { MetersPerSecond, PerMeter } from '@core/units'
import type { VehicleParams } from '@core/vehicle'
import { AIR_DENSITY, GRAVITY, MIN_POWER_SPEED } from './constants'

/**
 * Total grip budget at a speed: the radius of the friction circle.
 *
 * F_grip = μ (m g + ½ ρ C_L A v²), divided by m.
 *
 * @param car - The car.
 * @param v - Speed, m/s.
 * @returns Largest total acceleration the tyres can give, m/s².
 */
export function gripAccel(car: VehicleParams, v: MetersPerSecond): number {
  // Weight plus downforce, times the friction coefficient, per kilogram.
  const downforcePerKg = (0.5 * AIR_DENSITY * car.downforceClA * v * v) / car.massKg
  return car.gripMu * (GRAVITY + downforcePerKg)
}

/**
 * Deceleration from air drag at a speed.
 *
 * @param car - The car.
 * @param v - Speed, m/s.
 * @returns Drag deceleration, m/s² (always positive).
 */
export function dragAccel(car: VehicleParams, v: MetersPerSecond): number {
  // ½ ρ CdA v², per kilogram.
  return (0.5 * AIR_DENSITY * car.dragCdA * v * v) / car.massKg
}

/**
 * Largest forward push the engine can give at a speed, ignoring grip.
 *
 * @param car - The car.
 * @param v - Speed, m/s.
 * @returns P / (m v), m/s².
 */
export function powerAccel(car: VehicleParams, v: MetersPerSecond): number {
  // Power is force times speed, so force = P / v. A floor on v keeps it finite at standstill.
  return car.powerW / (car.massKg * Math.max(v, MIN_POWER_SPEED))
}

/**
 * Grip left for speeding up or braking once cornering has taken its share.
 *
 * The friction circle: (a_x / a_max)² + (a_y / a_max)² ≤ 1.
 *
 * @param car - The car.
 * @param v - Speed, m/s.
 * @param curvature - Line curvature, 1/m (sign ignored).
 * @returns Longitudinal acceleration still available, m/s² (0 when cornering uses it all).
 */
export function remainingGrip(car: VehicleParams, v: MetersPerSecond, curvature: PerMeter): number {
  // Lateral acceleration needed is v² × |κ|; whatever is left of the circle can go to the pedals.
  const total = gripAccel(car, v)
  const lateral = v * v * Math.abs(curvature)
  return Math.sqrt(Math.max(0, total * total - lateral * lateral))
}

/**
 * Straight-line top speed, where engine power exactly balances drag.
 *
 * P = ½ ρ CdA v³, so v = ∛(2P / (ρ CdA)).
 *
 * @param car - The car.
 * @returns Top speed, m/s.
 */
export function topSpeed(car: VehicleParams): MetersPerSecond {
  // Solve the power balance directly; no rolling resistance in this model.
  return Math.cbrt((2 * car.powerW) / (AIR_DENSITY * car.dragCdA))
}

/**
 * Fastest steady speed on a curve, using all the grip for cornering.
 *
 * v² |κ| = μ (g + c v²) with c = ½ ρ C_L A / m, so v² = μ g / (|κ| − μ c).
 * With no downforce this is the familiar v = √(μ g R).
 *
 * @param car - The car.
 * @param curvature - Line curvature, 1/m (sign ignored).
 * @param cap - Speed to return when grip is not the limit, m/s (usually the top speed).
 * @returns The cornering limit, m/s, never above `cap`.
 */
export function corneringLimit(car: VehicleParams, curvature: PerMeter, cap: MetersPerSecond): MetersPerSecond {
  // Downforce adds grip that grows with v²; once it outgrows the curvature, grip never runs out.
  const k = Math.abs(curvature)
  const aeroGrip = (car.gripMu * 0.5 * AIR_DENSITY * car.downforceClA) / car.massKg
  if (k <= aeroGrip) return cap
  return Math.min(cap, Math.sqrt((car.gripMu * GRAVITY) / (k - aeroGrip)))
}
