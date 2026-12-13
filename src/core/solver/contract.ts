/**
 * The solver category's contract: speed along a line (SIM-1, SIM-2).
 *
 * @module core/solver/contract
 */
import type { PhysicsComponent } from '@core/contract'
import type { TrackGeometry } from '@core/geometry'
import type { RacingLine } from '@core/line'
import type { Meters, MetersPerSecond, Radians, Seconds } from '@core/units'
import type { VehicleParams } from '@core/vehicle'

/**
 * How a run starts and finishes (SIM-8).
 *
 * - `flyingStartFreeFinish`: the car arrives at the start at its straight-line top
 *   speed, or slower if it must already brake for the first bend, and may keep
 *   accelerating at the finish. The only mode in v1; a closed-lap mode can be
 *   added in v2 without changing callers.
 */
export type BoundaryMode = 'flyingStartFreeFinish'

/** Every boundary mode the solver supports. */
export const BOUNDARY_MODES: readonly BoundaryMode[] = ['flyingStartFreeFinish']

/** Input to a speed solver. */
export interface SolverInput {
  /** The line to drive. */
  readonly line: RacingLine
  /**
   * The sampled track the line sits on, for the conditions along it: slope, cross-slope,
   * dips and crests, and surface grip (SIM-6). Only its samples are read (NFR-14).
   */
  readonly track: TrackGeometry
  /** The car driving it, in SI units. */
  readonly vehicle: VehicleParams
  /** How the run starts and finishes (SIM-8). */
  readonly boundary: BoundaryMode
  /**
   * The driver's planned pedal inputs (INP-1 to INP-4). Absent gives the fastest
   * possible run for the line; present, the car follows the plan, and overcooks
   * where the plan asks too much.
   */
  readonly plan?: DriverPlan
}

/**
 * The planned pedal inputs for one corner, as distances along the line in metres
 * (INP-1 to INP-3). In driving order: brake ≤ trail start ≤ trail end ≤ throttle,
 * and brake ≤ turn-in ≤ throttle.
 */
export interface BrakeZone {
  /** Stable id, for example "c0" for the first corner. */
  readonly id: string
  /** Where the car starts braking (INP-1). */
  readonly brakeS: Meters
  /** Where the car turns in: without trail-brake markers, braking ends here (INP-3). */
  readonly turnInS: Meters
  /** Where brake pressure starts to taper while steering builds (INP-3); optional. */
  readonly trailStartS?: Meters
  /** Where the taper reaches no brake (INP-3); set together with {@link BrakeZone.trailStartS}. */
  readonly trailEndS?: Meters
  /** Where the car goes back to full throttle; never before the brake point (INP-2). */
  readonly throttleS: Meters
}

/** The driver's whole pedal plan: one brake zone per corner that needs one, in driving order. */
export interface DriverPlan {
  /** Brake zones in driving order. */
  readonly zones: readonly BrakeZone[]
}

/**
 * Where the car arrived too fast for the plan (INP-4). Like an experienced driver it
 * abandoned the plan, braked hard and over-slowed to stay on the track, and lost time.
 */
export interface OvercookEvent {
  /** Id of the brake zone it happened in, or null when it happened outside every zone. */
  readonly zoneId: string | null
  /** Distance along the line where the car first had more speed than it could shed in time, metres. */
  readonly startS: Meters
  /** Distance along the line of the slowest point it was trying to make, metres. */
  readonly cornerS: Meters
  /** How much faster than it could handle the car was at {@link OvercookEvent.startS}, m/s. */
  readonly excessSpeed: MetersPerSecond
  /** Time lost against the fastest run over the same stretch, seconds. */
  readonly timeLostS: Seconds
}

/** One solver sample (SIM-2). Every channel the timeline and telemetry need. */
export interface SolverSample {
  /** Distance along the line, in metres. */
  readonly s: Meters
  /** Elapsed time since the start of the line, in seconds. */
  readonly t: Seconds
  /** East position, in metres. */
  readonly x: Meters
  /** North position, in metres. */
  readonly y: Meters
  /** Speed, in metres per second. */
  readonly speed: MetersPerSecond
  /** Lateral acceleration in g. Positive pulls left (a left turn). */
  readonly latG: number
  /** Longitudinal acceleration in g. Positive is speeding up, negative is braking. */
  readonly longG: number
  /** Throttle from 0 (off) to 1 (full power). */
  readonly throttle: number
  /** Brake from 0 (off) to 1 (all the grip left after cornering). */
  readonly brake: number
  /** Steering wheel angle, in radians. Positive is turning left (SIM-5 estimate). */
  readonly steeringRad: Radians
}

/** Solver output. */
export interface SolverResult {
  /** Samples along the line, start to finish, at most 0.1 m apart (SIM-2). */
  readonly samples: readonly SolverSample[]
  /** Total time for the line, in seconds. */
  readonly totalTimeS: Seconds
  /** Line length driven, in metres. */
  readonly lengthM: Meters
  /** Overcooked corners when a plan was given (INP-4); empty or absent otherwise. */
  readonly events?: readonly OvercookEvent[]
}

/** A solver implementation: line and car in, speed trace out. */
export type SpeedSolver = PhysicsComponent<SolverInput, SolverResult>
