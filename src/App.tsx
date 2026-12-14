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
import type { SolverResult, SolverSample } from '@core/solver'
import { TrackView, type BackgroundLayerData, type Projection } from '@render'
import { useBackgroundImage, useDefaultLine, useDriverRun, useRacingLine, useScenarioStore, useTrackGeometry, useUiStore, type DriverRun } from '@state'
import { AddInputMenu, AddLineMenu, BackgroundControl, CarPanel, CarSummary, EditorPanel, InputMarkers, LineHandles, MapEditControls, ModeHeader, OutcomesStrip, ReplayBar, SettingsPanel, TimeDelta, ToolPill, TrackRotateControl, TrackSettings, UndoControls, useAdjustmentDelta, useInputTap, useLineTap, VehicleIcon } from '@ui'

/** How far the ghost must stray from the planned line before it is drawn, metres (INP-4). */
const GHOST_SHOWN_M = 0.3

/** What the map overlay draws over. */
interface MapOverlayProps {
  /** The track. */
  readonly geometry: TrackGeometry
  /** The racing line. */
  readonly line: RacingLine
  /** The run's numbers for the outcomes strip. */
  readonly summary: RunSummary
  /** The fastest run, the ghost and the input ribbons. */
  readonly driver: DriverRun
  /** The run shown on the map, for the replay. */
  readonly run: SolverResult
  /** The view's projection (VIZ-9). */
  readonly projection: Projection
  /** Holds the view still while a gesture changes the track's bounds. */
  readonly pinView: () => void
}

/**
 * The driving tools with editor mode off: the Line / Inputs pill, then either the line's
 * points (LINE-3) or the brake and throttle ribbons (INP-1, INP-2).
 *
 * @param props - See {@link MapOverlayProps}.
 * @param props.geometry - The track.
 * @param props.line - The racing line.
 * @param props.driver - The fastest run, the ghost and the input ribbons.
 * @param props.run - The run shown, for the vehicle icon.
 * @param props.projection - The view's projection.
 * @returns The driving controls.
 */
function DrivingTools({ geometry, line, driver, run, projection }: Omit<MapOverlayProps, 'summary' | 'pinView'>) {
  // One tool at a time, so a finger on the line never grabs the wrong thing.
  const tool = useUiStore((s) => s.tool)
  return (
    <>
      <VehicleIcon run={run} projection={projection} />
      <ToolPill />
      {tool === 'line' && (
        <>
          <LineHandles geometry={geometry} line={line} projection={projection} />
          <AddLineMenu />
        </>
      )}
      {tool === 'inputs' && driver.inputs && (
        <>
          <InputMarkers line={line} plan={driver.inputs.plan} basePlan={driver.inputs.basePlan} projection={projection} />
          <AddInputMenu line={line} plan={driver.inputs.plan} />
        </>
      )}
    </>
  )
}

/**
 * Controls drawn over the map: outcomes, undo, and either the driving tools
 * (editor mode off) or the track's edit controls (editor mode on).
 *
 * @param props - See {@link MapOverlayProps}.
 * @param props.geometry - The track.
 * @param props.line - The racing line.
 * @param props.summary - The run's numbers.
 * @param props.driver - The fastest run, the ghost and the input ribbons.
 * @param props.run - The run shown on the map.
 * @param props.projection - The view's projection.
 * @param props.pinView - Holds the view still during a bounds-changing gesture.
 * @returns The overlay controls.
 */
function MapOverlay({ geometry, line, summary, driver, run, projection, pinView }: MapOverlayProps) {
  // Step 1: the modes and preferences the overlay follows.
  const editorOn = useUiStore((s) => s.editorOn)
  const tool = useUiStore((s) => s.tool)
  const units = useScenarioStore((s) => s.units)
  const outcomesOpen = useUiStore((s) => s.outcomesOpen)
  const setOutcomesOpen = useUiStore((s) => s.setOutcomesOpen)
  // Step 2: what the adjustment in progress does to the lap time; switching tool or mode is not one.
  const delta = useAdjustmentDelta(summary.totalTimeS, editorOn ? 'editor' : tool)
  // Step 3: the controls; reset puts back whatever the tool in use moves.
  return (
    <>
      <div className="hud">
        <OutcomesStrip summary={summary} units={units} open={outcomesOpen} onOpenChange={setOutcomesOpen} />
        {outcomesOpen && <CarSummary />}
        {delta && <TimeDelta deltaS={delta.deltaS} shown={delta.shown} />}
      </div>
      <UndoControls reset={editorOn ? undefined : tool} />
      {/* While editing, the gear holds the background image (TRK-13); units live in Settings and width presets on the Width slider. */}
      {editorOn && <TrackSettings bounds={geometry.bounds} />}
      {!editorOn && <DrivingTools {...{ geometry, line, driver, run, projection }} />}
      {editorOn && (
        <>
          <BackgroundControl projection={projection} />
          <TrackRotateControl geometry={geometry} projection={projection} pinView={pinView} />
          <MapEditControls geometry={geometry} projection={projection} />
        </>
      )}
    </>
  )
}

/**
 * What sits beside or below the map: the replay with editor mode off (SCORE-1), the editor pane with it on,
 * and the Vehicle editor or Settings sheet when open.
 *
 * @param props - The mode and the run.
 * @param props.editorOn - Whether track editor mode is on.
 * @param props.run - The run shown, for the replay.
 * @returns The panels.
 */
function BelowMap({ editorOn, run }: { editorOn: boolean; run: SolverResult }) {
  // The replay sits below the map, so the fitted track and the map's controls stay clear of it.
  const carOpen = useUiStore((s) => s.carOpen)
  const settingsOpen = useUiStore((s) => s.settingsOpen)
  return (
    <>
      {!editorOn && <ReplayBar run={run} />}
      {editorOn && <EditorPanel />}
      {carOpen && <CarPanel />}
      {settingsOpen && <SettingsPanel />}
    </>
  )
}

/**
 * What the map and the outcomes strip show. With the optimal inputs that is the fastest run along the
 * planned line. Once a ribbon is changed it is the ghost, with its time put on the same footing as the
 * fastest run: the fastest time plus what the changed ribbons lose (INP-4).
 *
 * @param driver - The runs from useDriverRun.
 * @returns The run to colour and score, and the ghost line's samples when the car strays from the line.
 */
function shownRuns(driver: DriverRun): { run: SolverResult; ghost?: readonly SolverSample[] } {
  // Unchanged ribbons hold the line, so the planned run stands.
  const inputs = driver.inputs
  if (!inputs?.edited) return { run: driver.fastest }
  const run = { ...inputs.ghost, totalTimeS: driver.fastest.totalTimeS + inputs.gapS }
  return { run, ...(inputs.ghost.maxDeviationM >= GHOST_SHOWN_M ? { ghost: inputs.ghost.samples } : {}) }
}

/**
 * The background image to draw under the track, once its pixels have loaded (TRK-13).
 *
 * @returns The image and its placement, or undefined for none, hidden or still loading.
 */
function useBackdrop(): BackgroundLayerData | undefined {
  // The scenario holds the placement; the pixels come from storage by asset id.
  const background = useScenarioStore((s) => s.background)
  const href = useBackgroundImage(background?.assetId ?? null)
  return background && href && !background.hidden ? { ...background, href } : undefined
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
  // Step 1: derive geometry, the line, the runs and the run's numbers from the current track.
  const geometry = useTrackGeometry()
  const line = useRacingLine(geometry)
  const kerbLine = useDefaultLine(geometry)
  const editorOn = useUiStore((s) => s.editorOn)
  const tool = useUiStore((s) => s.tool)
  const driver = useDriverRun(geometry, line, !editorOn && tool === 'inputs')
  const { run, ghost } = useMemo(() => shownRuns(driver), [driver])
  const summary = useMemo(() => summarizeRun(run), [run])
  // Step 2: selection and units for the view.
  const elements = useScenarioStore((s) => s.track.elements)
  const selectedId = useScenarioStore((s) => s.selectedId)
  const units = useScenarioStore((s) => s.units)
  const select = useScenarioStore((s) => s.select)
  const background = useBackdrop()
  // Step 3: with editor mode off, the map shows no selection and taps do nothing.
  const selectedIndex = editorOn ? elements.findIndex((e) => e.id === selectedId) : -1
  const onSelect = (i: number) => editorOn && select(elements[i]?.id ?? null)
  // Step 4: with editor mode off, a tap on the line adds a placement point there (LINE-3), or a throttle ribbon with the Inputs tool.
  const lineTap = useLineTap(geometry, line, !editorOn && tool === 'line')
  const inputTap = useInputTap(line, !editorOn && tool === 'inputs' ? (driver.inputs?.plan ?? null) : null)
  const onTap = (at: { x: number; y: number }, projection: Projection) => (lineTap(at, projection), inputTap(at, projection))
  return (
    <div className="app">
      {/* The header says which mode the app is in and how to leave it (PREF-5). */}
      <header className={editorOn ? 'app-header app-header-editing' : 'app-header'}>
        <ModeHeader />
      </header>
      <main className={editorOn ? 'app-main app-main-editing' : 'app-main app-main-full'}>
        <TrackView
          geometry={geometry}
          line={line}
          kerbLine={kerbLine}
          run={run}
          ghost={editorOn ? undefined : ghost}
          selectedIndex={selectedIndex}
          units={units}
          onSelect={onSelect}
          onTap={onTap}
          showHandles={false}
          background={background}
          overlay={(projection, pinView) => <MapOverlay {...{ geometry, line, summary, driver, run, projection, pinView }} />}
        />
        <BelowMap editorOn={editorOn} run={run} />
      </main>
    </div>
  )
}

export default App
