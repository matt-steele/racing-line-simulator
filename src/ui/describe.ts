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
  // Corners: angle, direction and corner speed. Chicanes: order and restriction.
  if (spec.kind === 'corner') return `${Math.round(spec.turnDeg)}° ${spec.direction}, ${speedLabel(spec.tightness).toLowerCase()}`
  if (spec.kind === 'chicane') return `${spec.direction}, ${spec.restriction}`
  return ''
}

/**
 * Plain-words name for a point on the corner speed slider (TRK-4).
 *
 * @param tightness - 0 fast to 1 hairpin.
 * @returns For example "Fast", "Medium" or "Hairpin".
 */
export function speedLabel(tightness: number): string {
  // Five even bands across the slider.
  const names = ['Fast', 'Medium-fast', 'Medium', 'Tight', 'Hairpin'] as const
  const band = Math.min(names.length - 1, Math.max(0, Math.floor(tightness * names.length)))
  return names[band]!
}

/**
 * Plain-words name for a point on a -1 to 1 change slider (TRK-4).
 *
 * @param change - -1 to 1; 0 is the middle.
 * @param words - Words for the negative end, the middle and the positive end.
 * @param words.down - Word for the negative end, for example "Decreasing".
 * @param words.middle - Word for the middle, for example "Constant".
 * @param words.up - Word for the positive end, for example "Increasing".
 * @returns For example "Constant", "Slightly decreasing" or "Increasing".
 */
export function changeLabel(change: number, words: { down: string; middle: string; up: string }): string {
  // Middle, then "slightly" for the inner half of each side, then the plain word.
  const size = Math.abs(change)
  if (size < 0.01) return words.middle
  const word = change < 0 ? words.down : words.up
  return size < 0.5 ? `Slightly ${word.toLowerCase()}` : word
}
