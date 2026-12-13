/**
 * The default line component: an automatic widest-arc line through the whole sequence (LINE-1, LINE-2).
 *
 * @module core/line/generator
 */
import { offsetPoint, type TrackGeometry, trackAt } from '@core/geometry'
import type { Meters } from '@core/units'
import type { LineGenerator, LineHandle, LineInput, RacingLine } from './contract'
import { smoothChicanes } from './chicane-spans'
import { applyHandleEdits, placeHandles, type DefaultHandle, type PlacedHandle } from './handle-edits'
import { defaultControlPoints, type ControlPoint } from './control-points'
import { sampleLine, type LineRows } from './line-sampler'
import { sideAt, usableHalfWidth } from './offset-profile'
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
 * @returns The control rows and the usable half width at each row, metres.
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
 * Value of a per-row array at the row nearest a centreline distance.
 *
 * @param values - One value per control row.
 * @param rows - Control rows, for their spacing.
 * @param s - Centreline distance, metres (may lie past either end).
 * @returns The nearest row's value.
 */
function offsetAtRowOf(values: Float64Array, rows: LineRows, s: Meters): number {
  // Rows are evenly spaced, so the nearest index is a rounding away.
  const last = rows.trackS.length - 1
  const j = Math.max(0, Math.min(last, Math.round((s / rows.trackS[last]!) * last)))
  return values[j]!
}

/**
 * Line offset at the row nearest a centreline distance.
 *
 * @param rows - Control rows.
 * @param s - Centreline distance, metres (may lie past either end).
 * @returns Offset in metres, positive to the left.
 */
function offsetAtRow(rows: LineRows, s: Meters): Meters {
  // The same nearest-row lookup, on the offsets.
  return offsetAtRowOf(rows.offset, rows, s)
}

/**
 * The default place of every handle, with stable ids.
 *
 * Each handle takes the default line's own offset at its distance, so it sits on the line
 * even where a chicane's least-bend path has moved the line off the usable edge.
 *
 * @param rows - Control rows of the default line.
 * @param points - Control points.
 * @returns One default handle per control point, in driving order.
 */
function defaultHandles(rows: LineRows, points: readonly ControlPoint[]): (DefaultHandle & { kind: ControlPoint['kind']; cornerIndex: number })[] {
  // Number apexes within each corner so a double apex gets two distinct ids.
  const apexCount = new Map<number, number>()
  return points.map((p) => {
    const n = p.kind === 'apex' ? (apexCount.get(p.cornerIndex) ?? 0) : 0
    if (p.kind === 'apex') apexCount.set(p.cornerIndex, n + 1)
    const suffix = p.kind === 'apex' ? `-${n}` : ''
    return { id: `c${p.cornerIndex}-${p.kind}${suffix}`, kind: p.kind, cornerIndex: p.cornerIndex, trackS: p.trackS, offsetM: offsetAtRow(rows, p.trackS) }
  })
}

/**
 * Turns placed handles into the line's public handles.
 *
 * @param defaults - Default handles with their kind and corner.
 * @param placed - The same handles after edits.
 * @returns The line's handles.
 */
function toHandles(defaults: ReturnType<typeof defaultHandles>, placed: readonly PlacedHandle[]): LineHandle[] {
  // Same order, so each placed handle lines up with its default.
  return placed.map((h, i) => ({
    id: h.id,
    kind: defaults[i]!.kind,
    cornerIndex: defaults[i]!.cornerIndex,
    trackS: h.trackS,
    offsetM: h.offsetM,
    defaultTrackS: h.defaultTrackS,
    minTrackS: h.minTrackS,
    maxTrackS: h.maxTrackS,
    edited: h.edited,
  }))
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
  // Step 2: sample the offset line every metre.
  const { rows, usable } = buildRows(input.geometry, points, marginM)
  // Step 3: move the handles the user has dragged and bend the line through them (LINE-3, LINE-4).
  const defaults = defaultHandles(rows, points)
  const usableAt = (s: Meters) => offsetAtRowOf(usable, rows, s)
  const placed = placeHandles(defaults, input.edits ?? {}, usableAt, input.geometry.totalLengthM)
  const edited = applyHandleEdits(input.geometry, rows, placed, usable)
  // Step 4: smooth with a cubic B-spline and resample evenly.
  const { points: linePoints, lengthM } = sampleLine(edited, OUTPUT_STEP_M)
  return { points: linePoints, lengthM, handles: toHandles(defaults, placed) }
}

/** The default line generator. */
export const widestArcLine: LineGenerator = {
  id: 'line/widest-arc',
  description: 'Outside-inside-outside widest-arc line through every corner, smoothed with a cubic B-spline.',
  compute: computeLine,
}
