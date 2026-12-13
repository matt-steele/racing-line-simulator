/**
 * Draws the racing line, coloured by speed when a solved run is given, and its
 * entry, apex and exit handles (VIZ-1, VIZ-5, LINE-1).
 *
 * @module render/RacingLineLayer
 */
import { offsetPoint, trackAt, type TrackGeometry } from '@core/geometry'
import type { LineHandle, RacingLine } from '@core/line'
import type { SolverResult } from '@core/solver'
import type { LayerProps } from './contract'
import { polylinePath } from './paths'
import { speedRuns } from './speed-colors'

/** Data for the racing line layer. */
export interface RacingLineData {
  /** The track, used to place handles. */
  readonly geometry: TrackGeometry
  /** The line. */
  readonly line: RacingLine
  /** The solved run along the line; when given, the line is coloured by speed (VIZ-5). */
  readonly run?: SolverResult
  /** Speeds drawn in the slowest and fastest colours, m/s. Defaults to the run's own range. */
  readonly speedRange?: { readonly min: number; readonly max: number }
  /** False hides the handle dots, for when draggable handles are drawn over the map instead (LINE-3). Defaults to true. */
  readonly showHandles?: boolean
}

/** On-screen handle radius in pixels for each handle kind. Apexes are biggest. */
const HANDLE_RADIUS_PX: Readonly<Record<LineHandle['kind'], number>> = { entry: 6, apex: 8, exit: 6, point: 5 }

/**
 * One handle marker. Handles beyond the track's ends are not drawn.
 *
 * @param props - The handle, geometry and zoom.
 * @param props.handle - The handle to draw.
 * @param props.geometry - The track.
 * @param props.pxPerMeter - Current zoom.
 * @returns A circle, or nothing.
 */
function HandleMarker({ handle, geometry, pxPerMeter }: { handle: LineHandle; geometry: TrackGeometry; pxPerMeter: number }) {
  // Skip handles that sit past the start or finish.
  if (handle.trackS < 0 || handle.trackS > geometry.totalLengthM) return null
  const p = offsetPoint(trackAt(geometry, handle.trackS), handle.offsetM)
  const r = HANDLE_RADIUS_PX[handle.kind] / pxPerMeter
  return <circle data-testid={`handle-${handle.id}`} className={`handle handle-${handle.kind}`} cx={p.x} cy={p.y} r={r} strokeWidth={2 / pxPerMeter} />
}

/**
 * The crisp line: one accent path, or speed-coloured stretches when a run is given.
 *
 * @param props - The layer data and zoom.
 * @param props.data - Line, optional run and speed range.
 * @param props.pxPerMeter - Current zoom.
 * @returns The line paths.
 */
function MainLine({ data, pxPerMeter }: LayerProps<RacingLineData>) {
  // Step 1: without a run, draw the plain accent line.
  const width = 3 / pxPerMeter
  if (!data.run || data.run.samples.length < 2) return <path d={polylinePath(data.line.points)} className="line-main" strokeWidth={width} />
  // Step 2: with a run, draw one path per colour stretch.
  const speeds = data.run.samples.map((p) => p.speed)
  const range = data.speedRange ?? { min: Math.min(...speeds), max: Math.max(...speeds) }
  return (
    <g data-testid="speed-line">
      {speedRuns(data.run.samples, range.min, range.max).map((r, i) => (
        <path key={i} d={r.d} className="line-speed" stroke={r.color} strokeWidth={width} />
      ))}
    </g>
  )
}

/**
 * The racing line layer.
 *
 * @param props - Layer props.
 * @param props.data - Geometry, line and optional solved run.
 * @param props.pxPerMeter - Current zoom, so the line and handles keep a constant screen size.
 * @returns A soft glow, the line itself and its handles.
 */
export function RacingLineLayer({ data, pxPerMeter }: LayerProps<RacingLineData>) {
  // The glow is a wide, soft copy under the crisp line.
  const d = polylinePath(data.line.points)
  return (
    <g data-testid="racing-line" data-handles={data.line.handles.map((h) => h.id).join(' ')}>
      <path d={d} className={data.run ? 'line-glow line-glow-neutral' : 'line-glow'} strokeWidth={10 / pxPerMeter} />
      <MainLine data={data} pxPerMeter={pxPerMeter} />
      {data.showHandles !== false && data.line.handles.map((h) => (
        <HandleMarker key={h.id} handle={h} geometry={data.geometry} pxPerMeter={pxPerMeter} />
      ))}
    </g>
  )
}
