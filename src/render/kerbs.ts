/**
 * Works out where kerbs go: only where the racing line comes close to the track
 * edge, the way real circuits place them (VIZ-6).
 *
 * Apex kerbs sit on the inside of a corner; entry and exit kerbs sit on the
 * outside at turn-in and track-out. Every kerb starts at the track edge and
 * extends off the track; entry and exit kerbs reach farther off it than apex kerbs.
 *
 * @module render/kerbs
 */
import { trackAt, type TrackGeometry } from '@core/geometry'
import type { LineHandle, LinePoint, RacingLine } from '@core/line'
import type { Meters } from '@core/units'

/** One kerb along one edge. */
export interface KerbSpan {
  /** Centreline distance where the kerb starts, metres. */
  readonly fromS: Meters
  /** Centreline distance where the kerb ends, metres. */
  readonly toS: Meters
  /** +1 for the left edge, -1 for the right edge. */
  readonly side: 1 | -1
  /** How far the kerb reaches outward from the track edge, metres. */
  readonly reachM: Meters
}

/** The line counts as close to the edge when its centre is within this distance of it, metres. */
const NEAR_EDGE_M = 1.6

/** A kerb reaches at most this far either side of its handle, metres. */
const REACH_M = 8

/** Apex kerbs run this many times the length of the stretch where the line hugs the edge. */
export const APEX_LENGTH_FACTOR = 3

/** How far an apex kerb reaches off the track, metres. */
export const APEX_KERB_M = 0.8

/** How far an entry or exit kerb reaches off the track: 1.75 times an apex kerb (real circuits use 1.5 to 2 times). */
export const EDGE_KERB_M = APEX_KERB_M * 1.75

/**
 * True when a line point is close to the edge on the given side.
 *
 * @param geometry - The track.
 * @param p - A point on the line.
 * @param side - Which edge.
 * @returns Whether the line is near that edge here.
 */
function nearEdge(geometry: TrackGeometry, p: LinePoint, side: 1 | -1): boolean {
  // The line must be on that side of the centreline and within NEAR_EDGE_M of the edge.
  if (Math.sign(p.offsetM) !== side) return false
  return trackAt(geometry, p.trackS).halfWidthM - Math.abs(p.offsetM) <= NEAR_EDGE_M
}

/**
 * Index of the line point closest to a centreline distance.
 *
 * @param points - Line points, in driving order.
 * @param trackS - Centreline distance, metres.
 * @returns The index.
 */
function nearestIndex(points: readonly LinePoint[], trackS: Meters): number {
  // Line points are few enough (a few thousand) for a straight scan.
  let best = 0
  for (let i = 1; i < points.length; i++) {
    if (Math.abs(points[i]!.trackS - trackS) < Math.abs(points[best]!.trackS - trackS)) best = i
  }
  return best
}

/**
 * The kerb for one handle, if the line is near the edge there.
 *
 * @param geometry - The track.
 * @param points - Line points.
 * @param handle - An entry, apex or exit handle.
 * @returns The kerb, or null when the line does not reach the edge at this handle.
 */
function kerbAt(geometry: TrackGeometry, points: readonly LinePoint[], handle: LineHandle): KerbSpan | null {
  // Step 1: the handle must sit near an edge.
  const side = handle.offsetM > 0 ? 1 : -1
  const centre = nearestIndex(points, handle.trackS)
  if (handle.offsetM === 0 || !nearEdge(geometry, points[centre]!, side)) return null
  // Step 2: grow both ways while the line stays near that edge, up to REACH_M from the handle.
  const within = (i: number) => Math.abs(points[i]!.trackS - handle.trackS) <= REACH_M && nearEdge(geometry, points[i]!, side)
  let from = centre
  let to = centre
  while (from > 0 && within(from - 1)) from--
  while (to < points.length - 1 && within(to + 1)) to++
  const fromS = points[from]!.trackS
  const toS = points[to]!.trackS
  if (handle.kind !== 'apex') return { fromS, toS, side, reachM: EDGE_KERB_M }
  // Step 3: apex kerbs stretch to three times that length about its middle, within the track.
  const middle = (fromS + toS) / 2
  const half = ((toS - fromS) * APEX_LENGTH_FACTOR) / 2
  return { fromS: Math.max(0, middle - half), toS: Math.min(geometry.totalLengthM, middle + half), side, reachM: APEX_KERB_M }
}

/**
 * Joins kerbs on the same edge that overlap, keeping the farther reach.
 *
 * @param spans - Kerbs, in any order.
 * @returns Non-overlapping kerbs, sorted by start.
 */
function mergeSpans(spans: readonly KerbSpan[]): KerbSpan[] {
  // Sort by start, then fold each kerb into the previous one when they touch on the same edge.
  const sorted = [...spans].sort((a, b) => a.fromS - b.fromS)
  const out: KerbSpan[] = []
  for (const span of sorted) {
    const overlapping = out.findLast((k) => k.side === span.side && k.toS >= span.fromS)
    if (!overlapping) {
      out.push(span)
      continue
    }
    out[out.indexOf(overlapping)] = { ...overlapping, toS: Math.max(overlapping.toS, span.toS), reachM: Math.max(overlapping.reachM, span.reachM) }
  }
  return out
}

/**
 * All kerbs for a track and its racing line (VIZ-6).
 *
 * @param geometry - The track.
 * @param line - The racing line.
 * @returns Kerb spans; empty when the line never comes close to an edge.
 */
export function kerbSpans(geometry: TrackGeometry, line: RacingLine): KerbSpan[] {
  // One candidate kerb per handle, then merge any that overlap.
  const spans = line.handles.map((h) => kerbAt(geometry, line.points, h)).filter((k): k is KerbSpan => k !== null)
  return mergeSpans(spans)
}
