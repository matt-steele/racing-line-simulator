/**
 * The user's changes to the racing line (LINE-3, LINE-5): moved default points and
 * points added by tapping the line. Pure helpers that the scenario store calls.
 *
 * @module state/line-edits
 */
import type { AddedPoint, HandleEdit } from '@core/line'
import type { PlanEdit, PlanMarker } from '@core/solver'

/** The line fields of the scenario state. */
export interface LineFields {
  /** The user's moves of the default entry, apex and exit points, by id. Empty means the default line. */
  readonly lineEdits: Readonly<Record<string, HandleEdit>>
  /** Points the user added by tapping the line, in any order. */
  readonly addedPoints: readonly AddedPoint[]
  /** The driver's pedal marker moves by brake zone id, as shifts from the default markers (INP-1 to INP-3). Empty means the default plan. */
  readonly planEdits: Readonly<Record<string, PlanEdit>>
}

/**
 * The id for the next added point: one more than the largest `u<number>` in use.
 *
 * @param points - The points already added.
 * @returns A new id, such as "u4".
 */
export function nextPointId(points: readonly AddedPoint[]): string {
  // Numbers only grow, so a deleted point's id is never handed out again in the same list.
  const used = points.map((p) => Number(/^u(\d+)$/.exec(p.id)?.[1] ?? 0))
  return `u${Math.max(0, ...used) + 1}`
}

/**
 * Adds a point to the line.
 *
 * @param line - Current line fields.
 * @param trackS - Centreline distance, metres.
 * @param offsetM - Offset from the centreline, metres.
 * @returns The new added points.
 */
export function withPoint(line: LineFields, trackS: number, offsetM: number): readonly AddedPoint[] {
  // New points go at the end; the line generator sorts them into driving order.
  return [...line.addedPoints, { id: nextPointId(line.addedPoints), trackS, offsetM }]
}

/**
 * Moves an added point.
 *
 * @param line - Current line fields.
 * @param point - The point's id and new place.
 * @returns The new added points; unchanged if there is no such point.
 */
export function withPointMoved(line: LineFields, point: AddedPoint): readonly AddedPoint[] {
  // Replace the matching point only.
  return line.addedPoints.map((p) => (p.id === point.id ? point : p))
}

/**
 * True when the line differs from the default: something moved or added.
 *
 * @param line - Current line fields.
 * @returns Whether reset has anything to undo.
 */
export const isEdited = (line: LineFields): boolean => Object.keys(line.lineEdits).length > 0 || line.addedPoints.length > 0

/**
 * Shifts one pedal marker of a brake zone (INP-1 to INP-3).
 *
 * @param line - Current line fields.
 * @param zoneId - The brake zone's id.
 * @param marker - Which marker.
 * @param shiftM - Its shift from the default place, metres along the line.
 * @returns The new pedal marker moves.
 */
export function withPedal(line: LineFields, zoneId: string, marker: PlanMarker, shiftM: number): LineFields['planEdits'] {
  // Keep the zone's other markers as they are.
  return { ...line.planEdits, [zoneId]: { ...line.planEdits[zoneId], [marker]: shiftM } }
}
