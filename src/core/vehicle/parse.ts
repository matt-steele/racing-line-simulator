/**
 * Checks and converts the raw presets file into typed SI baselines (CAR-4).
 *
 * @module core/vehicle/parse
 */
import { VEHICLE_TYPES, type PresetStatus, type VehicleParams, type VehiclePresets } from './contract'
import { FIELD_RULES, type FieldRule, type NumericField } from './rules'

/** Successful parse. */
export interface ParseSuccess {
  /** Always true. */
  readonly ok: true
  /** The validated presets in SI units. */
  readonly presets: VehiclePresets
}

/** Failed parse. */
export interface ParseFailure {
  /** Always false. */
  readonly ok: false
  /** Every problem found, one readable line each. */
  readonly errors: readonly string[]
}

/** Result of parsing: the presets, or every problem found. */
export type ParseResult = ParseSuccess | ParseFailure

/** A plain JSON object. */
type JsonObject = Record<string, unknown>

/**
 * Tells whether a value is a plain object (not null, not an array).
 *
 * @param value - Anything.
 * @returns True for plain objects.
 */
function isObject(value: unknown): value is JsonObject {
  // Arrays and null are typeof "object" too, so rule them out.
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Checks one numeric field and converts it to SI.
 *
 * @param entry - The field's raw `{ value, unit }` object.
 * @param rule - The field's unit and range rule.
 * @param where - Path used in error messages, for example "kart.mass".
 * @param errors - Problems are appended here.
 * @returns The SI value, or NaN when the field is invalid.
 */
function parseField(entry: unknown, rule: FieldRule, where: string, errors: string[]): number {
  // The field must be an object holding a value and a unit.
  if (!isObject(entry)) {
    errors.push(`${where}: missing; expected { "value": number, "unit": "${rule.unit}" }`)
    return Number.NaN
  }
  // The unit must match exactly, so a typo cannot silently change the meaning.
  if (entry.unit !== rule.unit) {
    errors.push(`${where}: unit is ${JSON.stringify(entry.unit)}, expected "${rule.unit}"`)
  }
  // The value must be a finite number inside the allowed range.
  const value = entry.value
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    errors.push(`${where}: value must be a number`)
    return Number.NaN
  }
  if (value < rule.min || value > rule.max) {
    errors.push(`${where}: ${value} ${rule.unit} is outside ${rule.min} to ${rule.max} ${rule.unit}`)
  }
  // Convert to SI for the physics core.
  return value * rule.toSi
}

/**
 * Checks and converts one vehicle entry.
 *
 * @param raw - The vehicle's raw object from the file.
 * @param name - The vehicle key, for error messages.
 * @param errors - Problems are appended here.
 * @returns The vehicle in SI units (possibly with NaN fields if invalid).
 */
function parseVehicle(raw: JsonObject, name: string, errors: string[]): VehicleParams {
  // Label and status are plain strings.
  const label = typeof raw.label === 'string' && raw.label.trim() !== '' ? raw.label : name
  if (label === name && raw.label !== name) errors.push(`${name}.label: must be a non-empty string`)
  const status: PresetStatus = raw.status === 'researched' ? 'researched' : 'placeholder'
  if (raw.status !== 'researched' && raw.status !== 'placeholder') {
    errors.push(`${name}.status: must be "placeholder" or "researched"`)
  }
  // Every numeric field is checked against its rule.
  const numbers = {} as Record<NumericField, number>
  for (const [field, rule] of Object.entries(FIELD_RULES) as [NumericField, FieldRule][]) {
    numbers[field] = parseField(raw[rule.fileKey], rule, `${name}.${rule.fileKey}`, errors)
  }
  // Cross-field sanity: the axles must fit inside the car.
  if (numbers.wheelbaseM >= numbers.lengthM) {
    errors.push(`${name}.wheelbase: must be shorter than the car's length`)
  }
  return { label, status, ...numbers }
}

/**
 * Checks the whole presets file and converts it to SI.
 *
 * @param raw - The parsed JSON file contents.
 * @returns The presets, or the full list of problems.
 */
export function parseVehiclePresets(raw: unknown): ParseResult {
  // Step 1: the file must have a "vehicles" object.
  const errors: string[] = []
  const vehicles = isObject(raw) ? raw.vehicles : undefined
  if (!isObject(vehicles)) return { ok: false, errors: ['file: missing "vehicles" object'] }
  // Step 2: every car type must be present and valid.
  const presets = {} as Record<(typeof VEHICLE_TYPES)[number], VehicleParams>
  for (const type of VEHICLE_TYPES) {
    const entry = vehicles[type]
    if (!isObject(entry)) {
      errors.push(`${type}: missing`)
      continue
    }
    presets[type] = parseVehicle(entry, type, errors)
  }
  // Step 3: return everything found, so one CI run lists every mistake.
  return errors.length === 0 ? { ok: true, presets } : { ok: false, errors }
}
