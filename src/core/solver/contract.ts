/**
 * The solver category's contract: speed along a line (SIM-1, SIM-2).
 *
 * @remarks Draft. The shapes here are a starting point and will be filled in at M2.
 * @module core/solver/contract
 */
import type { PhysicsComponent } from '@core/contract'
import type { RacingLine } from '@core/line'
import type { Meters, MetersPerSecond, Seconds } from '@core/units'

/** Input to a speed solver. */
export interface SolverInput {
  /** The line to drive. */
  readonly line: RacingLine
}

/** One solver sample (SIM-2). More channels arrive at M2. */
export interface SolverSample {
  /** Distance along the line, in metres. */
  readonly s: Meters
  /** Elapsed time, in seconds. */
  readonly t: Seconds
  /** Speed, in metres per second. */
  readonly speed: MetersPerSecond
}

/** Solver output. */
export interface SolverResult {
  /** Samples along the line, at most 0.1 m apart (SIM-2). */
  readonly samples: readonly SolverSample[]
  /** Total time for the line, in seconds. */
  readonly totalTimeS: Seconds
}

/** A solver implementation: line in, speed trace out. */
export type SpeedSolver = PhysicsComponent<SolverInput, SolverResult>
