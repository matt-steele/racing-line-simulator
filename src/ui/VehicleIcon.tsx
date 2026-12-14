/**
 * The vehicle icon on the line (SCORE-1; Matt, Dec 13): a white top-down outline of a kart, coupe or
 * open-wheeler, matching the chosen car type and drawn to its real size on the map, at the replay's
 * moment of the run and turned to face the way it drives.
 *
 * @module ui/VehicleIcon
 */
import type { SolverResult } from '@core/solver'
import type { VehicleType } from '@core/vehicle'
import type { Projection } from '@render'
import { useScenarioStore, useUiStore } from '@state'
import { telemetryAtTime } from './telemetry'

/** Props for the vehicle icon. */
export interface VehicleIconProps {
  /** The run shown on the map. */
  readonly run: SolverResult
  /** The view's projection. */
  readonly projection: Projection
}

/** Real length and width of each car type, metres, so the icon is to scale with the track (Matt, Dec 13). */
const SIZE_M: Record<VehicleType, { length: number; width: number }> = {
  kart: { length: 1.8, width: 1.4 },
  openWheel: { length: 4.4, width: 1.8 },
  coupe: { length: 4.4, width: 1.8 },
}

/** The icon is never drawn shorter than this, pixels, so it stays findable when zoomed far out. */
const MIN_LENGTH_PX = 10

/**
 * The car outline for a type, top-down facing right, in tenths of a metre centred on 0, 0.
 *
 * @param props - The car type.
 * @param props.type - Kart, coupe or open-wheel.
 * @returns The outline's SVG elements.
 */
function Shape({ type }: { type: VehicleType }) {
  // White lines only, no fills (Matt, Dec 13).
  if (type === 'kart') {
    return (
      <>
        {[[-8.5, -7], [-8.5, 4.6], [4, -6.6], [4, 4.6]].map(([x, y]) => <rect key={`${x}${y}`} x={x} y={y} width="3.5" height="2.2" rx="0.6" />)}
        <rect x="-7" y="-4" width="15" height="8" rx="2" />
        <circle cx="-2" cy="0" r="2" />
      </>
    )
  }
  if (type === 'openWheel') {
    return (
      <>
        {[[-18, -9], [-18, 5.5], [7, -8.5], [7, 5.5]].map(([x, y]) => <rect key={`${x}${y}`} x={x} y={y} width="6.5" height="3.2" rx="1" />)}
        <rect x="17.5" y="-8" width="3" height="16" rx="0.8" />
        <rect x="-21.5" y="-7" width="3" height="14" rx="0.8" />
        <path d="M -18 -4 L 6 -2.8 L 18 -1.2 L 18 1.2 L 6 2.8 L -18 4 Z" />
        <circle cx="-5" cy="0" r="2.3" />
      </>
    )
  }
  return (
    <>
      <rect x="-21.5" y="-8.5" width="43" height="17" rx="5" />
      <path d="M 4 -7 L 9.5 -6 L 9.5 6 L 4 7 Z" />
      <path d="M -14 -6.5 L -10.5 -7 L -10.5 7 L -14 6.5 Z" />
    </>
  )
}

/**
 * The vehicle icon, or nothing for a run with no samples.
 *
 * @param props - See {@link VehicleIconProps}.
 * @param props.run - The run shown.
 * @param props.projection - The view's projection.
 * @returns The icon, placed and turned on the map.
 */
export function VehicleIcon({ run, projection }: VehicleIconProps) {
  // Step 1: where the car is at the replay's moment.
  const type = useScenarioStore((s) => s.car.type)
  const playheadT = useUiStore((s) => s.playheadT)
  const tel = telemetryAtTime(run.samples, playheadT)
  if (!tel) return null
  // Step 2: its heading on screen, from a point a metre ahead, so map rotation and the y flip are both taken in.
  const at = projection.toScreen(tel)
  const ahead = projection.toScreen({ x: tel.x + Math.cos(tel.heading), y: tel.y + Math.sin(tel.heading) })
  const deg = (Math.atan2(ahead.y - at.y, ahead.x - at.x) * 180) / Math.PI
  // Step 3: its size from the car's real size at the map's zoom; that metre ahead gives pixels per metre.
  const { length, width } = SIZE_M[type]
  const pxPerM = Math.max(Math.hypot(ahead.x - at.x, ahead.y - at.y), MIN_LENGTH_PX / length)
  const box = `${-length * 5} ${-width * 5} ${length * 10} ${width * 10}`
  return (
    <svg className="vehicle-icon" data-testid="vehicle-icon" data-type={type} viewBox={box} width={length * pxPerM} height={width * pxPerM} aria-hidden="true" style={{ left: `${at.x}px`, top: `${at.y}px`, transform: `translate(-50%, -50%) rotate(${deg.toFixed(1)}deg)` }}>
      <Shape type={type} />
    </svg>
  )
}
