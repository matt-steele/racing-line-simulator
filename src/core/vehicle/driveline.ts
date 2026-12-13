/**
 * Driveline options (CAR-3): the power source and which wheels are driven. Each choice changes how
 * power builds with speed, how much of the grip can push the car, and the car's mass.
 *
 * @module core/vehicle/driveline
 */
import type { VehicleParams, VehicleType } from './contract'

/** Power sources: ICE or EV for Coupe and Open-wheel; 4-stroke, 2-cycle or electric for Kart. */
export type PowerSource = 'ice' | 'ev' | 'fourStroke' | 'twoCycle' | 'electric'

/** Driven wheels, for Coupe and Open-wheel. A kart's solid rear axle always counts as rear drive. */
export type DriveLayout = 'fwd' | 'rwd' | 'awd'

/** The user's driveline choice. A missing field takes the car type's default. */
export interface Driveline {
  /** The power source. */
  readonly power?: PowerSource
  /** The driven wheels; ignored on a kart. */
  readonly drive?: DriveLayout
}

/** How one option changes the car. */
interface Effect {
  /** Multiplier on peak power. */
  readonly power?: number
  /** Multiplier on mass. */
  readonly mass?: number
  /** Share of peak power at low speed, 0 to 1. */
  readonly lowShare?: number
  /** Share of the baseline top speed at which full power is reached. */
  readonly fullAt?: number
  /** Share of the grip the driven wheels can use. */
  readonly driveShare?: number
}

/** Air density at sea level and 15 °C, kg/m³; matches the solver's, for the top speed full power is measured against. */
const AIR_DENSITY = 1.225

/** What each power source does: engines build power with revs, motors pull fully from standstill but weigh more. */
const POWER: Readonly<Record<PowerSource, Effect>> = {
  ice: { lowShare: 0.7, fullAt: 0.7 },
  ev: { mass: 1.15, lowShare: 1, fullAt: 0 },
  fourStroke: { lowShare: 0.8, fullAt: 0.6 },
  twoCycle: { power: 1.2, mass: 0.97, lowShare: 0.5, fullAt: 0.8 },
  electric: { mass: 1.1, lowShare: 1, fullAt: 0 },
}

/** What each layout does: more driven wheels put more grip to the road, at some mass. */
const DRIVE: Readonly<Record<DriveLayout, Effect>> = {
  fwd: { driveShare: 0.55, mass: 0.98 },
  rwd: { driveShare: 0.7 },
  awd: { driveShare: 1, mass: 1.04 },
}

/** The power sources each car type offers, default first. */
export const POWER_OPTIONS: Readonly<Record<VehicleType, readonly PowerSource[]>> = {
  kart: ['fourStroke', 'twoCycle', 'electric'],
  coupe: ['ice', 'ev'],
  openWheel: ['ice', 'ev'],
}

/** The drive layouts each car type offers, default first; none for a kart. */
export const DRIVE_OPTIONS: Readonly<Record<VehicleType, readonly DriveLayout[]>> = {
  kart: [],
  coupe: ['rwd', 'fwd', 'awd'],
  openWheel: ['rwd', 'fwd', 'awd'],
}

/** Display names for every option. */
export const DRIVELINE_LABELS: Readonly<Record<PowerSource | DriveLayout, string>> = {
  ice: 'ICE',
  ev: 'EV',
  fourStroke: '4-stroke',
  twoCycle: '2-cycle',
  electric: 'Electric',
  fwd: 'FWD',
  rwd: 'RWD',
  awd: 'AWD',
}

/**
 * The driveline a car type actually uses: the user's choice where the type offers it, else the default.
 *
 * @param type - The car type.
 * @param driveline - The user's choice.
 * @returns The power source and, except on a kart, the layout.
 */
export function drivelineOf(type: VehicleType, driveline: Driveline = {}): { power: PowerSource; drive: DriveLayout } {
  // A kart has no layout choice; its rear axle drives like RWD.
  const power = driveline.power && POWER_OPTIONS[type].includes(driveline.power) ? driveline.power : POWER_OPTIONS[type][0]!
  const drive = driveline.drive && DRIVE_OPTIONS[type].includes(driveline.drive) ? driveline.drive : 'rwd'
  return { power, drive }
}

/**
 * Applies a driveline to a car (CAR-3).
 *
 * @param car - The car with its sliders applied.
 * @param type - Its type.
 * @param driveline - The user's choice.
 * @returns The car with its power, mass, power curve and drive share set.
 */
export function withDriveline(car: VehicleParams, type: VehicleType, driveline?: Driveline): VehicleParams {
  // Step 1: the two effects; full power arrives at a share of this car's top speed.
  const { power, drive } = drivelineOf(type, driveline)
  const p = POWER[power]
  const d = DRIVE[drive]
  const topSpeed = Math.cbrt((2 * car.powerW) / (AIR_DENSITY * car.dragCdA))
  // Step 2: scale power and mass, and set how power builds and how much grip can push.
  return {
    ...car,
    powerW: car.powerW * (p.power ?? 1),
    massKg: car.massKg * (p.mass ?? 1) * (d.mass ?? 1),
    powerCurve: { lowShare: p.lowShare ?? 1, fullAtMps: (p.fullAt ?? 0) * topSpeed },
    driveShare: d.driveShare ?? 1,
  }
}

/**
 * Reads a saved driveline, keeping only known options.
 *
 * @param raw - Whatever a save holds under the car's `driveline`.
 * @returns The driveline, or nothing when no field is valid.
 */
export function parseDriveline(raw: unknown): Driveline | undefined {
  // Unknown values are dropped; the car type decides later whether a known one applies.
  const r = (raw && typeof raw === 'object' ? raw : {}) as { power?: unknown; drive?: unknown }
  const power = typeof r.power === 'string' && r.power in POWER ? { power: r.power as PowerSource } : {}
  const drive = typeof r.drive === 'string' && r.drive in DRIVE ? { drive: r.drive as DriveLayout } : {}
  const out = { ...power, ...drive }
  return Object.keys(out).length > 0 ? out : undefined
}
