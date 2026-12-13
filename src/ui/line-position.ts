/**
 * Points on the racing line by distance along it, for markers that sit on the line
 * (INP-1 to INP-4).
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
 * A spot beside the line on screen: the line point at a distance, moved sideways by a number of pixels.
 *
 * @param line - The racing line.
 * @param projection - The view's projection.
 * @param s - Distance along the line, metres.
 * @param sidePx - Pixels to the left of the direction of travel (negative is right).
 * @returns The screen position.
 */
export function besideLine(line: RacingLine, projection: Projection, s: number, sidePx: number): { x: number; y: number } {
  // Step 1: the line point, and how many pixels a metre is at this zoom.
  const p = pointAtS(line, s)
  const at = projection.toScreen(p)
  const east = projection.toScreen({ x: p.x + 1, y: p.y })
  const pxPerM = Math.hypot(east.x - at.x, east.y - at.y) || 1
  // Step 2: step sideways in the world along the line's left normal, then project.
  const m = sidePx / pxPerM
  return projection.toScreen({ x: p.x - Math.sin(p.heading) * m, y: p.y + Math.cos(p.heading) * m })
}

/**
 * Screen points along the line between two distances, moved sideways by a number of pixels.
 *
 * @param line - The racing line.
 * @param projection - The view's projection.
 * @param range - Start and end distance, metres.
 * @param range.from - Start, metres.
 * @param range.to - End, metres.
 * @param sidePx - Pixels to the left of the direction of travel (negative is right).
 * @returns The points, ends included.
 */
export function stretchBeside(line: RacingLine, projection: Projection, range: { from: number; to: number }, sidePx: number): { x: number; y: number }[] {
  // Every line point inside the range, plus the two ends.
  const inside = line.points.filter((p) => p.s > range.from && p.s < range.to).map((p) => p.s)
  return [range.from, ...inside, range.to].map((s) => besideLine(line, projection, s, sidePx))
}

/**
 * Where a ribbon's two circles go: at its ends, beside the line, but spread apart along the line
 * around the ribbon's middle when the ends are closer on screen than a circle's tap target, so
 * both can be seen and tapped. Only where they are drawn changes, not the ribbon.
 *
 * @param line - The racing line.
 * @param projection - The view's projection.
 * @param ribbon - The ribbon's start and end, metres.
 * @param ribbon.from - Start, metres.
 * @param ribbon.to - End, metres.
 * @param place - Sideways offset and the smallest gap between the circles, pixels.
 * @param place.sidePx - Pixels to the left of the direction of travel (negative is right).
 * @param place.gapPx - Smallest distance between the two circles' centres, pixels.
 * @returns The start and end circles' screen positions.
 */
export function ribbonEnds(line: RacingLine, projection: Projection, ribbon: { from: number; to: number }, place: { sidePx: number; gapPx: number }) {
  // Step 1: the ends as they are; far enough apart, they stay.
  const start = besideLine(line, projection, ribbon.from, place.sidePx)
  const end = besideLine(line, projection, ribbon.to, place.sidePx)
  if (Math.hypot(end.x - start.x, end.y - start.y) >= place.gapPx) return { start, end }
  // Step 2: too close; spread them evenly around the middle by the gap, in metres at this zoom.
  const p = pointAtS(line, ribbon.from)
  const a = projection.toScreen(p)
  const b = projection.toScreen({ x: p.x + 1, y: p.y })
  const halfM = place.gapPx / 2 / (Math.hypot(b.x - a.x, b.y - a.y) || 1)
  const mid = (ribbon.from + ribbon.to) / 2
  return { start: besideLine(line, projection, mid - halfM, place.sidePx), end: besideLine(line, projection, mid + halfM, place.sidePx) }
}
