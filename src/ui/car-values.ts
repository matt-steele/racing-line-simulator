/**
 * A car's settings as the user reads them: power, mass, grip and downforce with
 * their units. Shared by the Vehicle editor and the car line under the outcomes strip.
 *
 * @module ui/car-values
 */
import type { TuneKey, VehicleParams } from '@core/vehicle'
import type { UnitSystem } from '@state'

/** Horsepower per kilowatt. */
const HP_PER_KW = 1.341

/** Pounds per kilogram. */
const LB_PER_KG = 2.2046

/**
 * What a setting works out to on this car.
 *
 * @param key - The setting.
 * @param car - The car as built.
 * @param units - Display units.
 * @returns The real value with its unit, for example "15 kW" or "μ 1.50".
 */
export function carValue(key: TuneKey, car: VehicleParams, units: UnitSystem): string {
  // Power and mass follow the units switch; grip and downforce have no imperial form.
  const imperial = units === 'imperial'
  switch (key) {
    case 'aero':
      return `${car.downforceClA.toFixed(1)} m² ClA`
    case 'power':
      return imperial ? `${Math.round((car.powerW / 1000) * HP_PER_KW)} hp` : `${Math.round(car.powerW / 1000)} kW`
    case 'grip':
      return `μ ${car.gripMu.toFixed(2)}`
    case 'mass':
      return imperial ? `${Math.round(car.massKg * LB_PER_KG)} lb` : `${Math.round(car.massKg)} kg`
  }
}
