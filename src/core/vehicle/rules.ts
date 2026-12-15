/**
 * Allowed unit and range for every number in the presets file (CAR-4).
 *
 * To allow a wider range, change it here; the presets file itself holds no rules.
 *
 * @module core/vehicle/rules
 */
import type { VehicleParams } from './contract'

/** The numeric fields of {@link VehicleParams} that the presets file holds; the driveline sets the rest (CAR-3). */
export type NumericField = Exclude<keyof VehicleParams, 'label' | 'status' | 'driveShare' | 'powerCurve'>

/** How one presets-file field is checked and converted. */
export interface FieldRule {
  /** Field name as written in the presets file. */
  readonly fileKey: string
  /** Unit string the file must use, exactly. */
  readonly unit: string
  /** Smallest allowed value, in the file's unit. */
  readonly min: number
  /** Largest allowed value, in the file's unit. */
  readonly max: number
  /** Multiplier from the file's unit to SI. */
  readonly toSi: number
}

/** Rules for every numeric field, keyed by its SI field name. */
export const FIELD_RULES: Readonly<Record<NumericField, FieldRule>> = {
  massKg: { fileKey: 'mass', unit: 'kg', min: 50, max: 3000, toSi: 1 },
  powerW: { fileKey: 'power', unit: 'kW', min: 1, max: 1500, toSi: 1000 },
  gripMu: { fileKey: 'grip', unit: 'mu', min: 0.3, max: 3, toSi: 1 },
  dragCdA: { fileKey: 'drag', unit: 'm2', min: 0.05, max: 3, toSi: 1 },
  downforceClA: { fileKey: 'downforce', unit: 'm2', min: 0, max: 8, toSi: 1 },
  lengthM: { fileKey: 'length', unit: 'm', min: 1, max: 6, toSi: 1 },
  widthM: { fileKey: 'width', unit: 'm', min: 0.8, max: 2.5, toSi: 1 },
  wheelbaseM: { fileKey: 'wheelbase', unit: 'm', min: 0.7, max: 4, toSi: 1 },
  steeringRatio: { fileKey: 'steeringRatio', unit: 'ratio', min: 0.5, max: 25, toSi: 1 },
  rollingResistance: { fileKey: 'rolling', unit: 'ratio', min: 0, max: 0.1, toSi: 1 },
  corneringDrag: { fileKey: 'corneringDrag', unit: 'ratio', min: 0, max: 0.3, toSi: 1 },
  brakeGrip: { fileKey: 'brakeGrip', unit: 'ratio', min: 0.5, max: 2, toSi: 1 },
}
