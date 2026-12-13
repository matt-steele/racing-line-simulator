/**
 * Finds what is under a tap on the track view.
 *
 * @module render/hit-test
 */
import type { TrackGeometry } from '@core/geometry'
import type { Vec2 } from '@core/units'
import type { ViewTransform } from './view-transform'

/**
 * Converts a viewport pixel to world metres.
 *
 * @param view - Current view.
 * @param px - Pixel x from the viewport's left.
 * @param py - Pixel y from the viewport's top.
 * @returns The world point.
 */
export function screenToWorld(view: ViewTransform, px: number, py: number): Vec2 {
  // Invert screenX = x·scale + tx and screenY = -y·scale + ty.
  return { x: (px - view.tx) / view.scale, y: -(py - view.ty) / view.scale }
}

/**
 * Converts world metres to a viewport pixel, the inverse of {@link screenToWorld}.
 *
 * @param view - Current view.
 * @param point - World point, metres.
 * @returns Pixel position from the viewport's top-left corner.
 */
export function worldToScreen(view: ViewTransform, point: Vec2): Vec2 {
  // screenX = x·scale + tx and screenY = -y·scale + ty.
  return { x: point.x * view.scale + view.tx, y: -point.y * view.scale + view.ty }
}

/**
 * Index of the track element under a world point.
 *
 * @param geometry - The track.
 * @param point - World point, metres.
 * @param slopM - Extra distance outside the edges that still counts as a hit, metres.
 * @returns The element index, or -1 when the point is off the track.
 */
export function elementAtPoint(geometry: TrackGeometry, point: Vec2, slopM = 1): number {
  // Find the nearest centreline sample, then check the point is within half a width of it.
  let best = { d: Infinity, index: -1, half: 0 }
  for (const p of geometry.samples) {
    const d = Math.hypot(point.x - p.x, point.y - p.y)
    if (d < best.d) best = { d, index: p.elementIndex ?? -1, half: p.halfWidthM }
  }
  return best.d <= best.half + slopM ? best.index : -1
}
