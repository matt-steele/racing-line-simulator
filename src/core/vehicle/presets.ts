/**
 * The app's vehicle baselines, loaded from `presets/vehicles.json` (CAR-4).
 *
 * @module core/vehicle/presets
 */
import rawPresets from '@presets/vehicles.json'
import type { VehicleParams, VehiclePresets, VehicleType } from './contract'
import { parseVehiclePresets } from './parse'

/**
 * Parses the bundled presets file, failing loudly if it is invalid.
 *
 * CI runs the same check, so an invalid file never reaches the live site.
 *
 * @returns The validated presets.
 * @throws {Error} When the file breaks a range or unit rule.
 */
function loadBundledPresets(): VehiclePresets {
  // Validate once at module load.
  const result = parseVehiclePresets(rawPresets)
  if (!result.ok) throw new Error(`presets/vehicles.json is invalid:\n${result.errors.join('\n')}`)
  return result.presets
}

/** Validated baselines for every car type. */
export const vehiclePresets: VehiclePresets = loadBundledPresets()

/**
 * Looks up one car type's baseline.
 *
 * @param type - The car type.
 * @returns Its baseline parameters in SI units.
 */
export function getVehiclePreset(type: VehicleType): VehicleParams {
  // Every type is guaranteed present once the file has validated.
  return vehiclePresets[type]
}
