/**
 * Pedal markers on the racing line (INP-1 to INP-3, NFR-2, NFR-5): for each corner a brake
 * point, a turn-in point and a throttle point. As with the line's points, a tap selects a
 * marker and a card's Earlier/Later slider moves it along the line; markers are never dragged,
 * so a finger on the map is always free to pan, pinch or twist (Matt, Dec 13). The markers
 * stay in driving order and the throttle never sits before the brake.
 *
 * @module ui/PedalMarkers
 */
import { useState } from 'react'
import type { RacingLine } from '@core/line'
import type { BrakeZone, DriverPlan, PlanMarker } from '@core/solver'
import type { Projection } from '@render'
import { pointAtS } from './line-position'
import { PedalEditor, type MarkerKind } from './PedalEditor'

/** Each marker's distance field, letter and spoken name. */
const MARKERS: readonly MarkerKind[] = [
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

/** Which marker is selected: its zone and kind. */
interface Selection {
  /** The zone's id. */
  readonly zoneId: string
  /** The marker. */
  readonly marker: PlanMarker
}

/**
 * One marker's button.
 *
 * @param props - The shared props plus this marker.
 * @param props.zone - The marker's zone in the plan driven.
 * @param props.kind - Which marker it is.
 * @param props.label - Its spoken name, for example "Brake point, corner 1".
 * @param props.selected - True when it is selected.
 * @param props.onTap - Selects or deselects it.
 * @returns The marker button.
 */
function Marker(props: PedalMarkersProps & { zone: BrakeZone; kind: MarkerKind; label: string; selected: boolean; onTap: () => void }) {
  // Where it sits on screen; the selected one is ringed.
  const { zone, kind } = props
  const at = props.projection.toScreen(pointAtS(props.line, zone[kind.field]))
  return (
    <button
      type="button"
      className={`pedal-marker pedal-marker-${kind.marker}${props.selected ? ' pedal-marker-selected' : ''}`}
      data-testid={`pedal-${zone.id}-${kind.marker}`}
      aria-label={props.label}
      aria-pressed={props.selected}
      style={{ left: `${at.x}px`, top: `${at.y}px` }}
      onClick={props.onTap}
    >
      <span aria-hidden="true">{kind.letter}</span>
    </button>
  )
}

/**
 * The pedal markers, three per brake zone, and the card for the selected one.
 *
 * @param props - See {@link PedalMarkersProps}.
 * @param props.line - The racing line.
 * @param props.plan - The plan driven.
 * @param props.defaultPlan - The fastest run's plan.
 * @param props.projection - The view's projection.
 * @returns One button per marker, and the selected marker's card.
 */
export function PedalMarkers(props: PedalMarkersProps) {
  // Step 1: a tap selects a marker; a second tap on it, or the card's close button, deselects it.
  const [selected, setSelected] = useState<Selection | null>(null)
  const isSelected = (zoneId: string, marker: PlanMarker) => selected?.zoneId === zoneId && selected.marker === marker
  const index = props.plan.zones.findIndex((z) => z.id === selected?.zoneId)
  const kind = MARKERS.find((k) => k.marker === selected?.marker)
  const labelOf = (k: MarkerKind, n: number) => `${k.name}, corner ${n + 1}`
  // Step 2: the markers, then the selected one's card.
  return (
    <>
      {props.plan.zones.map((zone, n) =>
        MARKERS.map((k) => (
          <Marker key={`${zone.id}-${k.marker}`} {...props} zone={zone} kind={k} label={labelOf(k, n)} selected={isSelected(zone.id, k.marker)} onTap={() => setSelected(isSelected(zone.id, k.marker) ? null : { zoneId: zone.id, marker: k.marker })} />
        )),
      )}
      {index >= 0 && kind && <PedalEditor key={`${selected!.zoneId}-${kind.marker}`} plan={props.plan} defaultPlan={props.defaultPlan} index={index} kind={kind} title={labelOf(kind, index)} onClose={() => setSelected(null)} />}
    </>
  )
}
