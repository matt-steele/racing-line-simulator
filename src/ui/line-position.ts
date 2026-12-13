/**
 * Distances along the racing line to and from the screen, for markers that slide along
 * the line only (INP-1 to INP-3).
 *
 * @module ui/line-position
 */
import type { LinePoint, RacingLine } from '@core/line'
import type { Projection } from '@render'

/**
 * The line point at a distance along the line, by binary search.
 *
 * @param line - The racing line.
 * @param s - Distance along the line, metres.
 * @returns The nearest line point at or after it, or the last point.
 */
export function pointAtS(line: RacingLine, s: number): LinePoint {
  // Points are in order of s, so halve the range until one point is left.
  const pts = line.points
  let lo = 0
  let hi = pts.length - 1
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (pts[mid]!.s < s) lo = mid + 1
    else hi = mid
  }
  return pts[lo]!
}

/**
 * The distance along the line nearest a screen point, searching only a stretch of the line,
 * so a drag can't jump to another leg of a hairpin.
 *
 * @param line - The racing line.
 * @param projection - The view's projection.
 * @param screen - Pixels on the map.
 * @param range - The stretch to search, metres along the line.
 * @param range.from - Start of the stretch.
 * @param range.to - End of the stretch.
 * @returns The nearest distance along the line, metres.
 */
export function sAtScreen(line: RacingLine, projection: Projection, screen: { x: number; y: number }, range: { from: number; to: number }): number {
  // Step 1: the points in the stretch.
  let best = range.from
  let bestPx = Infinity
  // Step 2: the one drawn nearest the pointer.
  for (const p of line.points) {
    if (p.s < range.from || p.s > range.to) continue
    const at = projection.toScreen(p)
    const d = Math.hypot(at.x - screen.x, at.y - screen.y)
    if (d < bestPx) [best, bestPx] = [p.s, d]
  }
  return best
}
