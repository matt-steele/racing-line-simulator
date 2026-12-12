/**
 * The default line component: an automatic widest-arc line through the whole sequence (LINE-1, LINE-2).
 *
 * @module core/line/generator
 */
import { offsetPoint, type TrackGeometry } from '@core/geometry'
import type { Meters } from '@core/units'
import type { LineGenerator, LineHandle, LineInput, RacingLine } from './contract'
import { defaultControlPoints, type ControlPoint } from './control-points'
import { sampleLine, type LineRows } from './line-sampler'
import { sideAt, usableHalfWidth } from './offset-profile'
import { trackAt } from './track-lookup'
import { usableEnvelope } from './usable-envelope'

/** Spacing of the B-spline control points along the centreline, in metres. */
const CONTROL_STEP_M = 1

/** Spacing of the output line points, in metres. */
const OUTPUT_STEP_M = 0.25

/** Half window of the usable-width envelope, in control steps (metres). */
const ENVELOPE_RADIUS = 4

/** Extra margin that absorbs the spline's small smoothing error, so the line never breaks the requested margin. */
const SMOOTHING_ALLOWANCE_M = 0.15

/**
 * Builds the B-spline control rows: the offset line sampled every metre along the centreline.
 *
 * @param geometry - The track.
 * @param points - Control points.
 * @param marginM - Edge margin including the smoothing allowance, metres.
 * @returns The control rows.
 */
function buildRows(geometry: TrackGeometry, points: readonly ControlPoint[], marginM: Meters): LineRows {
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
  return rows
}

/**
 * Turns control points into draggable handles with ids and offsets in metres.
 *
 * @param geometry - The track.
 * @param points - Control points.
 * @param marginM - Edge margin including the smoothing allowance, metres.
 * @returns One handle per control point.
 */
function toHandles(geometry: TrackGeometry, points: readonly ControlPoint[], marginM: Meters): LineHandle[] {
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
      offsetM: p.side * usableHalfWidth(geometry, p.trackS, marginM),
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
  // Step 1: outside-inside-outside control points for every corner.
  const marginM = input.edgeMarginM + SMOOTHING_ALLOWANCE_M
  const points = defaultControlPoints(input.geometry, marginM)
  // Step 2: sample the offset line, then smooth it with a cubic B-spline and resample evenly.
  const rows = buildRows(input.geometry, points, marginM)
  const { points: linePoints, lengthM } = sampleLine(rows, OUTPUT_STEP_M)
  return { points: linePoints, lengthM, handles: toHandles(input.geometry, points, marginM) }
}

/** The default line generator. */
export const widestArcLine: LineGenerator = {
  id: 'line/widest-arc',
  description: 'Outside-inside-outside widest-arc line through every corner, smoothed with a cubic B-spline.',
  compute: computeLine,
}
