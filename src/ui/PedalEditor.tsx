/**
 * The card for a selected pedal marker (INP-1 to INP-3, NFR-5): an Earlier/Later slider moves
 * it along the line, within the room between its neighbours, so the markers stay in order.
 *
 * @module ui/PedalEditor
 */
import type { DriverPlan, PlanMarker } from '@core/solver'
import { fromDisplayLength, lengthUnit, toDisplayLength } from '@render'
import { useScenarioStore } from '@state'
import { SliderControl } from './SliderControl'

/** A marker kind: which marker, its distance field, letter and spoken name. */
export interface MarkerKind {
  /** The marker. */
  readonly marker: PlanMarker
  /** Its distance field in a brake zone. */
  readonly field: 'brakeS' | 'turnInS' | 'throttleS'
  /** The letter on its dot. */
  readonly letter: string
  /** Its spoken name. */
  readonly name: string
}

/** Props for the pedal editor. */
export interface PedalEditorProps {
  /** The plan driven. */
  readonly plan: DriverPlan
  /** The fastest run's plan, from which moves are measured. */
  readonly defaultPlan: DriverPlan
  /** The selected marker's zone, by its place in the plan. */
  readonly index: number
  /** The selected marker. */
  readonly kind: MarkerKind
  /** Its name, for the card's title. */
  readonly title: string
  /** Closes the card. */
  readonly onClose: () => void
}

/**
 * Where a marker may go, metres along the line: brake between the previous zone's throttle and
 * this turn-in, turn-in between brake and throttle, throttle between turn-in and the next zone's brake.
 *
 * @param props - The plans, the zone and the marker.
 * @param props.plan - The plan driven.
 * @param props.defaultPlan - The fastest run's plan.
 * @param props.index - The zone's place in the plan.
 * @param props.kind - The marker.
 * @returns The earliest and latest distance.
 */
function roomOf({ plan, defaultPlan, index, kind }: PedalEditorProps): { from: number; to: number } {
  // Neighbouring zones use their default places, as the plan edits do; this zone uses its current markers.
  const zone = plan.zones[index]!
  const from = { brake: defaultPlan.zones[index - 1]?.throttleS ?? 0, turnIn: zone.brakeS, throttle: zone.turnInS }[kind.marker]
  const to = { brake: zone.turnInS, turnIn: zone.throttleS, throttle: defaultPlan.zones[index + 1]?.brakeS ?? zone.throttleS + 50 }[kind.marker]
  return { from, to }
}

/**
 * The selected marker's card.
 *
 * @param props - See {@link PedalEditorProps}.
 * @param props.plan - The plan driven.
 * @param props.defaultPlan - The fastest run's plan.
 * @param props.index - The zone's place in the plan.
 * @param props.kind - The marker.
 * @param props.title - Its name.
 * @param props.onClose - Closes the card.
 * @returns A small card with one slider.
 */
export function PedalEditor(props: PedalEditorProps) {
  // Step 1: units, where the marker sits now and unmoved, and its room.
  const { plan, defaultPlan, index, kind } = props
  const units = useScenarioStore((s) => s.units)
  const movePedal = useScenarioStore((s) => s.movePedal)
  const zone = plan.zones[index]!
  const unmoved = defaultPlan.zones.find((z) => z.id === zone.id)?.[kind.field] ?? zone[kind.field]
  const room = roomOf(props)
  const step = units === 'imperial' ? 0.5 : 0.1
  const show = (m: number) => toDisplayLength(m, units)
  // Step 2: the slider reads the shift from the fastest run's place; ends sit on whole steps so 0 is a stop.
  const lo = Math.min(0, Math.ceil(show(room.from - unmoved) / step - 1e-9) * step)
  const hi = Math.max(0, Math.floor(show(room.to - unmoved) / step + 1e-9) * step)
  return (
    <div className="point-editor" role="group" aria-label={`${props.title} position`}>
      <div className="point-editor-head">
        <span className="point-editor-title">{props.title}</span>
        <button type="button" className="point-editor-close" aria-label="Close marker" onClick={props.onClose}>
          ×
        </button>
      </div>
      <SliderControl label="Earlier ← → Later" value={show(zone[kind.field] - unmoved)} onChange={(v) => movePedal(zone.id, kind.marker, fromDisplayLength(v, units))} min={lo} max={hi} step={step} decimals={1} unit={lengthUnit(units)} />
    </div>
  )
}
