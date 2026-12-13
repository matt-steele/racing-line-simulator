/**
 * Finds where a tap on the map lands on the racing line, so tapping the line adds a
 * placement point there (LINE-3).
 *
 * @module ui/line-tap
 */
import type { TrackGeometry } from '@core/geometry'
import type { RacingLine } from '@core/line'
import { trackToScreen, type Projection } from '@render'
import { useScenarioStore } from '@state'

/** A tap this close to the line, in pixels, counts as a tap on it. About half a 44 px touch target. */
export const LINE_TAP_PX = 24

/** A tap this close to an existing handle, in pixels, adds nothing: the handle is there already. */
const HANDLE_CLEAR_PX = 30

/** Where on the track a tap on the line lands. */
export interface LineTapSpot {
  /** Centreline distance, metres. */
  readonly trackS: number
  /** Offset from the centreline, metres. */
  readonly offsetM: number
}

/**
 * The track position of the line point nearest a tap, when the tap is on the line.
 *
 * @param geometry - The track.
 * @param line - The racing line, with its handles.
 * @param projection - The view's projection.
 * @param tap - The tap, pixels from the map's top-left corner.
 * @returns The spot to add a point at, or null when the tap is off the line or next to a handle.
 */
export function lineSpotAt(geometry: TrackGeometry, line: RacingLine, projection: Projection, tap: { x: number; y: number }): LineTapSpot | null {
  // Step 1: the nearest drawn line point on screen.
  let best = -1
  let bestPx = Infinity
  line.points.forEach((p, i) => {
    const at = projection.toScreen(p)
    const d = Math.hypot(at.x - tap.x, at.y - tap.y)
    if (d < bestPx) [best, bestPx] = [i, d]
  })
  const p = line.points[best]
  if (!p || bestPx > LINE_TAP_PX) return null
  // Step 2: skip taps next to a handle, which already holds the line there.
  const nearHandle = line.handles.some((h) => {
    const at = trackToScreen(projection, geometry, { s: h.trackS, offsetM: h.offsetM })
    return Math.hypot(at.x - tap.x, at.y - tap.y) < HANDLE_CLEAR_PX
  })
  return nearHandle ? null : { trackS: p.trackS, offsetM: p.offsetM }
}

/**
 * A map-tap handler that adds a placement point where the tap lands on the line.
 * Taps do nothing in track editor mode, where they select elements instead.
 *
 * @param geometry - The track.
 * @param line - The racing line.
 * @param enabled - False ignores taps, such as in track editor mode.
 * @returns The handler for the track view's taps.
 */
export function useLineTap(geometry: TrackGeometry, line: RacingLine, enabled: boolean) {
  // Add a point at the tapped spot when the tap is on the line.
  const addPoint = useScenarioStore((s) => s.addPoint)
  return (screen: { x: number; y: number }, projection: Projection) => {
    const spot = enabled ? lineSpotAt(geometry, line, projection, screen) : null
    if (spot) addPoint(spot.trackS, spot.offsetM)
  }
}
