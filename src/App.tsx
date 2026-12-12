/**
 * The app shell: header, track view and editor panel (M1, PREF-5).
 *
 * @module App
 */
import { TrackView } from '@render'
import { useDefaultLine, useScenarioStore, useTrackGeometry, useUiStore } from '@state'
import { EditorPanel } from '@ui'

/**
 * Root component of the app.
 *
 * Wires the scenario store to the track view and builder panels. Geometry and
 * the default line are derived from the store through the physics contracts.
 *
 * @returns The whole app.
 */
function App() {
  // Step 1: derive geometry and the default line from the current track.
  const geometry = useTrackGeometry()
  const line = useDefaultLine(geometry)
  // Step 2: selection and units for the view.
  const elements = useScenarioStore((s) => s.track.elements)
  const selectedId = useScenarioStore((s) => s.selectedId)
  const units = useScenarioStore((s) => s.units)
  const select = useScenarioStore((s) => s.select)
  const paneOpen = useUiStore((s) => s.paneOpen)
  const selectedIndex = elements.findIndex((e) => e.id === selectedId)
  return (
    <div className="app">
      <header className="app-header">
        <img src="/favicon.svg" width="32" height="32" alt="" />
        <h1>Racing Line Simulator</h1>
      </header>
      <main className={paneOpen ? 'app-main' : 'app-main app-main-collapsed'}>
        <TrackView geometry={geometry} line={line} selectedIndex={selectedIndex} units={units} onSelect={(i) => select(elements[i]?.id ?? null)} />
        <EditorPanel geometry={geometry} />
      </main>
    </div>
  )
}

export default App
