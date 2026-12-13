/**
 * Creates new track elements with friendly defaults for the builder (TRK-1).
 *
 * @module state/element-factory
 */
import { CHICANE_RESTRICTION, DEFAULT_TIGHTNESS, type TrackElementKind, type TrackElementSpec } from '@core/geometry'

/**
 * Makes a new element of a kind.
 *
 * @param kind - Straight, corner or chicane.
 * @param id - Unique id for the element.
 * @param widthM - Track width in metres, usually the exit width of the element before it (TRK-8).
 * @returns The new element, with its length left dynamic (TRK-3).
 */
export function createElement(kind: TrackElementKind, id: string, widthM: number): TrackElementSpec {
  // Corners start as a medium 120° right-hander; chicanes as a medium left-right.
  if (kind === 'corner') {
    return {
      id,
      kind,
      widthM,
      direction: 'right',
      tightness: DEFAULT_TIGHTNESS,
      turnDeg: 120,
      radiusChange: 0,
      widthChange: 0,
      apexType: 'single',
    }
  }
  if (kind === 'chicane') return { id, kind, widthM, direction: 'left-right', restriction: CHICANE_RESTRICTION.medium }
  return { id, kind, widthM }
}
