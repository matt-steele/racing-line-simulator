/**
 * Where the on-map editing buttons sit, in screen pixels (PREF-6).
 *
 * Positions go through the view's projection only (VIZ-9), so the buttons follow
 * the track in any view, top-down now and 3D later.
 *
 * @module ui/map-anchors
 */
import { trackAt, type TrackGeometry } from '@core/geometry'
import { screenDirection, trackToScreen, type Projection } from '@render'
import type { Vec2 } from '@core/units'

/** Gap between the track's open end and the centre of the + button, in pixels. */
const ADD_GAP_PX = 34

/** Gap between the track edge and the centre of the red X, in pixels. */
const DELETE_GAP_PX = 26

/**
 * A point a fixed number of pixels from a centreline point, in the on-screen direction of travel.
 *
 * @param geometry - The track.
 * @param projection - The view's projection.
 * @param s - Centreline distance, metres.
 * @param gapPx - Pixels to step; negative steps backward against the direction of travel.
 * @returns Pixel position.
 */
function stepAlong(geometry: TrackGeometry, projection: Projection, s: number, gapPx: number): Vec2 {
  // Project the centreline point, then step along the projected heading.
  const pose = trackAt(geometry, s)
  const screen = projection.toScreen(pose)
  const dir = screenDirection(projection, pose, { x: Math.cos(pose.heading), y: Math.sin(pose.heading) })
  return { x: screen.x + dir.x * gapPx, y: screen.y + dir.y * gapPx }
}

/**
 * Screen position of the + button, just past the open end of the last element.
 *
 * @param geometry - The track.
 * @param projection - The view's projection.
 * @returns Pixel position of the button's centre.
 */
export function addAnchor(geometry: TrackGeometry, projection: Projection): Vec2 {
  // Step forward from the end of the centreline.
  return stepAlong(geometry, projection, geometry.totalLengthM, ADD_GAP_PX)
}

/**
 * Screen position of the start + button, just before the start of the first element (PREF-6).
 *
 * @param geometry - The track.
 * @param projection - The view's projection.
 * @returns Pixel position of the button's centre.
 */
export function startAddAnchor(geometry: TrackGeometry, projection: Projection): Vec2 {
  // Step backward from the start of the centreline.
  return stepAlong(geometry, projection, 0, -ADD_GAP_PX)
}

/**
 * Screen position of the red X for an element: beside its middle, on the
 * outside of a corner so it stays clear of the apex and the racing line.
 *
 * @param geometry - The track.
 * @param projection - The view's projection.
 * @param index - Index of the element.
 * @returns Pixel position of the button's centre, or null when the element does not exist.
 */
export function deleteAnchor(geometry: TrackGeometry, projection: Projection, index: number): Vec2 | null {
  // Step 1: the element's middle.
  const element = geometry.elements[index]
  if (!element) return null
  const s = element.startS + element.lengthM / 2
  const mid = trackAt(geometry, s)
  // Step 2: the outside is right of a left turn (positive curvature) and left otherwise.
  const side = mid.curvature > 0 ? -1 : 1
  const edgeWorld = { s, offsetM: side * mid.halfWidthM }
  const edge = trackToScreen(projection, geometry, edgeWorld)
  // Step 3: push out past the edge by a fixed number of pixels, in the on-screen outward direction.
  const outward = screenDirection(projection, mid, { x: -Math.sin(mid.heading) * side, y: Math.cos(mid.heading) * side })
  return { x: edge.x + outward.x * DELETE_GAP_PX, y: edge.y + outward.y * DELETE_GAP_PX }
}
