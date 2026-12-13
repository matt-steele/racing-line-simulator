/**
 * The planned line on the solver grid with what the ghost car needs beside it: the line's
 * heading, how far it sits from the centreline, and the track's half width there (INP-4).
 *
 * @module core/solver/ghost-track
 */
import { trackAt, type TrackGeometry } from '@core/geometry'
import type { LinePoint, RacingLine } from '@core/line'
import { wrapAngle } from '@core/units'
import { resampleLine, type SolverGrid } from './resample'

/** The solver grid plus the line's heading, offset and the track's half width at each sample. */
export interface GhostTrack extends SolverGrid {
  /** Direction of the planned line, radians. */
  readonly heading: Float64Array
  /** The planned line's offset from the centreline, metres; positive is left. */
  readonly lineOffset: Float64Array
  /** Half the track's width under the sample, metres. */
  readonly halfWidth: Float64Array
}

/**
 * Builds the ghost's track: the solver grid, then the line's heading and offset and the
 * track's half width, interpolated between line points.
 *
 * @param line - The planned line.
 * @param track - The sampled track under it.
 * @returns The grid with the extra channels.
 */
export function ghostTrack(line: RacingLine, track: TrackGeometry): GhostTrack {
  // Step 1: the shared solver grid.
  const grid = resampleLine(line, track)
  const n = grid.s.length
  const heading = new Float64Array(n)
  const lineOffset = new Float64Array(n)
  const halfWidth = new Float64Array(n)
  // Step 2: walk the line points once, as the grid did.
  const points = line.points
  let j = 0
  for (let i = 0; i < n; i++) {
    const s = grid.s[i]!
    while (j < points.length - 2 && points[j + 1]!.s < s) j++
    const a: LinePoint = points[j]!
    const b: LinePoint = points[Math.min(j + 1, points.length - 1)]!
    const span = b.s - a.s
    const f = span > 0 ? Math.min(1, Math.max(0, (s - a.s) / span)) : 0
    // Headings blend the short way round.
    heading[i] = a.heading + wrapAngle(b.heading - a.heading) * f
    lineOffset[i] = a.offsetM + (b.offsetM - a.offsetM) * f
    halfWidth[i] = trackAt(track, a.trackS + (b.trackS - a.trackS) * f).halfWidthM
  }
  return { ...grid, heading, lineOffset, halfWidth }
}
