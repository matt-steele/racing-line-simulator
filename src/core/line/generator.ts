/**
 * The default line component: widest-arc placement points on every corner, and the path solver's least-bend line through them (LINE-1, LINE-2).
 *
 * @module core/line/generator
 */
import { offsetPoint, type TrackGeometry, trackAt } from '@core/geometry'
import type { Meters } from '@core/units'
import type { LineGenerator, LineHandle, LineInput, RacingLine } from './contract'
import { smoothChicanes } from './chicane-spans'
import { defaultControlPoints, type ControlPoint } from './control-points'
import { sampleLine, type LineRows } from './line-sampler'
import { sideAt, usableHalfWidth } from './offset-profile'
import { usableEnvelope } from './usable-envelope'
import { solvePath } from './path-solver'

/** Spacing of the B-spline control points along the centreline, in metres. */
const CONTROL_STEP_M = 1

/** Spacing of the output line points, in metres. */
const OUTPUT_STEP_M = 0.25

/** Half window of the usable-width envelope, in control steps (metres). */
const ENVELOPE_RADIUS = 4

/** Extra margin that absorbs the spline's small smoothing error, so the line never breaks the requested margin. */
const SMOOTHING_ALLOWANCE_M = 0.15

/**
 * Builds the default rows: the widest-arc offset line sampled every metre along the centreline. They place the default points and seed the path solver.
 *
 * @param geometry - The track.
 * @param points - Control points.
 * @param marginM - Edge margin including the smoothing allowance, metres.
 * @returns The rows and the usable half width at each.
 */
function buildRows(geometry: TrackGeometry, points: readonly ControlPoint[], marginM: Meters): { rows: LineRows; usable: Float64Array } {
  // Step 1: choose a spacing that divides the track evenly.
  const count = Math.max(2, Math.ceil(geometry.totalLengthM / CONTROL_STEP_M))
  const rows: LineRows = {
    x: new Float64Array(count + 1),
    y: new Float64Array(count + 1),
    trackS: new Float64Array(count + 1),
    offset: new Float64Array(count + 1),
  }
  // Step 2: usable half width at every step, smoothed so quick width changes don't pull the line around.
  const s = (j: number) => (geometry.totalLengthM * j) / count
  const raw = Float64Array.from({ length: count + 1 }, (_, j) => usableHalfWidth(geometry, s(j), marginM))
  const usable = usableEnvelope(raw, ENVELOPE_RADIUS)
  // Step 3: at each step, offset the centreline sideways by side × usable half width.
  for (let j = 0; j <= count; j++) {
    const offset = sideAt(points, s(j)) * usable[j]!
    const p = offsetPoint(trackAt(geometry, s(j)), offset)
    rows.x[j] = p.x
    rows.y[j] = p.y
    rows.trackS[j] = s(j)
    rows.offset[j] = offset
  }
  // Step 4: take the least-bend path through every chicane.
  smoothChicanes(geometry, rows, points, usable)
  return { rows, usable }
}

/**
 * Line offset at the row nearest a centreline distance.
 *
 * @param rows - Control rows.
 * @param s - Centreline distance, metres (may lie past either end).
 * @returns Offset in metres, positive to the left.
 */
function offsetAtRow(rows: LineRows, s: Meters): Meters {
  // Rows are evenly spaced, so the nearest index is a rounding away.
  const last = rows.trackS.length - 1
  const j = Math.max(0, Math.min(last, Math.round((s / rows.trackS[last]!) * last)))
  return rows.offset[j]!
}

/**
 * Turns control points into draggable handles with ids and offsets in metres.
 *
 * Each handle takes the line's own offset at its distance, so it sits on the line
 * even where a chicane's least-bend path has moved the line off the usable edge.
 *
 * @param rows - Control rows of the finished line.
 * @param points - Control points.
 * @returns One handle per control point.
 */
function toHandles(rows: LineRows, points: readonly ControlPoint[]): LineHandle[] {
  // Number apexes within each corner so a double apex gets two distinct ids.
  const apexCount = new Map<number, number>()
  return points.map((p) => {
    const n = p.kind === 'apex' ? (apexCount.get(p.cornerIndex) ?? 0) : 0
    if (p.kind === 'apex') apexCount.set(p.cornerIndex, n + 1)
    const suffix = p.kind === 'apex' ? `-${n}` : ''
    return {
      id: `c${p.cornerIndex}-${p.kind}${suffix}`,
      kind: p.kind,
      cornerIndex: p.cornerIndex,
      trackS: p.trackS,
      offsetM: offsetAtRow(rows, p.trackS),
    }
  })
}

/**
 * Builds the default widest-arc line.
 *
 * @param input - Track geometry and edge margin.
 * @returns The racing line.
 */
function computeLine(input: LineInput): RacingLine {
  // Step 1: outside-inside-outside placement points for every corner, sitting on the default widest-arc rows.
  const marginM = input.edgeMarginM + SMOOTHING_ALLOWANCE_M
  const points = defaultControlPoints(input.geometry, marginM)
  const { rows, usable } = buildRows(input.geometry, points, marginM)
  const handles = toHandles(rows, points)
  // Step 2: the path solver finds the least-bend path through the points (LINE-2).
  solvePath(input.geometry, rows, usable, handles)
  // Step 3: resample the solved path evenly by its own length, with smooth curvature for the speed solver.
  const { points: linePoints, lengthM } = sampleLine(rows, OUTPUT_STEP_M)
  return { points: linePoints, lengthM, handles }
}

/** The default line generator. */
export const widestArcLine: LineGenerator = {
  id: 'line/widest-arc',
  description: 'Outside-inside-outside placement points on every corner, joined by the minimum-curvature path through them.',
  compute: computeLine,
}
