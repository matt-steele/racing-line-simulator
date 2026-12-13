/**
 * The app shell: header with its menu, the track view with the outcomes strip
 * and, in track editor mode, the editor panel (M1, M2, PREF-5, SCORE-1).
 *
 * @module App
 */
import { useMemo } from 'react'
import { summarizeRun } from '@core/scoring'
import { TrackView } from '@render'
import { useDefaultLine, useScenarioStore, useSolvedRun, useTrackGeometry, useUiStore } from '@state'
import { AppMenu, EditorPanel, MapEditControls, OutcomesStrip, SavesPanel, TrackRotateControl, TrackSettings, UndoControls } from '@ui'

/**
 * Root component of the app.
 *
 * Wires the scenario store to the track view and builder panels. Geometry, the
 * default line and its solved run are derived from the store through the physics contracts.
 *
 * @returns The whole app.
 */
function App() {
  // Step 1: derive geometry, the default line, its solved run and the run's numbers from the current track.
  const geometry = useTrackGeometry()
  const line = useDefaultLine(geometry)
  const run = useSolvedRun(geometry, line)
  const summary = useMemo(() => summarizeRun(run), [run])
  // Step 2: selection and units for the view.
  const elements = useScenarioStore((s) => s.track.elements)
  const selectedId = useScenarioStore((s) => s.selectedId)
  const units = useScenarioStore((s) => s.units)
  const select = useScenarioStore((s) => s.select)
  const editorOn = useUiStore((s) => s.editorOn)
  const savesOpen = useUiStore((s) => s.savesOpen)
  const outcomesOpen = useUiStore((s) => s.outcomesOpen)
  const setOutcomesOpen = useUiStore((s) => s.setOutcomesOpen)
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
          run={run}
          selectedIndex={selectedIndex}
          units={units}
          onSelect={onSelect}
          overlay={(projection, pinView) => (
            <>
              <OutcomesStrip summary={summary} units={units} open={outcomesOpen} onOpenChange={setOutcomesOpen} />
              <UndoControls />
              {/* The gear stays in both modes; with editor mode off it holds only the units switch (PREF-1, PREF-5). */}
              <TrackSettings key={editorOn ? 'edit' : 'units'} unitsOnly={!editorOn} />
              {editorOn && (
                <>
                  <TrackRotateControl geometry={geometry} projection={projection} pinView={pinView} />
                  <MapEditControls geometry={geometry} projection={projection} />
                </>
              )}
            </>
          )}
        />
        {editorOn && <EditorPanel />}
        {savesOpen && <SavesPanel />}
      </main>
    </div>
  )
}

export default App
