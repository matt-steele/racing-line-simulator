/**
 * The app shell: header, track view and builder panel (M1).
 *
 * @module App
 */
import { TrackView } from '@render'
import { useDefaultLine, useScenarioStore, useTrackGeometry } from '@state'
import { ElementEditor, SequencePanel, UnitsToggle } from '@ui'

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
  const selectedIndex = elements.findIndex((e) => e.id === selectedId)
  return (
    <div className="app">
      <header className="app-header">
        <img src="/favicon.svg" width="32" height="32" alt="" />
        <h1>Racing Line Simulator</h1>
        <UnitsToggle />
      </header>
      <main className="app-main">
        <TrackView geometry={geometry} line={line} selectedIndex={selectedIndex} units={units} onSelect={(i) => select(elements[i]?.id ?? null)} />
        <aside className="panel">
          <SequencePanel geometry={geometry} />
          <ElementEditor />
          <p className="build">
            Build: {__BUILD_BRANCH__} @ {__BUILD_COMMIT__}
          </p>
        </aside>
      </main>
    </div>
  )
}

export default App
