/**
 * The editor panel shown in track editor mode: the selected element's
 * attributes (PREF-5). Elements are added, selected and deleted on the map (PREF-6).
 *
 * @module ui/EditorPanel
 */
import { ElementEditor } from './ElementEditor'

/**
 * The editor panel.
 *
 * @returns The scrolling attributes pane.
 */
export function EditorPanel() {
  // One scrolling area; everything else lives on the map.
  return (
    <aside className="panel" aria-label="Track editor">
      <div className="pane-scroll">
        <ElementEditor />
      </div>
    </aside>
  )
}
