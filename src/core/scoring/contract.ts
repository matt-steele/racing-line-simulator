/**
 * The scoring category's contract: summarises a run (SCORE-1) and compares it with the
 * optimal plan (SCORE-2, SCORE-3).
 *
 * @remarks The run summary is final from M2. The scorer shapes are a draft, filled in at M4.
 * @module core/scoring/contract
 */
import type { PhysicsComponent } from '@core/contract'
import type { SolverResult } from '@core/solver'
import type { Meters, MetersPerSecond, Seconds } from '@core/units'

/** What the outcome dashboard shows for one run (SCORE-1). */
export interface RunSummary {
  /** Total time, in seconds. */
  readonly totalTimeS: Seconds
  /** Distance driven, in metres. */
  readonly lengthM: Meters
  /** Distance over time, in metres per second. */
  readonly averageSpeed: MetersPerSecond
  /** Slowest speed anywhere on the run, in metres per second. */
  readonly minSpeed: MetersPerSecond
  /** Fastest speed anywhere on the run, in metres per second. */
  readonly maxSpeed: MetersPerSecond
}

/** Input to a scorer. */
export interface ScoreInput {
  /** The user's run. */
  readonly user: SolverResult
  /** The optimal run for the same scenario. */
  readonly optimal: SolverResult
}

/** Scorer output. */
export interface ScoreResult {
  /** 0 to 100, where 100 equals optimal (SCORE-2). */
  readonly score: number
  /** User time minus optimal time, in seconds. */
  readonly deltaS: Seconds
}

/** A scorer implementation: two runs in, a score out. */
export type Scorer = PhysicsComponent<ScoreInput, ScoreResult>
