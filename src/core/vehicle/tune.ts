/**
 * The car the user drives: a type's baseline (CAR-1) with the user's aero, power, grip and mass
 * settings applied (CAR-2).
 *
 * @module core/vehicle/tune
 */
import type { VehicleParams, VehicleType } from './contract'
import { VEHICLE_TYPES } from './contract'
import { engineBaseline, parseDriveline, withDriveline, type Driveline } from './driveline'
import { getVehiclePreset } from './presets'

/** The sliders the user can move (CAR-2). */
export type TuneKey = 'aero' | 'power' | 'grip' | 'mass'

/** Every slider, in the order the Car panel lists them. */
export const TUNE_KEYS: readonly TuneKey[] = ['aero', 'power', 'grip', 'mass']

/**
 * The user's slider settings, in percent. A missing slider sits at the car's baseline.
 * Aero is 0 (no downforce) to 100 (high downforce); the others are percent of the baseline.
 */
export type CarTune = Readonly<Partial<Record<TuneKey, number>>>

/** The car type and its slider settings, as the scenario stores them. */
export interface CarChoice {
  /** Which car (CAR-1). */
  readonly type: VehicleType
  /** The slider settings (CAR-2). */
  readonly tune: CarTune
  /** The power source and driven wheels (CAR-3); missing means the type's default. */
  readonly driveline?: Driveline
}

/** The car a new scenario starts with: a kart at its baseline. */
export const DEFAULT_CAR: CarChoice = { type: 'kart', tune: {} }

/** Range and step of each slider, in percent. */
export const TUNE_RANGE: Readonly<Record<TuneKey, { readonly min: number; readonly max: number; readonly step: number }>> = {
  aero: { min: 0, max: 100, step: 5 },
  power: { min: 50, max: 150, step: 5 },
  grip: { min: 50, max: 150, step: 5 },
  mass: { min: 50, max: 150, step: 5 },
}

/** Downforce (ClA, m²) at full aero for a car that makes little or none of its own. */
const MIN_HIGH_DOWNFORCE = 1.5

/** Extra drag (CdA, m²) for each m² of downforce added beyond the baseline; wings cost drag. */
const DRAG_PER_DOWNFORCE = 0.2

/**
 * Tyre load sensitivity: grip per kilogram falls a little as the car gets heavier on the same tyres,
 * grip ∝ (mass / baseline mass)^−this. Without it, extra mass only cuts drag per kilogram and a heavier
 * car could come out faster.
 */
const LOAD_SENSITIVITY = 0.1

/** Least drag, as a share of the baseline, when downforce is taken away. */
const MIN_DRAG_SHARE = 0.4

/**
 * Downforce at full aero for a car type: twice its baseline, or at least {@link MIN_HIGH_DOWNFORCE}.
 *
 * @param base - The type's baseline.
 * @returns ClA in square metres.
 */
export const highDownforce = (base: VehicleParams): number => Math.max(2 * base.downforceClA, MIN_HIGH_DOWNFORCE)

/**
 * Where a slider sits when the user has not moved it.
 *
 * @param type - The car type.
 * @param key - The slider.
 * @returns The slider's baseline value, percent.
 */
export function baselineTune(type: VehicleType, key: TuneKey): number {
  // Aero's baseline is the type's own downforce on the no-to-high scale; the others start at 100%.
  if (key !== 'aero') return 100
  const base = getVehiclePreset(type)
  return (100 * base.downforceClA) / highDownforce(base)
}

/**
 * A slider's value, clamped to its range, or its baseline when unset.
 *
 * @param car - The car choice.
 * @param key - The slider.
 * @returns The value, percent.
 */
export function tuneValue(car: CarChoice, key: TuneKey): number {
  // Out-of-range values (from a damaged save, say) are pulled back into range.
  const { min, max } = TUNE_RANGE[key]
  const value = car.tune[key] ?? baselineTune(car.type, key)
  return Math.min(max, Math.max(min, Number.isFinite(value) ? value : baselineTune(car.type, key)))
}

/**
 * Builds the car to simulate: the type's baseline with every slider and the driveline applied (CAR-1 to CAR-3).
 *
 * @param car - The car choice.
 * @returns Parameters in SI units for the solver and the ghost.
 */
export function buildVehicle(car: CarChoice): VehicleParams {
  // Step 1: power, grip and mass scale the baseline, with the engine's own power and grip on a kart; heavier tyres grip a little less per kilogram.
  const base = engineBaseline(getVehiclePreset(car.type), car.type, car.driveline)
  const scale = (key: TuneKey) => tuneValue(car, key) / 100
  // Step 2: aero sets downforce on the no-to-high scale; drag rises and falls with it. Unset, it is the baseline exactly.
  const downforceClA = car.tune.aero === undefined ? base.downforceClA : scale('aero') * highDownforce(base)
  const dragCdA = Math.max(MIN_DRAG_SHARE * base.dragCdA, base.dragCdA + DRAG_PER_DOWNFORCE * (downforceClA - base.downforceClA))
  const tuned = { ...base, powerW: base.powerW * scale('power'), gripMu: base.gripMu * scale('grip') * scale('mass') ** -LOAD_SENSITIVITY, massKg: base.massKg * scale('mass'), downforceClA, dragCdA }
  // Step 3: the driveline sets how power builds, how much grip can push, and adjusts mass.
  return withDriveline(tuned, car.type, car.driveline)
}

/**
 * Reads a saved car choice, dropping anything unknown or out of range.
 *
 * @param raw - Whatever a save holds under `car`.
 * @returns The car, or null when it is not a car choice.
 */
export function parseCarChoice(raw: unknown): CarChoice | null {
  // Step 1: the type must be one the app offers.
  const r = raw as { type?: unknown; tune?: unknown } | null
  if (!r || !VEHICLE_TYPES.includes(r.type as VehicleType)) return null
  // Step 2: keep only finite slider values, clamped to range.
  const tune: Partial<Record<TuneKey, number>> = {}
  const saved = (r.tune && typeof r.tune === 'object' ? r.tune : {}) as Record<string, unknown>
  for (const key of TUNE_KEYS) {
    const v = saved[key]
    if (typeof v === 'number' && Number.isFinite(v)) tune[key] = Math.min(TUNE_RANGE[key].max, Math.max(TUNE_RANGE[key].min, v))
  }
  const driveline = parseDriveline((r as { driveline?: unknown }).driveline)
  return { type: r.type as VehicleType, tune, ...(driveline ? { driveline } : {}) }
}
