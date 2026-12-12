/**
 * Hooks that derive geometry and the default line from the store, through the
 * physics contracts only (NFR-12).
 *
 * @module state/derived
 */
import { useMemo } from 'react'
import { arcIntegratorGeometry, type TrackGeometry } from '@core/geometry'
import { widestArcLine, type RacingLine } from '@core/line'
import { getVehiclePreset } from '@core/vehicle'
import { useScenarioStore } from './scenario-store'

/** Gap kept between the car's side and the track edge, in metres. */
const EDGE_GAP_M = 0.1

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
 * The default widest-arc line for the current track (LINE-1). A kart is the only car until M6.
 *
 * @param geometry - Geometry from {@link useTrackGeometry}.
 * @returns The racing line.
 */
export function useDefaultLine(geometry: TrackGeometry): RacingLine {
  // Margin = half the kart's width plus a small gap, so the kart's side stays on the track.
  return useMemo(() => {
    const edgeMarginM = getVehiclePreset('kart').widthM / 2 + EDGE_GAP_M
    return widestArcLine.compute({ geometry, edgeMarginM })
  }, [geometry])
}
