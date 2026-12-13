/**
 * Applies the user's handle moves to the default line (LINE-3, LINE-4).
 *
 * The default line is kept and deformed locally, so untouched corners keep their
 * exact default shape and a reset (no edits) gives the default line exactly (LINE-5).
 * Two things move each handle:
 *
 * - Along the track, the default line is stretched piecewise-linearly so the
 *   default handle point slides to its new distance.
 * - Across the track, an offset change eases in and out with a smootherstep
 *   between neighbouring handles, so the line passes through the handle with
 *   continuous curvature and is never pulled to an edge there.
 *
 * Handles are clamped: along the track to halfway between their neighbours (so
 * they never cross), across it to the usable width (NFR-5).
 *
 * @module core/line/handle-edits
 */
import { offsetPoint, smootherstep, type TrackGeometry, trackAt } from '@core/geometry'
import type { Meters } from '@core/units'
import type { HandleEdit } from './contract'
import type { LineRows } from './line-sampler'

/** Closest two handles may come along the track, in metres. */
export const MIN_HANDLE_GAP_M = 1

/** A handle's default place, as the generator first lays it out. */
export interface DefaultHandle {
  /** Handle id. */
  readonly id: string
  /** Default centreline distance, metres. */
  readonly trackS: Meters
  /** Default offset (the default line's own offset there), metres. */
  readonly offsetM: Meters
}

/** A handle after edits are applied, with its clamping range. */
export interface PlacedHandle extends DefaultHandle {
  /** Default centreline distance, metres. */
  readonly defaultTrackS: Meters
  /** Earliest allowed distance, metres. */
  readonly minTrackS: Meters
  /** Latest allowed distance, metres. */
  readonly maxTrackS: Meters
  /** True when an edit moved it. */
  readonly edited: boolean
}

/**
 * Along-track range each handle may move in: halfway to each neighbour (less half the minimum gap), within the track.
 *
 * @param handles - Default handles in driving order.
 * @param totalM - Track length, metres.
 * @returns Per handle, the earliest and latest distance.
 */
function alongRanges(handles: readonly DefaultHandle[], totalM: Meters): { lo: number; hi: number }[] {
  // Halfway points between neighbours never overlap, so handles can never swap order.
  return handles.map((h, i) => {
    const prev = handles[i - 1]
    const next = handles[i + 1]
    const lo = prev ? (prev.trackS + h.trackS) / 2 + MIN_HANDLE_GAP_M / 2 : 0
    const hi = next ? (h.trackS + next.trackS) / 2 - MIN_HANDLE_GAP_M / 2 : totalM
    return { lo: Math.max(0, Math.min(lo, h.trackS)), hi: Math.min(totalM, Math.max(hi, h.trackS)) }
  })
}

/**
 * Places every handle: default ones stay put, edited ones move within their clamps.
 *
 * @param handles - Default handles in driving order.
 * @param edits - The user's edits by handle id.
 * @param usableAt - Usable half width at a centreline distance, metres.
 * @param totalM - Track length, metres.
 * @returns The placed handles.
 */
export function placeHandles(
  handles: readonly DefaultHandle[],
  edits: Readonly<Record<string, HandleEdit>>,
  usableAt: (s: Meters) => Meters,
  totalM: Meters,
): PlacedHandle[] {
  // Step 1: the clamp ranges come from the default layout, so they do not shift while dragging.
  const ranges = alongRanges(handles, totalM)
  return handles.map((h, i) => {
    const { lo, hi } = ranges[i]!
    const base = { ...h, defaultTrackS: h.trackS, minTrackS: lo, maxTrackS: hi, edited: false }
    // Step 2: handles off the track's ends, and handles without an edit, keep their default place.
    const edit = edits[h.id]
    if (!edit || h.trackS < 0 || h.trackS > totalM) return base
    // Step 3: clamp along the track, then across it at the new distance.
    const trackS = Math.min(hi, Math.max(lo, h.trackS + edit.alongM))
    const usable = usableAt(trackS)
    const offsetM = Math.min(usable, Math.max(-usable, edit.offsetM))
    return { ...base, trackS, offsetM, edited: true }
  })
}

/**
 * Linear interpolation of the row offsets at a centreline distance.
 *
 * @param rows - Control rows, evenly spaced in track distance.
 * @param s - Centreline distance, metres.
 * @returns The default offset there, metres.
 */
function rowOffsetAt(rows: LineRows, s: Meters): Meters {
  // Rows are evenly spaced, so the index is a division away.
  const last = rows.trackS.length - 1
  const position = Math.min(last, Math.max(0, (s / rows.trackS[last]!) * last))
  const j = Math.min(last - 1, Math.floor(position))
  const t = position - j
  return rows.offset[j]! + (rows.offset[j + 1]! - rows.offset[j]!) * t
}

/** One knot of the deformation: where a default place moves to, and the offset change there. */
interface Knot {
  /** Default distance, metres. */
  readonly from: Meters
  /** New distance, metres. */
  readonly to: Meters
  /** Offset change at the new distance, metres. */
  readonly delta: Meters
}

/**
 * Default distance and offset change at a new distance, between the knots either side.
 *
 * @param knots - Knots in driving order, with identity knots at both ends.
 * @param s - New centreline distance, metres.
 * @returns The default distance to read the line at, and the offset change to add.
 */
function deformAt(knots: readonly Knot[], s: Meters): { from: Meters; delta: Meters } {
  // Step 1: find the knot pair around s.
  let i = 0
  while (i < knots.length - 2 && knots[i + 1]!.to < s) i++
  const a = knots[i]!
  const b = knots[i + 1]!
  // Step 2: stretch linearly between them, and ease the offset change with a smootherstep.
  const t = b.to > a.to ? Math.min(1, Math.max(0, (s - a.to) / (b.to - a.to))) : 0
  return { from: a.from + (b.from - a.from) * t, delta: a.delta + (b.delta - a.delta) * smootherstep(t) }
}

/**
 * Deforms the default line's control rows so it passes through every placed handle.
 *
 * @param geometry - The track.
 * @param rows - Default control rows; left unchanged.
 * @param placed - Placed handles in driving order.
 * @param usable - Usable half width at each row, metres.
 * @returns New rows, or the same rows when no handle was edited.
 */
export function applyHandleEdits(geometry: TrackGeometry, rows: LineRows, placed: readonly PlacedHandle[], usable: Float64Array): LineRows {
  // Step 1: no edits means the default line, exactly.
  if (!placed.some((h) => h.edited)) return rows
  // Step 2: one knot per handle, plus fixed knots well beyond both ends.
  const total = geometry.totalLengthM
  const inner = placed.map((h) => ({ from: h.defaultTrackS, to: h.trackS, delta: h.edited ? h.offsetM - rowOffsetAt(rows, h.defaultTrackS) : 0 }))
  const far = Math.max(total, ...placed.map((h) => Math.abs(h.defaultTrackS))) + 100
  const knots: Knot[] = [{ from: -far, to: -far, delta: 0 }, ...inner, { from: far, to: far, delta: 0 }]
  // Step 3: rebuild each row from the stretched default offset plus the eased change, kept inside the usable width.
  const count = rows.trackS.length
  const out: LineRows = { x: new Float64Array(count), y: new Float64Array(count), trackS: Float64Array.from(rows.trackS), offset: new Float64Array(count) }
  for (let j = 0; j < count; j++) {
    const s = rows.trackS[j]!
    const { from, delta } = deformAt(knots, s)
    // Rows the edits do not reach keep their exact default position.
    if (delta === 0 && Math.abs(from - s) < 1e-9) {
      out.x[j] = rows.x[j]!
      out.y[j] = rows.y[j]!
      out.offset[j] = rows.offset[j]!
      continue
    }
    const offset = Math.min(usable[j]!, Math.max(-usable[j]!, rowOffsetAt(rows, from) + delta))
    const p = offsetPoint(trackAt(geometry, s), offset)
    out.x[j] = p.x
    out.y[j] = p.y
    out.offset[j] = offset
  }
  return out
}
