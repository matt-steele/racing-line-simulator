/**
 * Draggable pedal markers on the racing line (INP-1 to INP-3, NFR-2, NFR-5): for each
 * corner a brake point, a turn-in point and a throttle point. Each slides along the line
 * only; the markers stay in driving order and the throttle never sits before the brake.
 *
 * @module ui/PedalMarkers
 */
import { useRef, type PointerEvent as ReactPointerEvent } from 'react'
import type { RacingLine } from '@core/line'
import type { BrakeZone, DriverPlan, PlanMarker } from '@core/solver'
import { isMultiPointer, type Projection } from '@render'
import { useScenarioStore } from '@state'
import { pointAtS, sAtScreen } from './line-position'

/** How far either side of a marker a drag searches along the line, metres. */
const SEARCH_M = 40

/** Each marker's distance field, letter and spoken name. */
const MARKERS: readonly { marker: PlanMarker; field: 'brakeS' | 'turnInS' | 'throttleS'; letter: string; name: string }[] = [
  { marker: 'brake', field: 'brakeS', letter: 'B', name: 'Brake point' },
  { marker: 'turnIn', field: 'turnInS', letter: 'T', name: 'Turn-in point' },
  { marker: 'throttle', field: 'throttleS', letter: 'G', name: 'Throttle point' },
]

/** Props for the pedal markers. */
export interface PedalMarkersProps {
  /** The racing line. */
  readonly line: RacingLine
  /** The plan driven, with the driver's moves applied. */
  readonly plan: DriverPlan
  /** The plan the fastest run drives: where each marker sits unmoved. */
  readonly defaultPlan: DriverPlan
  /** The view's projection (VIZ-9). */
  readonly projection: Projection
}

/**
 * Pointer position relative to the map, the element the markers are placed in.
 *
 * @param e - The pointer event.
 * @returns Pixels from the map's top-left corner.
 */
function mapPoint(e: ReactPointerEvent<HTMLElement>): { x: number; y: number } {
  // The marker is absolutely positioned inside the map, so its offset parent is the map.
  const map = (e.currentTarget.offsetParent ?? e.currentTarget.parentElement) as HTMLElement
  const rect = map.getBoundingClientRect()
  return { x: e.clientX - rect.left, y: e.clientY - rect.top }
}

/**
 * One draggable marker.
 *
 * @param props - The shared props plus this marker.
 * @param props.zone - The marker's zone in the plan driven.
 * @param props.defaultS - Where the marker sits unmoved, metres along the line.
 * @param props.kind - Which marker it is.
 * @param props.index - The zone's number, for its label.
 * @returns The marker button.
 */
function Marker(props: PedalMarkersProps & { zone: BrakeZone; defaultS: number; kind: (typeof MARKERS)[number]; index: number }) {
  // Step 1: where it sits on screen.
  const { zone, kind } = props
  const movePedal = useScenarioStore((s) => s.movePedal)
  const at = props.projection.toScreen(pointAtS(props.line, zone[kind.field]))
  const dragging = useRef(false)
  // Step 2: follow one finger along the line; let go when a second finger joins (a pinch).
  const onPointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.stopPropagation()
    dragging.current = true
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      // Synthetic pointers (tests) cannot be captured; the drag still works while over the button.
    }
  }
  const onPointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!dragging.current || isMultiPointer()) return
    const s = sAtScreen(props.line, props.projection, mapPoint(e), { from: zone[kind.field] - SEARCH_M, to: zone[kind.field] + SEARCH_M })
    movePedal(zone.id, kind.marker, s - props.defaultS)
  }
  return (
    <button
      type="button"
      className={`pedal-marker pedal-marker-${kind.marker}`}
      data-testid={`pedal-${zone.id}-${kind.marker}`}
      aria-label={`${kind.name}, corner ${props.index + 1}`}
      style={{ left: `${at.x}px`, top: `${at.y}px` }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={() => (dragging.current = false)}
    >
      <span aria-hidden="true">{kind.letter}</span>
    </button>
  )
}

/**
 * The pedal markers, three per brake zone.
 *
 * @param props - See {@link PedalMarkersProps}.
 * @param props.line - The racing line.
 * @param props.plan - The plan driven.
 * @param props.defaultPlan - The fastest run's plan.
 * @param props.projection - The view's projection.
 * @returns One draggable button per marker.
 */
export function PedalMarkers(props: PedalMarkersProps) {
  // Each zone's markers, with the unmoved place each shift is measured from.
  return (
    <>
      {props.plan.zones.map((zone, index) => {
        const unmoved = props.defaultPlan.zones.find((z) => z.id === zone.id) ?? zone
        return MARKERS.map((kind) => <Marker key={`${zone.id}-${kind.marker}`} {...props} zone={zone} defaultS={unmoved[kind.field]} kind={kind} index={index} />)
      })}
    </>
  )
}
