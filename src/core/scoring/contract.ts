/**
 * The scoring category's contract: compares a run with the optimal plan (SCORE-2, SCORE-3).
 *
 * @remarks Draft. The shapes here are a starting point and will be filled in at M4.
 * @module core/scoring/contract
 */
import type { PhysicsComponent } from '@core/contract'
import type { SolverResult } from '@core/solver'
import type { Seconds } from '@core/units'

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
