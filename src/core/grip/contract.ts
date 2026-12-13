/**
 * The grip category's contract: how much the tyres can give (SIM-7, NFR-12).
 *
 * The solver never computes grip itself. It asks a grip model for the cornering,
 * driving and braking limits at a given speed, load and cornering demand, so a
 * richer model (weight transfer, tyre temperature and wear in v2) can replace the
 * v1 friction circle without touching the solver. Every model must pass
 * `describeGripContract`.
 *
 * @module core/grip/contract
 */
import type { MetersPerSecond } from '@core/units'
import type { VehicleParams } from '@core/vehicle'

/**
 * What the tyres are being asked at one moment. Accelerations are per kilogram, in m/s².
 *
 * Every grip method takes this one object and nothing else (SIM-7), so a later model
 * can add an optional field, such as tyre temperature or wear, without changing any
 * existing caller or model.
 */
export interface GripState {
  /** The car. */
  readonly car: VehicleParams
  /** Speed, m/s. */
  readonly speed: MetersPerSecond
  /**
   * Load from the road, excluding aero: gravity's component into the road plus any
   * extra from dips or banking, m/s² (9.81 on flat ground). The model adds downforce itself.
   */
  readonly loadAccel: number
  /** Surface grip relative to normal (1 = normal), from the track sample (SIM-6). */
  readonly gripFactor: number
  /** Sideways acceleration the tyres must supply for the corner, m/s² (sign ignored). */
  readonly lateralAccel: number
}

/** A grip model. Every method is pure: same state in, same number out. */
export interface GripModel {
  /** Stable, unique name, for example "grip/friction-circle". */
  readonly id: string
  /** One sentence on how it works. */
  readonly description: string
  /**
   * Largest sideways acceleration the tyres can supply with no driving or braking.
   *
   * @param state - The moment; `lateralAccel` is ignored.
   * @returns m/s², never negative.
   */
  lateralLimit(state: GripState): number
  /**
   * Largest forward acceleration the tyres can transmit while cornering at `lateralAccel`.
   *
   * @param state - The moment.
   * @returns m/s², never negative. The engine may give less.
   */
  driveLimit(state: GripState): number
  /**
   * Largest braking deceleration the tyres can give while cornering at `lateralAccel`.
   *
   * @param state - The moment.
   * @returns m/s², never negative.
   */
  brakeLimit(state: GripState): number
}
