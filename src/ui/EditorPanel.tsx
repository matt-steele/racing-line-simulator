/**
 * The editor panel: toolbar plus the open sub-menu (PREF-5).
 *
 * @module ui/EditorPanel
 */
import type { TrackGeometry } from '@core/geometry'
import { useUiStore } from '@state'
import { ElementsPane } from './ElementsPane'
import { MenuBar } from './MenuBar'
import { TrackPane } from './TrackPane'

/**
 * The editor panel.
 *
 * @param props - Current geometry, passed to the Elements pane.
 * @param props.geometry - The track geometry.
 * @returns The toolbar and, when the pane is open, the chosen sub-menu.
 */
export function EditorPanel({ geometry }: { geometry: TrackGeometry }) {
  // Only one sub-menu shows at a time; a closed pane shows just the toolbar.
  const tab = useUiStore((s) => s.tab)
  const paneOpen = useUiStore((s) => s.paneOpen)
  return (
    <aside className="panel">
      <MenuBar />
      {paneOpen && (
        <div id="editor-pane" className="pane" role="tabpanel" aria-labelledby={`tab-${tab}`}>
          {tab === 'track' ? <TrackPane /> : <ElementsPane geometry={geometry} />}
        </div>
      )}
    </aside>
  )
}
