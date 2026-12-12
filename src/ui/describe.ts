/**
 * Short, friendly descriptions of track elements for the sequence strip and editor.
 *
 * @module ui/describe
 */
import type { TrackElementSpec } from '@core/geometry'

/** Display names for each element kind. */
export const KIND_LABELS: Readonly<Record<TrackElementSpec['kind'], string>> = {
  straight: 'Straight',
  corner: 'Corner',
  chicane: 'Chicane',
}

/**
 * One-line summary of an element's shape, for example "90° right, medium".
 *
 * @param spec - The element.
 * @returns The summary; straights have an empty summary.
 */
export function describeShape(spec: TrackElementSpec): string {
  // Corners: angle, direction and speed class. Chicanes: order and restriction.
  if (spec.kind === 'corner') return `${Math.round(spec.turnDeg)}° ${spec.direction}, ${spec.speedClass}`
  if (spec.kind === 'chicane') return `${spec.direction}, ${spec.restriction}`
  return ''
}
