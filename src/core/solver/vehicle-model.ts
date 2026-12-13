/**
 * The car's engine and air drag (SIM-1). Grip comes from the grip model (SIM-7).
 *
 * Every function here returns an acceleration in m/s² (force divided by mass),
 * so the sweeps can add and compare them directly.
 *
 * @module core/solver/vehicle-model
 */
import type { MetersPerSecond } from '@core/units'
import type { VehicleParams } from '@core/vehicle'
import { AIR_DENSITY, MIN_POWER_SPEED } from './constants'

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
 * @returns P / (m v) times the power curve's share at v, m/s².
 */
export function powerAccel(car: VehicleParams, v: MetersPerSecond): number {
  // Power is force times speed, so force = P / v. A floor on v keeps it finite at standstill.
  // The driveline's power curve gives the share of peak power on tap at this speed (CAR-3).
  const curve = car.powerCurve
  const share = curve && curve.fullAtMps > 0 ? curve.lowShare + (1 - curve.lowShare) * Math.min(1, v / curve.fullAtMps) : 1
  return (share * car.powerW) / (car.massKg * Math.max(v, MIN_POWER_SPEED))
}

/**
 * The part of the tyres' drive limit the driven wheels can use (CAR-3): all of it with every wheel
 * driven, less when only one axle pushes.
 *
 * @param car - The car.
 * @param tyreLimit - The tyres' drive limit from the grip model, m/s².
 * @returns m/s².
 */
export function tractionAccel(car: VehicleParams, tyreLimit: number): number {
  // A missing share means every wheel is driven.
  return (car.driveShare ?? 1) * tyreLimit
}

/**
 * Straight-line top speed on the level, where engine power exactly balances drag.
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
