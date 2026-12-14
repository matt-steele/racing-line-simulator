/**
 * Resamples a racing line, and the track conditions under it, onto the solver's
 * finer, even grid (SIM-2, SIM-6).
 *
 * @module core/solver/resample
 */
import { crossSlopeUnder, isFlatCrossSlope, type TrackGeometry, trackAt } from '@core/geometry'
import type { LinePoint, RacingLine } from '@core/line'
import type { Meters } from '@core/units'
import { MAX_SAMPLE_STEP_M } from './constants'
import { drivableCurvature } from './drivable-curvature'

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
  /** Uphill angle along the track, radians (SIM-6). */
  readonly slope: Float64Array
  /** Cross-slope at the line's own offset, radians; positive helps left turns (SIM-6). */
  readonly crossSlope: Float64Array
  /** Vertical curvature, 1/m; positive is a dip (SIM-6). */
  readonly verticalCurvature: Float64Array
  /** Surface grip relative to normal (SIM-6). */
  readonly gripFactor: Float64Array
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
 * Whether every track sample has v1's neutral conditions, so the lookup can be skipped.
 *
 * @param track - The sampled track.
 * @returns True when level, flat across and normal grip everywhere.
 */
const isNeutral = (track: TrackGeometry): boolean =>
  track.samples.every((p) => p.slopeRad === 0 && isFlatCrossSlope(p.crossSlope) && p.verticalCurvature === 0 && p.gripFactor === 1)

/**
 * Makes an empty grid of a given size.
 *
 * @param count - Number of steps (the grid has count + 1 samples).
 * @param stepM - Spacing, metres.
 * @returns The grid, conditions preset to neutral.
 */
function emptyGrid(count: number, stepM: Meters): SolverGrid {
  // One array per channel; grip factor starts at 1, the rest at 0.
  const n = count + 1
  const make = () => new Float64Array(n)
  return { stepM, s: make(), x: make(), y: make(), curvature: make(), slope: make(), crossSlope: make(), verticalCurvature: make(), gripFactor: new Float64Array(n).fill(1) }
}

/**
 * Builds the even solver grid by interpolating between line points, and reads the
 * track conditions at each grid sample's matching centreline distance.
 *
 * @param line - The racing line (at least one point).
 * @param track - The sampled track under it.
 * @returns Samples spaced evenly, no more than 0.1 m apart, covering the whole line.
 */
export function resampleLine(line: RacingLine, track: TrackGeometry): SolverGrid {
  // Step 1: choose a whole number of equal steps no longer than the maximum.
  const points = line.points
  const count = Math.max(1, Math.ceil(line.lengthM / MAX_SAMPLE_STEP_M))
  const grid = emptyGrid(count, line.lengthM / count)
  const neutral = isNeutral(track)
  // Step 2: walk the line points once, interpolating each grid sample between its two neighbours.
  let j = 0
  for (let i = 0; i <= count; i++) {
    const s = i * grid.stepM
    while (j < points.length - 2 && points[j + 1]!.s < s) j++
    const a: LinePoint = points[j]!
    const b: LinePoint = points[Math.min(j + 1, points.length - 1)]!
    const span = b.s - a.s
    const f = span > 0 ? Math.min(1, Math.max(0, (s - a.s) / span)) : 0
    grid.s[i] = s
    grid.x[i] = lerp(a.x, b.x, f)
    grid.y[i] = lerp(a.y, b.y, f)
    grid.curvature[i] = lerp(a.curvature, b.curvature, f)
    // Step 3: the track conditions under this point (left neutral when the whole track is neutral).
    if (neutral) continue
    const trackS = lerp(a.trackS, b.trackS, f)
    const under = trackAt(track, trackS)
    grid.slope[i] = under.slopeRad
    // A crowned road slopes differently across its width, so read it where the line actually is.
    grid.crossSlope[i] = crossSlopeUnder(track, trackS, lerp(a.offsetM, b.offsetM, f))
    grid.verticalCurvature[i] = under.verticalCurvature
    grid.gripFactor[i] = under.gripFactor
  }
  // Step 4: kinks in the line are steered through, not braked for.
  grid.curvature.set(drivableCurvature(grid.curvature, grid.stepM, track.closed === true))
  return grid
}
