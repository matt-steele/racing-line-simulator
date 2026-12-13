/**
 * Resamples a racing line onto the solver's finer, even grid (SIM-2).
 *
 * @module core/solver/resample
 */
import type { LinePoint, RacingLine } from '@core/line'
import type { Meters } from '@core/units'
import { MAX_SAMPLE_STEP_M } from './constants'

/** The line on the solver grid, one entry per sample, in flat arrays for speed. */
export interface SolverGrid {
  /** Spacing between samples, metres (at most {@link MAX_SAMPLE_STEP_M}). */
  readonly stepM: Meters
  /** Distance along the line, metres. */
  readonly s: Float64Array
  /** East position, metres. */
  readonly x: Float64Array
  /** North position, metres. */
  readonly y: Float64Array
  /** Signed curvature, 1/m. */
  readonly curvature: Float64Array
}

/**
 * Linear blend of two numbers.
 *
 * @param a - Value at f = 0.
 * @param b - Value at f = 1.
 * @param f - Blend fraction, 0 to 1.
 * @returns The blended value.
 */
const lerp = (a: number, b: number, f: number): number => a + (b - a) * f

/**
 * Builds the even solver grid by interpolating between line points.
 *
 * @param line - The racing line (at least one point).
 * @returns Samples spaced evenly, no more than 0.1 m apart, covering the whole line.
 */
export function resampleLine(line: RacingLine): SolverGrid {
  // Step 1: choose a whole number of equal steps no longer than the maximum.
  const points = line.points
  const count = Math.max(1, Math.ceil(line.lengthM / MAX_SAMPLE_STEP_M))
  const stepM = line.lengthM / count
  const grid = { stepM, s: new Float64Array(count + 1), x: new Float64Array(count + 1), y: new Float64Array(count + 1), curvature: new Float64Array(count + 1) }
  // Step 2: walk the line points once, interpolating each grid sample between its two neighbours.
  let j = 0
  for (let i = 0; i <= count; i++) {
    const s = i * stepM
    while (j < points.length - 2 && points[j + 1]!.s < s) j++
    const a: LinePoint = points[j]!
    const b: LinePoint = points[Math.min(j + 1, points.length - 1)]!
    const span = b.s - a.s
    const f = span > 0 ? Math.min(1, Math.max(0, (s - a.s) / span)) : 0
    grid.s[i] = s
    grid.x[i] = lerp(a.x, b.x, f)
    grid.y[i] = lerp(a.y, b.y, f)
    grid.curvature[i] = lerp(a.curvature, b.curvature, f)
  }
  return grid
}
