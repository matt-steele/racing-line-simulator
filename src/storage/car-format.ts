/**
 * The versioned car save format (PREF-2, TRK-9): a named car's type, sliders and
 * driveline in a small envelope, like a scenario save.
 *
 * @module storage/car-format
 */
import { parseCarChoice, type CarChoice } from '@core/vehicle'

/** Name written into every car save, so a scenario is never mistaken for one. */
export const CAR_FORMAT = 'rls-car'

/** Current car format version. Raise it, and add an upgrade step, whenever the saved shape changes. */
export const CAR_FORMAT_VERSION = 1

/** A car save as written. */
export interface CarFile {
  /** Always {@link CAR_FORMAT}. */
  readonly format: typeof CAR_FORMAT
  /** Format version the save was written in. */
  readonly version: number
  /** The car. */
  readonly car: CarChoice
}

/**
 * Wraps a car in the current format, ready to store as JSON.
 *
 * @param car - The car.
 * @returns The car file.
 */
export function encodeCar(car: CarChoice): CarFile {
  // Only the car's own fields go in.
  return { format: CAR_FORMAT, version: CAR_FORMAT_VERSION, car: { type: car.type, tune: car.tune, ...(car.driveline ? { driveline: car.driveline } : {}) } }
}

/**
 * Reads a car file.
 *
 * @param raw - Parsed JSON from storage.
 * @returns The car, or null if it is not a car save, is from a newer app, or is damaged.
 */
export function decodeCar(raw: unknown): CarChoice | null {
  // The envelope must match; the car itself is checked and clamped like a scenario's car.
  const file = raw as Partial<CarFile> | null
  if (file?.format !== CAR_FORMAT || file.version !== CAR_FORMAT_VERSION) return null
  return parseCarChoice(file.car)
}
