/**
 * The app shell: header with its menu, the track view with the outcomes strip
 * and, in track editor mode, the editor panel (M1, M2, PREF-5, SCORE-1).
 *
 * @module App
 */
import { useMemo } from 'react'
import type { TrackGeometry } from '@core/geometry'
import type { RacingLine } from '@core/line'
import { summarizeRun, type RunSummary } from '@core/scoring'
import { TrackView, type Projection } from '@render'
import { useDefaultLine, useRacingLine, useScenarioStore, useSolvedRun, useTrackGeometry, useUiStore } from '@state'
import { AppMenu, EditorPanel, LineHandles, MapEditControls, OutcomesStrip, SavesPanel, TrackRotateControl, TrackSettings, UndoControls, useLineTap } from '@ui'

/** What the map overlay draws over. */
interface MapOverlayProps {
  /** The track. */
  readonly geometry: TrackGeometry
  /** The racing line. */
  readonly line: RacingLine
  /** The run's numbers for the outcomes strip. */
  readonly summary: RunSummary
  /** The view's projection (VIZ-9). */
  readonly projection: Projection
  /** Holds the view still while a gesture changes the track's bounds. */
  readonly pinView: () => void
}

/**
 * Controls drawn over the map: outcomes, undo, the gear, and either the line's points
 * (editor mode off) or the track's edit controls (editor mode on).
 *
 * @param props - See {@link MapOverlayProps}.
 * @param props.geometry - The track.
 * @param props.line - The racing line.
 * @param props.summary - The run's numbers.
 * @param props.projection - The view's projection.
 * @param props.pinView - Holds the view still during a bounds-changing gesture.
 * @returns The overlay controls.
 */
function MapOverlay({ geometry, line, summary, projection, pinView }: MapOverlayProps) {
  // Step 1: the modes and preferences the overlay follows.
  const editorOn = useUiStore((s) => s.editorOn)
  const units = useScenarioStore((s) => s.units)
  const outcomesOpen = useUiStore((s) => s.outcomesOpen)
  const setOutcomesOpen = useUiStore((s) => s.setOutcomesOpen)
  // Step 2: the controls; the line's points show only with editor mode off (LINE-3).
  return (
    <>
      <OutcomesStrip summary={summary} units={units} open={outcomesOpen} onOpenChange={setOutcomesOpen} />
      <UndoControls showReset={!editorOn} />
      {/* The gear stays in both modes; with editor mode off it holds only the units switch (PREF-1, PREF-5). */}
      <TrackSettings key={editorOn ? 'edit' : 'units'} unitsOnly={!editorOn} />
      {!editorOn && <LineHandles geometry={geometry} line={line} projection={projection} />}
      {editorOn && (
        <>
          <TrackRotateControl geometry={geometry} projection={projection} pinView={pinView} />
          <MapEditControls geometry={geometry} projection={projection} />
        </>
      )}
    </>
  )
}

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
  const line = useRacingLine(geometry)
  const kerbLine = useDefaultLine(geometry)
  const run = useSolvedRun(geometry, line)
  const summary = useMemo(() => summarizeRun(run), [run])
  // Step 2: selection and units for the view.
  const elements = useScenarioStore((s) => s.track.elements)
  const selectedId = useScenarioStore((s) => s.selectedId)
  const units = useScenarioStore((s) => s.units)
  const select = useScenarioStore((s) => s.select)
  const editorOn = useUiStore((s) => s.editorOn)
  const savesOpen = useUiStore((s) => s.savesOpen)
  // Step 3: with editor mode off, the map shows no selection and taps do nothing.
  const selectedIndex = editorOn ? elements.findIndex((e) => e.id === selectedId) : -1
  const onSelect = (i: number) => editorOn && select(elements[i]?.id ?? null)
  // Step 4: with editor mode off, a tap on the line adds a placement point there (LINE-3).
  const onTap = useLineTap(geometry, line, !editorOn)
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
          kerbLine={kerbLine}
          run={run}
          selectedIndex={selectedIndex}
          units={units}
          onSelect={onSelect}
          onTap={onTap}
          showHandles={false}
          overlay={(projection, pinView) => <MapOverlay {...{ geometry, line, summary, projection, pinView }} />}
        />
        {editorOn && <EditorPanel />}
        {savesOpen && <SavesPanel />}
      </main>
    </div>
  )
}

export default App
