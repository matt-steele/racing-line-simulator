/**
 * Public entry point for vehicles. Import from `@core/vehicle` only (NFR-12).
 *
 * @module core/vehicle
 */
export type * from './contract'
export { VEHICLE_TYPES } from './contract'
export { FIELD_RULES } from './rules'
export { parseVehiclePresets, type ParseResult } from './parse'
export { getVehiclePreset, vehiclePresets } from './presets'
export { baselineTune, buildVehicle, DEFAULT_CAR, highDownforce, parseCarChoice, TUNE_KEYS, TUNE_RANGE, tuneValue, type CarChoice, type CarTune, type TuneKey } from './tune'
export { DRIVE_OPTIONS, DRIVELINE_LABELS, drivelineOf, engineBaseline, POWER_OPTIONS, withDriveline, type DriveLayout, type Driveline, type PowerSource } from './driveline'
