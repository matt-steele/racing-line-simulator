/**
 * Points on the racing line by distance along it, for markers that sit on the line
 * (INP-1 to INP-4).
 *
 * @module ui/line-position
 */
import type { LinePoint, RacingLine } from '@core/line'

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
