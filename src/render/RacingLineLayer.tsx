/**
 * Draws the racing line and its entry, apex and exit handles (VIZ-1, LINE-1).
 *
 * @module render/RacingLineLayer
 */
import { offsetPoint, trackAt, type TrackGeometry } from '@core/geometry'
import type { LineHandle, RacingLine } from '@core/line'
import type { LayerProps } from './contract'
import { polylinePath } from './paths'

/** Data for the racing line layer. */
export interface RacingLineData {
  /** The track, used to place handles. */
  readonly geometry: TrackGeometry
  /** The line. */
  readonly line: RacingLine
}

/** On-screen handle radius in pixels for each handle kind. Apexes are biggest. */
const HANDLE_RADIUS_PX: Readonly<Record<LineHandle['kind'], number>> = { entry: 6, apex: 8, exit: 6 }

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
 * The racing line layer.
 *
 * @param props - Layer props.
 * @param props.data - Geometry and line.
 * @param props.pxPerMeter - Current zoom, so the line and handles keep a constant screen size.
 * @returns A soft glow, the line itself and its handles.
 */
export function RacingLineLayer({ data, pxPerMeter }: LayerProps<RacingLineData>) {
  // The glow is a wide, blurred copy under a crisp line.
  const d = polylinePath(data.line.points)
  return (
    <g data-testid="racing-line">
      <path d={d} className="line-glow" strokeWidth={10 / pxPerMeter} />
      <path d={d} className="line-main" strokeWidth={3 / pxPerMeter} />
      {data.line.handles.map((h) => (
        <HandleMarker key={h.id} handle={h} geometry={data.geometry} pxPerMeter={pxPerMeter} />
      ))}
    </g>
  )
}
