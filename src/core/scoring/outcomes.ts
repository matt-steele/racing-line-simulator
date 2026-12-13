/**
 * The run summary behind the outcome dashboard (SCORE-1).
 *
 * @module core/scoring/outcomes
 */
import type { SolverResult } from '@core/solver'
import type { RunSummary } from './contract'

/**
 * Summarises a solved run: total time and average, slowest and fastest speed.
 *
 * The average is distance over time, so it is the speed a driver would quote
 * for the run, not a plain mean of the samples (which would over-weight slow parts).
 *
 * @param result - The solver output.
 * @returns Totals and speeds, in seconds and metres per second.
 */
export function summarizeRun(result: SolverResult): RunSummary {
  // Step 1: slowest and fastest speed over every sample.
  let minSpeed = Infinity
  let maxSpeed = 0
  for (const p of result.samples) {
    if (p.speed < minSpeed) minSpeed = p.speed
    if (p.speed > maxSpeed) maxSpeed = p.speed
  }
  // Step 2: distance over time for the average; an empty run reads as all zeros.
  if (result.samples.length === 0) return { totalTimeS: 0, lengthM: 0, averageSpeed: 0, minSpeed: 0, maxSpeed: 0 }
  const averageSpeed = result.totalTimeS > 0 ? result.lengthM / result.totalTimeS : 0
  return { totalTimeS: result.totalTimeS, lengthM: result.lengthM, averageSpeed, minSpeed, maxSpeed }
}
