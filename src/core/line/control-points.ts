/**
 * Places the entry, apex and exit points of the default widest-arc line (LINE-1, LINE-4).
 *
 * Each point is a centreline distance plus a "side" from -1 (right usable edge)
 * to +1 (left usable edge). Entry and exit sit on the corner's outside, apexes
 * on its inside: outside-inside-outside.
 *
 * @module core/line/control-points
 */
import type { CornerFeature, TrackGeometry } from '@core/geometry'
import type { Meters } from '@core/units'
import type { HandleKind } from './contract'
import { trackAt } from './track-lookup'
import { cornerLead } from './widest-arc'

/** One shaping point of the line. */
export interface ControlPoint {
  /** What the point marks. */
  readonly kind: HandleKind
  /** Index of the corner feature it belongs to. */
  readonly cornerIndex: number
  /** Centreline distance, metres. */
  readonly trackS: Meters
  /** -1 = right usable edge, 0 = centreline, +1 = left usable edge. */
  readonly side: number
}

/** Entry and exit never come closer than this to the next point, in metres. */
const MIN_SPACING_M = 2

/** Largest extra bend, in 1/m, a side-to-side swing may add to the line (a radius of about 6.7 m). */
const MAX_SWING_CURVATURE = 0.15

/** Peak second derivative of the quintic smootherstep over a unit span. */
const SMOOTHERSTEP_PEAK_BEND = 5.7735

/** Share of the straight between two corners that one corner's lead may use. */
const GAP_SHARE = 0.5

/**
 * Builds the outside-inside-outside points for one corner.
 *
 * @param geometry - The track.
 * @param corners - All corners in driving order.
 * @param index - Which corner.
 * @param edgeMarginM - Edge margin, metres.
 * @returns Entry, apex(es) and exit for this corner.
 */
function cornerPoints(geometry: TrackGeometry, corners: readonly CornerFeature[], index: number, edgeMarginM: Meters): ControlPoint[] {
  // Step 1: measure the corner's turn and usable width at its middle.
  const corner = corners[index]!
  const turn = Math.abs(trackAt(geometry, corner.endS).heading - trackAt(geometry, corner.startS).heading)
  const usable = Math.max(0, trackAt(geometry, (corner.startS + corner.endS) / 2).halfWidthM - edgeMarginM)
  const lead = cornerLead(corner, turn, usable)
  // Step 2: cap the lead by its share of the straight to any neighbouring corner. At the
  // track's start and end there is no cap: the point may sit past the end, so the line is
  // simply cut mid-transition instead of being forced to the outside in too short a space.
  const before = index === 0 ? Infinity : GAP_SHARE * (corner.startS - corners[index - 1]!.endS)
  const after = index === corners.length - 1 ? Infinity : GAP_SHARE * (corners[index + 1]!.startS - corner.endS)
  // Step 3: outside on entry and exit, inside at every apex.
  const outside = -corner.side
  const apexes = corner.apexS.map((s): ControlPoint => ({ kind: 'apex', cornerIndex: index, trackS: s, side: corner.side }))
  return [
    { kind: 'entry', cornerIndex: index, trackS: corner.startS - Math.min(lead, before), side: outside },
    ...apexes,
    { kind: 'exit', cornerIndex: index, trackS: corner.endS + Math.min(lead, after), side: outside },
  ]
}

/**
 * Resolves an exit that runs into the next corner's entry.
 *
 * Opposite-direction corners (a chicane) drop both points so the line runs
 * straight from apex to apex. Same-direction corners merge them into one
 * outside point halfway between.
 *
 * @param exit - The earlier corner's exit.
 * @param entry - The later corner's entry.
 * @returns The points to keep in their place.
 */
function resolveCrowding(exit: ControlPoint, entry: ControlPoint): ControlPoint[] {
  // Far enough apart: keep both.
  if (entry.trackS - exit.trackS >= MIN_SPACING_M) return [exit, entry]
  // Opposite outsides: go straight across.
  if (Math.sign(exit.side) !== Math.sign(entry.side)) return []
  // Same outside: one shared point.
  return [{ ...exit, trackS: (exit.trackS + entry.trackS) / 2 }]
}

/**
 * Shrinks swings that are too sharp for the space between two points.
 *
 * Easing from one side to the other over a span L with a smootherstep bends the
 * line by up to 5.77 × swing / L² (1/m). Where that would exceed
 * {@link MAX_SWING_CURVATURE}, both points move toward the centreline, the way a
 * driver straightens a tight chicane instead of using every centimetre.
 *
 * @param points - Control points in driving order.
 * @param usableAt - Usable half width at a centreline distance, metres.
 * @returns New control points with any over-sharp swings reduced.
 */
export function limitSwings(points: readonly ControlPoint[], usableAt: (s: Meters) => Meters): ControlPoint[] {
  // Step 1: for every span between opposite sides, find how much it must shrink.
  const factor = points.map(() => 1)
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!
    const b = points[i]!
    if (Math.sign(a.side) === Math.sign(b.side)) continue
    const span = b.trackS - a.trackS
    const swing = (Math.abs(a.side) + Math.abs(b.side)) * Math.min(usableAt(a.trackS), usableAt(b.trackS))
    const allowed = (MAX_SWING_CURVATURE * span * span) / SMOOTHERSTEP_PEAK_BEND
    const f = swing > allowed ? allowed / swing : 1
    // Step 2: each point keeps the strictest factor from either neighbouring span.
    factor[i - 1] = Math.min(factor[i - 1]!, f)
    factor[i] = Math.min(factor[i]!, f)
  }
  // Step 3: scale each point's side.
  return points.map((p, i) => ({ ...p, side: p.side * factor[i]! }))
}

/**
 * All control points of the default line, in driving order.
 *
 * @param geometry - The track.
 * @param edgeMarginM - Edge margin, metres.
 * @returns The control points; empty when the track has no corners.
 */
export function defaultControlPoints(geometry: TrackGeometry, edgeMarginM: Meters): ControlPoint[] {
  // Step 1: points for each corner on its own.
  const perCorner = geometry.corners.map((_, i) => cornerPoints(geometry, geometry.corners, i, edgeMarginM))
  // Step 2: join corners, resolving any exit that crowds the next entry.
  const result: ControlPoint[] = []
  perCorner.forEach((points, i) => {
    if (i === 0) {
      result.push(...points)
      return
    }
    const exit = result.pop()!
    result.push(...resolveCrowding(exit, points[0]!), ...points.slice(1))
  })
  // Step 3: ease off any swing too sharp for its space.
  return limitSwings(result, (s) => Math.max(0, trackAt(geometry, s).halfWidthM - edgeMarginM))
}
