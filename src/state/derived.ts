/**
 * Hooks that derive geometry, the racing line and its solved run from the store,
 * through the physics contracts only (NFR-12).
 *
 * @module state/derived
 */
import { useMemo } from 'react'
import { arcIntegratorGeometry, type TrackGeometry } from '@core/geometry'
import { widestArcLine, type RacingLine } from '@core/line'
import { quasiSteadySolver, type SolverResult } from '@core/solver'
import { getVehiclePreset } from '@core/vehicle'
import { useScenarioStore } from './scenario-store'

/** Gap kept between the car's side and the track edge, in metres. */
const EDGE_GAP_M = 0.1

/**
 * How far the line's centre must stay from each track edge: half the kart's width plus a small gap.
 *
 * @returns The margin, metres.
 */
export const lineEdgeMarginM = (): number => getVehiclePreset('kart').widthM / 2 + EDGE_GAP_M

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
 * any points the user has moved or added (LINE-3); the solver finds the path through them. A kart is the only car until M6.
 *
 * @param geometry - Geometry from {@link useTrackGeometry}.
 * @returns The racing line.
 */
export function useRacingLine(geometry: TrackGeometry): RacingLine {
  // Margin = half the kart's width plus a small gap, so the kart's side stays on the track.
  const edits = useScenarioStore((s) => s.lineEdits)
  const added = useScenarioStore((s) => s.addedPoints)
  return useMemo(() => {
    return widestArcLine.compute({ geometry, edgeMarginM: lineEdgeMarginM(), edits, added })
  }, [geometry, edits, added])
}

/**
 * The default line for the current track, ignoring the user's points. Kerbs are placed from it,
 * so they stay fixed to the track while the user moves the line (VIZ-6).
 *
 * @param geometry - Geometry from {@link useTrackGeometry}.
 * @returns The default line.
 */
export function useDefaultLine(geometry: TrackGeometry): RacingLine {
  // Same margin as the racing line, no edits; recomputed only when the track changes.
  return useMemo(() => widestArcLine.compute({ geometry, edgeMarginM: lineEdgeMarginM() }), [geometry])
}

/**
 * The fastest run along a line for the kart (SIM-1), recomputed only when the line changes.
 *
 * @param geometry - Geometry from {@link useTrackGeometry}, for the track conditions under the line (SIM-6).
 * @param line - Line from {@link useRacingLine}.
 * @returns Speed, time and every other channel along the line.
 */
export function useSolvedRun(geometry: TrackGeometry, line: RacingLine): SolverResult {
  // A kart is the only car until M6; v1 runs are flying start, free finish (SIM-8). The solver is pure, so memoising is safe.
  return useMemo(() => quasiSteadySolver.compute({ line, track: geometry, vehicle: getVehiclePreset('kart'), boundary: 'flyingStartFreeFinish' }), [geometry, line])
}
