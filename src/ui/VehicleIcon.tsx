/**
 * The vehicle icon on the line (SCORE-1; Matt, Dec 13): a small top-down kart, coupe or open-wheeler,
 * matching the chosen car type, at the replay's moment of the run and turned to face the way it drives.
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

/**
 * The car shape for a type, drawn top-down facing right in a 40 × 20 box centred on 0, 0.
 *
 * @param props - The car type.
 * @param props.type - Kart, coupe or open-wheel.
 * @returns The shape's SVG elements.
 */
function Shape({ type }: { type: VehicleType }) {
  // Wheels are dark; the body is light, so the icon reads on the dark map and the coloured line.
  if (type === 'kart') {
    return (
      <>
        {[[-12, -8.5], [-12, 5], [8, -8.5], [8, 5]].map(([x, y]) => <rect key={`${x}${y}`} className="vehicle-wheel" x={x} y={y} width="6" height="3.5" rx="1" />)}
        <rect className="vehicle-body" x="-13" y="-5" width="26" height="10" rx="3" />
        <circle className="vehicle-driver" cx="-3" cy="0" r="3.5" />
      </>
    )
  }
  if (type === 'openWheel') {
    return (
      <>
        {[[-14, -9], [-14, 5], [7, -8.5], [7, 5]].map(([x, y]) => <rect key={`${x}${y}`} className="vehicle-wheel" x={x} y={y} width="7" height="4" rx="1" />)}
        <rect className="vehicle-body" x="15" y="-7" width="3.5" height="14" rx="1" />
        <rect className="vehicle-body" x="-18.5" y="-6" width="3.5" height="12" rx="1" />
        <path className="vehicle-body" d="M -15 -3.5 L 6 -2.5 L 17 -1.2 L 17 1.2 L 6 2.5 L -15 3.5 Z" />
        <circle className="vehicle-driver" cx="-4" cy="0" r="2.5" />
      </>
    )
  }
  return (
    <>
      <rect className="vehicle-body" x="-18" y="-8" width="36" height="16" rx="5" />
      <path className="vehicle-glass" d="M 3 -6 L 9 -5 L 9 5 L 3 6 Z" />
      <path className="vehicle-glass" d="M -12 -5.5 L -9 -6 L -9 6 L -12 5.5 Z" />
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
  return (
    <svg className="vehicle-icon" data-testid="vehicle-icon" data-type={type} viewBox="-20 -10 40 20" width="52" height="26" aria-hidden="true" style={{ left: `${at.x}px`, top: `${at.y}px`, transform: `translate(-50%, -50%) rotate(${deg.toFixed(1)}deg)` }}>
      <Shape type={type} />
    </svg>
  )
}
