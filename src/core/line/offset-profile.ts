/**
 * Turns control points into a smooth lateral offset along the centreline (LINE-1).
 *
 * Between neighbouring control points the side eases with a quintic
 * smootherstep, which has zero slope and zero curvature at both ends, so the
 * offset is smooth through every control point.
 *
 * @module core/line/offset-profile
 */
import { smootherstep, type TrackGeometry } from '@core/geometry'
import type { Meters } from '@core/units'
import type { ControlPoint } from './control-points'
import { trackAt } from './track-lookup'

/**
 * Side (-1 to +1) at a centreline distance.
 *
 * @param points - Control points in driving order.
 * @param s - Centreline distance, metres.
 * @returns The eased side; before the first and after the last point it holds steady.
 */
export function sideAt(points: readonly ControlPoint[], s: Meters): number {
  // Step 1: no corners means drive the centreline.
  if (points.length === 0) return 0
  // Step 2: hold the first or last side outside the control points.
  const first = points[0]!
  const last = points[points.length - 1]!
  if (s <= first.trackS) return first.side
  if (s >= last.trackS) return last.side
  // Step 3: find the pair either side of s and ease between them.
  let i = 0
  while (points[i + 1]!.trackS < s) i++
  const a = points[i]!
  const b = points[i + 1]!
  const span = b.trackS - a.trackS
  const t = span > 0 ? (s - a.trackS) / span : 1
  return a.side + (b.side - a.side) * smootherstep(t)
}

/**
 * Usable half width (half width minus the edge margin) at a centreline distance.
 *
 * @param geometry - The track.
 * @param s - Centreline distance, metres.
 * @param edgeMarginM - Edge margin, metres.
 * @returns Usable half width, never negative, metres.
 */
export function usableHalfWidth(geometry: TrackGeometry, s: Meters, edgeMarginM: Meters): Meters {
  // Shrink the half width by the margin, but never past the centreline.
  return Math.max(0, trackAt(geometry, s).halfWidthM - edgeMarginM)
}

/**
 * Signed lateral offset of the line at a centreline distance.
 *
 * @param geometry - The track.
 * @param points - Control points.
 * @param s - Centreline distance, metres.
 * @param edgeMarginM - Edge margin, metres.
 * @returns Offset in metres, positive to the left.
 */
export function offsetAt(geometry: TrackGeometry, points: readonly ControlPoint[], s: Meters, edgeMarginM: Meters): Meters {
  // Side times usable half width: ±1 lands exactly on the usable edge.
  return sideAt(points, s) * usableHalfWidth(geometry, s, edgeMarginM)
}
