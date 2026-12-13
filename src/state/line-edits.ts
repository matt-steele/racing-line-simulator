/**
 * The user's changes to the racing line (LINE-3, LINE-5): moved default points and
 * points added by tapping the line. Pure helpers that the scenario store calls.
 *
 * @module state/line-edits
 */
import type { AddedPoint, HandleEdit } from '@core/line'

/** A new point's place and kind, without its id. */
export type NewPoint = Omit<AddedPoint, 'id'>
import type { AddedRibbon, RibbonEdit } from '@core/solver'

/** The line fields of the scenario state. */
export interface LineFields {
  /** The user's moves of the default entry, apex and exit points, by id. Empty means the default line. */
  readonly lineEdits: Readonly<Record<string, HandleEdit>>
  /** Points the user added by tapping the line, in any order. */
  readonly addedPoints: readonly AddedPoint[]
  /** The driver's pedal marker moves by brake zone id, as shifts from the default markers (INP-1 to INP-3). Empty means the default plan. */
  readonly inputEdits: Readonly<Record<string, RibbonEdit>>
  /** Read-only info markers, which show the run's telemetry and change nothing (SCORE-1; Matt, Dec 13). */
  readonly infoMarkers: readonly InfoMarker[]
}

/** A read-only info marker on the resolved line (SCORE-1; Matt, Dec 13). */
export interface InfoMarker {
  /** Stable id, such as "i2". */
  readonly id: string
  /** Distance along the line, metres. */
  readonly s: number
}

/**
 * The id for the next info marker: one more than the largest `i<number>` in use.
 *
 * @param markers - The markers already placed.
 * @returns A new id, such as "i3".
 */
export function nextInfoId(markers: readonly InfoMarker[]): string {
  // Numbers only grow, like added points' ids.
  const used = markers.map((m) => Number(/^i(\d+)$/.exec(m.id)?.[1] ?? 0))
  return `i${Math.max(0, ...used) + 1}`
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
 * @param point - Its centreline distance and offset, metres, and the kind it was added as.
 * @returns The new added points, the new one last.
 */
export function withPoint(line: LineFields, point: NewPoint): readonly AddedPoint[] {
  // New points go at the end; the line generator sorts them into driving order.
  return [...line.addedPoints, { id: nextPointId(line.addedPoints), ...point }]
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
 * Changes one brake or throttle ribbon (INP-1, INP-2).
 *
 * @param line - Current line fields.
 * @param id - The ribbon's id.
 * @param patch - The fields to change: point shifts in metres, pedal values 0 to 100.
 * @returns The new ribbon changes.
 */
export function withRibbonEdit(line: LineFields, id: string, patch: RibbonEdit): LineFields['inputEdits'] {
  // Keep the ribbon's other fields as they are.
  return { ...line.inputEdits, [id]: { ...line.inputEdits[id], ...patch } }
}

/**
 * Adds a ribbon where the user tapped the line (Matt, Dec 13).
 *
 * @param line - Current line fields.
 * @param ribbon - The new ribbon's kind, place and values.
 * @returns The new ribbon changes and the new ribbon's id, such as "x2".
 */
export function withRibbonAdded(line: LineFields, ribbon: AddedRibbon): { inputEdits: LineFields['inputEdits']; id: string } {
  // One more than the largest x-number in use, so ids never clash with the defaults' b and t ids.
  const used = Object.keys(line.inputEdits).map((k) => Number(/^x(\d+)$/.exec(k)?.[1] ?? 0))
  const id = `x${Math.max(0, ...used) + 1}`
  return { inputEdits: { ...line.inputEdits, [id]: { added: ribbon } }, id }
}

/**
 * Removes a ribbon: an added one goes for good, a default one is marked removed so reset and undo can bring it back.
 *
 * @param line - Current line fields.
 * @param id - The ribbon's id.
 * @returns The new ribbon changes.
 */
export function withRibbonRemoved(line: LineFields, id: string): LineFields['inputEdits'] {
  // Drop an added ribbon's entry; mark a default one.
  const { [id]: edit, ...rest } = line.inputEdits
  return edit?.added ? rest : { ...rest, [id]: { ...edit, removed: true } }
}
