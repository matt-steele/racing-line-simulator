/**
 * Where the on-map editing buttons sit, in screen pixels (PREF-6).
 *
 * @module ui/map-anchors
 */
import { trackAt, type TrackGeometry } from '@core/geometry'
import { worldToScreen, type ViewTransform } from '@render'
import type { Vec2 } from '@core/units'

/** Gap between the track's open end and the centre of the + button, in pixels. */
const ADD_GAP_PX = 34

/** Gap between the track edge and the centre of the red X, in pixels. */
const DELETE_GAP_PX = 26

/**
 * Screen position of the + button, just past the open end of the last element.
 *
 * @param geometry - The track.
 * @param view - Current view.
 * @returns Pixel position of the button's centre.
 */
export function addAnchor(geometry: TrackGeometry, view: ViewTransform): Vec2 {
  // Step 1: the end of the centreline and the direction the track is heading there.
  const end = trackAt(geometry, geometry.totalLengthM)
  const screen = worldToScreen(view, end)
  // Step 2: step forward along the heading; screen y points down, so its sine flips.
  return { x: screen.x + Math.cos(end.heading) * ADD_GAP_PX, y: screen.y - Math.sin(end.heading) * ADD_GAP_PX }
}

/**
 * Screen position of the start + button, just before the start of the first element (PREF-6).
 *
 * @param geometry - The track.
 * @param view - Current view.
 * @returns Pixel position of the button's centre.
 */
export function startAddAnchor(geometry: TrackGeometry, view: ViewTransform): Vec2 {
  // Step 1: the start of the centreline and the direction the track sets off in.
  const start = trackAt(geometry, 0)
  const screen = worldToScreen(view, start)
  // Step 2: step backward against the heading; screen y points down, so its sine flips.
  return { x: screen.x - Math.cos(start.heading) * ADD_GAP_PX, y: screen.y + Math.sin(start.heading) * ADD_GAP_PX }
}

/**
 * Screen position of the red X for an element: beside its middle, on the
 * outside of a corner so it stays clear of the apex and the racing line.
 *
 * @param geometry - The track.
 * @param view - Current view.
 * @param index - Index of the element.
 * @returns Pixel position of the button's centre, or null when the element does not exist.
 */
export function deleteAnchor(geometry: TrackGeometry, view: ViewTransform, index: number): Vec2 | null {
  // Step 1: the element's middle.
  const element = geometry.elements[index]
  if (!element) return null
  const mid = trackAt(geometry, element.startS + element.lengthM / 2)
  // Step 2: the outside is right of a left turn (positive curvature) and left otherwise.
  const side = mid.curvature > 0 ? -1 : 1
  const normal = { x: -Math.sin(mid.heading) * side, y: Math.cos(mid.heading) * side }
  const edge = worldToScreen(view, { x: mid.x + normal.x * mid.halfWidthM, y: mid.y + normal.y * mid.halfWidthM })
  // Step 3: push out past the edge by a fixed number of pixels (screen y flips).
  return { x: edge.x + normal.x * DELETE_GAP_PX, y: edge.y - normal.y * DELETE_GAP_PX }
}
