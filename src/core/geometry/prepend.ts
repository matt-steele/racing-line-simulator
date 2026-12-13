/**
 * Placing an element in front of the track's first one, so a track can be built
 * backwards without moving the existing pieces (TRK-1, PREF-6).
 *
 * @module core/geometry/prepend
 */
import type { Pose } from './contract'
import { buildElementTable } from './element-table'
import type { TrackElementSpec } from './spec'

/** Where a track starts when its spec names no start: the origin, heading east. */
export const TRACK_ORIGIN: Pose = { x: 0, y: 0, heading: 0 }

/**
 * The start pose an element needs so that it ends exactly at a given pose.
 *
 * @param element - The element to place in front.
 * @param end - Where it must end: the current start of the track.
 * @returns The pose the element (and so the whole track) must start at.
 */
export function startBefore(element: TrackElementSpec, end: Pose): Pose {
  // Step 1: build the element from the origin to see how it moves and turns.
  const table = buildElementTable(element, TRACK_ORIGIN)
  const dx = table.x[table.steps]!
  const dy = table.y[table.steps]!
  const turn = table.heading[table.steps]!
  // Step 2: the start heading is the end heading less the turn; rotate the offset into it and step back.
  const heading = end.heading - turn
  const cos = Math.cos(heading)
  const sin = Math.sin(heading)
  return { x: end.x - (dx * cos - dy * sin), y: end.y - (dx * sin + dy * cos), heading }
}
