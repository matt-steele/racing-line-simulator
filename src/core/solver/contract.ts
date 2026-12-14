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
 *   accelerating at the finish. Used for point-to-point tracks.
 * - `closedLap`: for a circuit (TRK-12). The car crosses the start line at the speed it
 *   finishes the lap with, so the speed at the finish equals the speed at the start.
 */
export type BoundaryMode = 'flyingStartFreeFinish' | 'closedLap'

/** Every boundary mode the solver supports. */
export const BOUNDARY_MODES: readonly BoundaryMode[] = ['flyingStartFreeFinish', 'closedLap']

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
}

/** Which pedal a ribbon sets (INP-1, INP-2). */
export type RibbonKind = 'brake' | 'throttle'

/**
 * One brake or throttle ribbon: two points on the line, each with a pedal value from 0 to 100,
 * and the pedal varying linearly between them (INP-1, INP-2).
 */
export interface InputRibbon {
  /** Stable id, for example "b0" for the first brake ribbon or "t0" for the first throttle ribbon. */
  readonly id: string
  /** Which pedal it sets. */
  readonly kind: RibbonKind
  /** Where it starts, metres along the line. */
  readonly startS: Meters
  /** Where it ends, metres along the line; never before the start. */
  readonly endS: Meters
  /** Pedal value at the start, 0 to 100. */
  readonly startPct: number
  /** Pedal value at the end, 0 to 100. */
  readonly endPct: number
}

/** The driver's inputs for a run: brake and throttle ribbons, each kind in driving order (INP-1, INP-2). */
export interface InputPlan {
  /** Brake ribbons in driving order; none overlaps the next. */
  readonly brakes: readonly InputRibbon[]
  /** Throttle ribbons in driving order; none overlaps the next. A throttle ribbon may overlap a brake ribbon. */
  readonly throttles: readonly InputRibbon[]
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
}

/** The ghost run: where the driver's inputs actually take the car (INP-4). */
export interface GhostRun extends SolverResult {
  /** How far the car is from the planned line at each sample, metres; positive is left. */
  readonly deviationM: Float64Array
  /** Largest distance from the planned line over the run, metres. */
  readonly maxDeviationM: Meters
  /** Whether the car is off the track at each sample (1) or on it (0). */
  readonly offTrack: Uint8Array
}

/** A solver implementation: line and car in, speed trace out. */
export type SpeedSolver = PhysicsComponent<SolverInput, SolverResult>
