/**
 * The editor panel shown in track editor mode: the element browser pinned on
 * top, with the selected element's attributes scrolling underneath (PREF-5, PREF-6).
 *
 * @module ui/EditorPanel
 */
import type { TrackGeometry } from '@core/geometry'
import { ElementEditor } from './ElementEditor'
import { SequencePanel } from './SequencePanel'

/**
 * The editor panel.
 *
 * @param props - Current geometry, for each element's built length.
 * @param props.geometry - The track geometry.
 * @returns The pinned browser and the scrolling attributes.
 */
export function EditorPanel({ geometry }: { geometry: TrackGeometry }) {
  // Two stacked areas: only the lower one scrolls.
  return (
    <aside className="panel" aria-label="Track editor">
      <div className="pane-pinned">
        <SequencePanel geometry={geometry} />
      </div>
      <div className="pane-scroll">
        <ElementEditor />
      </div>
    </aside>
  )
}
