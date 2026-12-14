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
import { AIR_DENSITY, GRAVITY, MIN_POWER_SPEED } from './constants'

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
 * Everything that slows the car apart from the brakes and gravity: air drag, the tyres' rolling
 * resistance, and the scrub of cornering (Matt, Dec 14: a kart sheds speed in a corner the moment
 * the driver lifts).
 *
 * @param car - The car.
 * @param v - Speed, m/s.
 * @param lateralAccel - Sideways acceleration the tyres are giving, m/s².
 * @returns Deceleration, m/s² (always positive).
 */
export function resistAccel(car: VehicleParams, v: MetersPerSecond, lateralAccel: number): number {
  // Drag grows with speed squared; rolling resistance is a share of the weight; scrub a share of the cornering force.
  return dragAccel(car, v) + GRAVITY * (car.rollingResistance ?? 0) + (car.corneringDrag ?? 0) * Math.abs(lateralAccel)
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
 * Straight-line top speed on the level, where engine power exactly balances drag and rolling resistance.
 *
 * P = (½ ρ CdA v² + m g Crr) v. With no rolling resistance v = ∛(2P / (ρ CdA)); otherwise a few
 * Newton steps from there, which only ever lower it.
 *
 * @param car - The car.
 * @returns Top speed, m/s.
 */
export function topSpeed(car: VehicleParams): MetersPerSecond {
  // The cubic a v³ + b v = P has one positive root; Newton from the drag-only answer settles in a few steps.
  const a = 0.5 * AIR_DENSITY * car.dragCdA
  const b = car.massKg * GRAVITY * (car.rollingResistance ?? 0)
  if (b === 0) return Math.cbrt(car.powerW / a)
  if (a === 0) return car.powerW / b
  let v = Math.cbrt(car.powerW / a)
  for (let k = 0; k < 20; k++) v -= (a * v * v * v + b * v - car.powerW) / (3 * a * v * v + b)
  return v
}
