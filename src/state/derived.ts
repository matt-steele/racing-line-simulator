/**
 * Hooks that derive geometry, the racing line and its solved run from the store,
 * through the physics contracts only (NFR-12).
 *
 * @module state/derived
 */
import { useDeferredValue, useMemo } from 'react'
import { arcIntegratorGeometry, type TrackGeometry } from '@core/geometry'
import { widestArcLine, type RacingLine } from '@core/line'
import { applyInputEdits, defaultInputs, driverCap, ghostRun, ghostTime, plannerCar, prepareGhost, quasiSteadySolver, withAddedRibbons, type GhostRun, type InputPlan, type SolverResult } from '@core/solver'
import { buildVehicle, type VehicleParams } from '@core/vehicle'
import { useScenarioStore } from './scenario-store'

/** Gap kept between the car's side and the track edge, in metres. */
const EDGE_GAP_M = 0.1

/**
 * How far the line's centre must stay from each track edge: half the car's width plus a small gap.
 *
 * @param car - The car; the one in the store when left out.
 * @returns The margin, metres.
 */
export const lineEdgeMarginM = (car: VehicleParams = buildVehicle(useScenarioStore.getState().car)): number => car.widthM / 2 + EDGE_GAP_M

/**
 * The car to simulate: the chosen type with the user's sliders applied (CAR-1, CAR-2), rebuilt only when they change.
 *
 * @returns The car's parameters.
 */
export function useVehicle(): VehicleParams {
  // The choice is plain data; building it is cheap but memoised so the runs below keep their inputs.
  const car = useScenarioStore((s) => s.car)
  return useMemo(() => buildVehicle(car), [car])
}

/**
 * Track geometry for the current track, recomputed only when the track changes.
 *
 * @returns The geometry.
 */
export function useTrackGeometry(): TrackGeometry {
  // Read the track spec and rebuild geometry when it changes.
  const track = useScenarioStore((s) => s.track)
  return useMemo(() => arcIntegratorGeometry.compute(track), [track])
}

/**
 * The racing line for the current track: the default widest-arc line (LINE-1) bent through
 * any points the user has moved or added (LINE-3); the solver finds the path through them. The car's width sets the edge margin.
 *
 * @param geometry - Geometry from {@link useTrackGeometry}.
 * @returns The racing line.
 */
export function useRacingLine(geometry: TrackGeometry): RacingLine {
  // Margin = half the car's width plus a small gap, so the car's side stays on the track.
  const edits = useScenarioStore((s) => s.lineEdits)
  const added = useScenarioStore((s) => s.addedPoints)
  const margin = lineEdgeMarginM(useVehicle())
  return useMemo(() => widestArcLine.compute({ geometry, edgeMarginM: margin, edits, added }), [geometry, edits, added, margin])
}

/**
 * The default line for the current track, ignoring the user's points. Kerbs are placed from it,
 * so they stay fixed to the track while the user moves the line (VIZ-6).
 *
 * @param geometry - Geometry from {@link useTrackGeometry}.
 * @returns The default line.
 */
export function useDefaultLine(geometry: TrackGeometry): RacingLine {
  // Same margin as the racing line, no edits; recomputed only when the track or the car's width changes.
  const margin = lineEdgeMarginM(useVehicle())
  return useMemo(() => widestArcLine.compute({ geometry, edgeMarginM: margin }), [geometry, margin])
}

/**
 * The fastest run along a line for the chosen car (SIM-1), recomputed only when the line or the car changes.
 *
 * @param geometry - Geometry from {@link useTrackGeometry}, for the track conditions under the line (SIM-6).
 * @param line - Line from {@link useRacingLine}.
 * @returns Speed, time and every other channel along the line.
 */
export function useSolvedRun(geometry: TrackGeometry, line: RacingLine): SolverResult {
  // A circuit is a closed lap; any other track a flying start and free finish (SIM-8, TRK-12). The solver is pure, so memoising is safe.
  const vehicle = useVehicle()
  const boundary = geometry.closed ? 'closedLap' : 'flyingStartFreeFinish'
  return useMemo(() => quasiSteadySolver.compute({ line, track: geometry, vehicle, boundary }), [geometry, line, vehicle, boundary])
}

/** The ghost and the ribbons it drives, worked out only while the inputs are in play. */
export interface InputRun {
  /** Where the user's brake and throttle ribbons actually take the car (INP-4). */
  readonly ghost: GhostRun
  /** Seconds the user's ribbons lose against the optimal default ribbons, both driven by the ghost (INP-4). */
  readonly gapS: number
  /** The ribbons driven: the defaults with the user's changes applied (INP-1, INP-2). */
  readonly plan: InputPlan
  /** The optimal default ribbons (INP-5) plus any the user added, before any shift: what the sliders measure from. */
  readonly basePlan: InputPlan
  /** True when the user has changed any ribbon. */
  readonly edited: boolean
}

/** The runs the map shows: the planned line's fastest run, and the ghost driving the user's inputs. */
export interface DriverRun {
  /** The fastest run along the planned line, assuming optimal inputs (SIM-1). */
  readonly fastest: SolverResult
  /** The ghost and the ribbons; null while the inputs are not in play, which keeps line drags quick. */
  readonly inputs: InputRun | null
}

/**
 * The fastest run and, while the inputs are in play, the default ribbons and the ghost. The
 * defaults are rebuilt only when the line changes, and in the background; while only the inputs
 * change, only the ghost reruns.
 *
 * @param geometry - Geometry from {@link useTrackGeometry}.
 * @param line - Line from {@link useRacingLine}.
 * @param inPlay - True when the Inputs tool is open; the ghost also runs whenever a ribbon has been changed.
 * @returns The runs and the ribbons.
 */
export function useDriverRun(geometry: TrackGeometry, line: RacingLine, inPlay: boolean): DriverRun {
  // Step 1: the default ribbons follow the line a moment behind (React renders them when it is idle),
  // so moving a point stays smooth while they are worked out again; until then the old ones are driven.
  const fastest = useSolvedRun(geometry, line)
  const edits = useScenarioStore((s) => s.inputEdits)
  const edited = Object.keys(edits).length > 0
  const needed = inPlay || edited
  const vehicle = useVehicle()
  // The defaults are planned on the run of a driver who keeps some grip in hand (Matt, Dec 14): a sensible lap, not the limit.
  const boundary = geometry.closed ? 'closedLap' : 'flyingStartFreeFinish'
  const planned = useMemo(() => (needed ? quasiSteadySolver.compute({ line, track: geometry, vehicle: plannerCar(vehicle), boundary }) : null), [needed, line, geometry, vehicle, boundary])
  const now = useMemo(() => ({ geometry, line, planned, vehicle }), [geometry, line, planned, vehicle])
  const settled = useDeferredValue(now)
  const defaultPlan = useMemo(() => (settled.planned ? defaultInputs(prepareGhost(settled.line, settled.geometry, settled.vehicle), settled.planned) : null), [settled])
  // Step 2: per line: the ghost setup and the default ribbons' time on it.
  const base = useMemo(() => {
    if (!defaultPlan || !planned) return null
    const setup = prepareGhost(line, geometry, vehicle)
    const startSpeed = planned.samples[0]?.speed ?? 0
    // The default time drives every ribbon the way untouched ribbons are driven: no faster than the planned run.
    return { setup, defaultPlan, planned, startSpeed, optimalTimeS: ghostTime(setup, defaultPlan, startSpeed, driverCap(setup, defaultPlan, {}, planned)) }
  }, [geometry, line, planned, defaultPlan, vehicle])
  // Step 3: per change of inputs: the ghost with the user's ribbons.
  return useMemo(() => {
    if (!base) return { fastest, inputs: null }
    const plan = applyInputEdits(base.defaultPlan, edits)
    const ghost = ghostRun(base.setup, plan, base.startSpeed, driverCap(base.setup, base.defaultPlan, edits, base.planned))
    return { fastest, inputs: { ghost, gapS: ghost.totalTimeS - base.optimalTimeS, plan, basePlan: withAddedRibbons(base.defaultPlan, edits), edited } }
  }, [base, edits, edited, fastest])
}
