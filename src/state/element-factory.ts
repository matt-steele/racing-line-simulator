/**
 * Creates new track elements with friendly defaults for the builder (TRK-1).
 *
 * @module state/element-factory
 */
import type { TrackElementKind, TrackElementSpec } from '@core/geometry'

/**
 * Makes a new element of a kind.
 *
 * @param kind - Straight, corner or chicane.
 * @param id - Unique id for the element.
 * @param widthM - Track width in metres, usually the previous element's width so the track stays even.
 * @returns The new element, with its length left dynamic (TRK-3).
 */
export function createElement(kind: TrackElementKind, id: string, widthM: number): TrackElementSpec {
  // Corners start as a medium 90° right-hander; chicanes as a medium left-right.
  if (kind === 'corner') {
    return {
      id,
      kind,
      widthM,
      direction: 'right',
      speedClass: 'medium',
      turnDeg: 90,
      radiusProgression: 'constant',
      widthProfile: 'constant',
      apexType: 'single',
    }
  }
  if (kind === 'chicane') return { id, kind, widthM, direction: 'left-right', restriction: 'medium' }
  return { id, kind, widthM }
}
