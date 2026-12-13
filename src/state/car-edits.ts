/**
 * The user's car changes (CAR-1, CAR-2). Pure helpers that the scenario store calls.
 *
 * @module state/car-edits
 */
import type { CarChoice, VehicleType } from '@core/vehicle'

/**
 * The car switched to another type. Aero's scale and the driveline options depend on the car, so
 * they start again at the new car's defaults; power, grip and mass keep their settings.
 *
 * @param car - The current car.
 * @param type - The new type.
 * @returns The new car choice.
 */
export function withCarType(car: CarChoice, type: VehicleType): CarChoice {
  // Drop aero only; the percentages of the others mean the same on any car.
  const { aero: _aero, ...tune } = car.tune
  return { type, tune }
}
