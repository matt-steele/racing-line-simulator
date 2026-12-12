/**
 * The Elements sub-menu: the element browser pinned on top, with the selected
 * element's attributes scrolling underneath (PREF-6).
 *
 * @module ui/ElementsPane
 */
import type { TrackGeometry } from '@core/geometry'
import { ElementEditor } from './ElementEditor'
import { SequencePanel } from './SequencePanel'

/**
 * The Elements pane.
 *
 * @param props - Current geometry, for each element's built length.
 * @param props.geometry - The track geometry.
 * @returns The pinned browser and the scrolling editor.
 */
export function ElementsPane({ geometry }: { geometry: TrackGeometry }) {
  // Two stacked areas: only the lower one scrolls.
  return (
    <>
      <div className="pane-pinned">
        <SequencePanel geometry={geometry} />
      </div>
      <div className="pane-scroll">
        <ElementEditor />
      </div>
    </>
  )
}
