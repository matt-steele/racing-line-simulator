/**
 * The app shell: header with its menu, the track view and, in track editor
 * mode, the editor panel (M1, PREF-5).
 *
 * @module App
 */
import { TrackView } from '@render'
import { useDefaultLine, useScenarioStore, useTrackGeometry, useUiStore } from '@state'
import { AppMenu, EditorPanel, MapEditControls, TrackSettings } from '@ui'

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
  const editorOn = useUiStore((s) => s.editorOn)
  // Step 3: with editor mode off, the map shows no selection and taps do nothing.
  const selectedIndex = editorOn ? elements.findIndex((e) => e.id === selectedId) : -1
  const onSelect = (i: number) => editorOn && select(elements[i]?.id ?? null)
  return (
    <div className="app">
      <header className="app-header">
        <img src="/favicon.svg" width="32" height="32" alt="" />
        <h1>Racing Line Simulator</h1>
        <AppMenu />
      </header>
      <main className={editorOn ? 'app-main' : 'app-main app-main-full'}>
        <TrackView
          geometry={geometry}
          line={line}
          selectedIndex={selectedIndex}
          units={units}
          onSelect={onSelect}
          overlay={(view) =>
            editorOn && (
              <>
                <MapEditControls geometry={geometry} view={view} />
                <TrackSettings />
              </>
            )
          }
        />
        {editorOn && <EditorPanel />}
      </main>
    </div>
  )
}

export default App
