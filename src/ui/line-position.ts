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
 * How many pixels a metre is at the current zoom.
 *
 * @param projection - The view's projection.
 * @returns Pixels per metre.
 */
export function pxPerMetre(projection: Projection): number {
  // Project a one-metre step; the top-down view scales evenly.
  const a = projection.toScreen({ x: 0, y: 0 })
  const b = projection.toScreen({ x: 1, y: 0 })
  return Math.hypot(b.x - a.x, b.y - a.y) || 1
}

/**
 * Spreads points along the line so neighbours are at least a gap apart, keeping their order and
 * moving each as little as it can: a crowd spreads evenly around its middle. For drawing only.
 *
 * @param stops - Distances along the line, metres, in order.
 * @param gapM - The smallest distance between neighbours, metres.
 * @returns Where to draw each, metres.
 */
export function spreadStops(stops: readonly number[], gapM: number): number[] {
  // Group neighbours that crowd each other, then centre each group on its own middle.
  const out: number[] = []
  let group: number[] = []
  const flush = () => {
    const mid = (group[0]! + group.at(-1)!) / 2
    const half = ((group.length - 1) * gapM) / 2
    const width = group.at(-1)! - group[0]!
    group.forEach((v, k) => out.push(width >= 2 * half ? v : mid - half + k * gapM))
    group = []
  }
  stops.forEach((v, k) => {
    if (k > 0 && v - stops[k - 1]! >= gapM) flush()
    group.push(v)
  })
  if (group.length) flush()
  return out
}
