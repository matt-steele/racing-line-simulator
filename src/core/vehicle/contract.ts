/**
 * Vehicle types and baseline parameters (CAR-1, CAR-4), in SI units.
 *
 * @module core/vehicle/contract
 */
import type { Kilograms, Meters, Watts } from '@core/units'

/** The car types the app offers (CAR-1). */
export type VehicleType = 'kart' | 'coupe' | 'openWheel'

/** Every car type, in the order the UI lists them. */
export const VEHICLE_TYPES: readonly VehicleType[] = ['kart', 'coupe', 'openWheel']

/** Whether a preset's numbers are first guesses or researched values. */
export type PresetStatus = 'placeholder' | 'researched'

/** Baseline parameters for one car type, converted to SI. */
export interface VehicleParams {
  /** Display name, for example "Open-wheel". */
  readonly label: string
  /** Whether the numbers are placeholders or researched. */
  readonly status: PresetStatus
  /** Mass of car plus driver, in kilograms. */
  readonly massKg: Kilograms
  /** Peak power, in watts. */
  readonly powerW: Watts
  /** Tyre friction coefficient, dimensionless. */
  readonly gripMu: number
  /** Drag coefficient times frontal area, in square metres. */
  readonly dragCdA: number
  /** Lift (downforce) coefficient times area, in square metres. */
  readonly downforceClA: number
  /** Overall length, in metres. */
  readonly lengthM: Meters
  /** Overall width, in metres. */
  readonly widthM: Meters
  /** Front axle to rear axle, in metres. */
  readonly wheelbaseM: Meters
  /** Steering wheel angle per road wheel angle, dimensionless. */
  readonly steeringRatio: number
  /** Rolling resistance coefficient: the tyres' drag as a share of the car's weight. Missing means none. */
  readonly rollingResistance?: number
  /**
   * Cornering drag: the speed a turning car scrubs, as a share of its sideways acceleration. A tyre
   * turning at a slip angle drags; a kart's solid rear axle also scrubs its inside wheel. Missing means none.
   */
  readonly corneringDrag?: number
  /**
   * Braking grip as a share of the tyres' grip: above 1 when the brakes stop the car harder in a
   * straight line than the tyres can turn it (a kart's sticky rears under load; Matt, Dec 14). The
   * tyres' limit is then an ellipse, longer along the car. Missing means 1.
   */
  readonly brakeGrip?: number
  /** Share of the tyres' grip the driven wheels can use to push the car, 0 to 1 (CAR-3). Missing means all of it. */
  readonly driveShare?: number
  /** How power builds with speed (CAR-3). Missing means full power at any speed. */
  readonly powerCurve?: PowerCurve
}

/** Power delivery: a share of peak power at standstill, rising in a straight line to full power at a speed (CAR-3). */
export interface PowerCurve {
  /** Share of peak power available at low speed, 0 to 1. */
  readonly lowShare: number
  /** Speed at which full power is reached, m/s. */
  readonly fullAtMps: number
}

/** Baselines for every car type. */
export type VehiclePresets = Readonly<Record<VehicleType, VehicleParams>>
