/**
 * The driver's inputs on the map (INP-1, INP-2, NFR-2, NFR-5): a red ribbon for each brake zone
 * and a green ribbon for each throttle application, beside the line, with a plain circle at
 * each end labelled with its pedal value. Brake ribbons sit just left of the line and throttle
 * ribbons just right, so where they overlap both stay visible. A tap selects a circle and opens
 * its card; circles are never dragged, so a finger on the map is always free to pan or pinch.
 *
 * @module ui/InputMarkers
 */
import type { RacingLine } from '@core/line'
import type { InputPlan, InputRibbon, RibbonEnd } from '@core/solver'
import type { Projection } from '@render'
import { useUiStore } from '@state'
import { besideLine, pxPerMetre, spreadStops, stretchBeside } from './line-position'
import { RibbonEditor } from './RibbonEditor'

/** How far beside the line each kind's ribbon sits, pixels; brake left, throttle right. */
const SIDE_PX = { brake: 14, throttle: -14 } as const

/** Smallest gap between a ribbon's two circles on screen, pixels: a circle and a little air. */
const CIRCLE_GAP_PX = 30

/** Props for the input markers. */
export interface InputMarkersProps {
  /** The planned line. */
  readonly line: RacingLine
  /** The ribbons driven, with the user's changes. */
  readonly plan: InputPlan
  /** The optimal default ribbons plus the user's added ones, before any shift. */
  readonly basePlan: InputPlan
  /** The view's projection (VIZ-9). */
  readonly projection: Projection
}

/**
 * A circle's spoken and shown name.
 *
 * @param ribbon - Its ribbon.
 * @param index - The ribbon's place among its kind.
 * @param end - Which end.
 * @returns For example "Brake 1 start".
 */
const nameOf = (ribbon: InputRibbon, index: number, end: RibbonEnd): string => `${ribbon.kind === 'brake' ? 'Brake' : 'Throttle'} ${index + 1} ${end}`

/**
 * The ribbons themselves, drawn under the circles.
 *
 * @param props - See {@link InputMarkersProps}.
 * @param props.line - The planned line.
 * @param props.plan - The ribbons driven.
 * @param props.projection - The view's projection.
 * @returns A full-map SVG that ignores the pointer.
 */
function Ribbons({ line, plan, projection }: Omit<InputMarkersProps, 'basePlan'>) {
  // One polyline per ribbon, beside the line on its kind's side.
  const all = [...plan.brakes, ...plan.throttles]
  return (
    <svg className="input-ribbons" aria-hidden="true">
      {all.map((r) => (
        <polyline key={r.id} className={`ribbon ribbon-${r.kind}`} points={stretchBeside(line, projection, { from: r.startS, to: r.endS }, SIDE_PX[r.kind]).map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')} />
      ))}
    </svg>
  )
}

/**
 * Where a circle may slide (Matt, Dec 13): between the markers of its kind either side of it. A start
 * runs from the previous ribbon's end to its own end, and an end from its own start to the next
 * ribbon's start. It also stays within the previous ribbon's unshifted end and the next one's unshifted
 * start, the room the ribbon changes are kept in.
 *
 * @param at - The ribbon: its kind's ribbons as driven and before any shift, its place in each, and which end.
 * @param at.driven - The kind's ribbons as driven.
 * @param at.index - The ribbon's place among them.
 * @param at.unshifted - The kind's ribbons before any shift, removed ones included.
 * @param at.baseIndex - The ribbon's place among those.
 * @param at.end - Which end of it.
 * @param lineLength - The line's length, metres.
 * @returns The room, metres.
 */
function roomOf(at: { driven: readonly InputRibbon[]; index: number; unshifted: readonly InputRibbon[]; baseIndex: number; end: RibbonEnd }, lineLength: number) {
  // The tighter of the live neighbours and the unshifted ones.
  const r = at.driven[at.index]!
  const from = Math.max(at.driven[at.index - 1]?.endS ?? 0, at.unshifted[at.baseIndex - 1]?.endS ?? 0)
  const to = Math.min(at.driven[at.index + 1]?.startS ?? lineLength, at.unshifted[at.baseIndex + 1]?.startS ?? lineLength)
  return at.end === 'start' ? { from, to: r.endS } : { from: r.startS, to }
}

/**
 * The input markers: ribbons, circles, and the selected circle's card.
 *
 * @param props - See {@link InputMarkersProps}.
 * @param props.line - The planned line.
 * @param props.plan - The ribbons driven.
 * @param props.basePlan - The ribbons before any shift.
 * @param props.projection - The view's projection.
 * @returns The markers.
 */
export function InputMarkers(props: InputMarkersProps) {
  // Step 1: a tap selects a circle; a second tap on it, or the card's close button, deselects it.
  const selected = useUiStore((s) => s.selectedRibbon)
  const setSelected = useUiStore((s) => s.setSelectedRibbon)
  const setInputSpot = useUiStore((s) => s.setInputSpot)
  const kinds = [props.plan.brakes, props.plan.throttles]
  const isSel = (id: string, end: RibbonEnd) => selected?.id === id && selected.end === end
  const tap = (id: string, end: RibbonEnd) => (setInputSpot(null), setSelected(isSel(id, end) ? null : { id, end }))
  // Step 2: the selected circle's ribbon, its unshifted self and its room.
  const list = kinds.find((k) => k.some((r) => r.id === selected?.id)) ?? []
  const index = list.findIndex((r) => r.id === selected?.id)
  const ribbon = list[index]
  const defaults = ribbon?.kind === 'brake' ? props.basePlan.brakes : props.basePlan.throttles
  const baseIndex = defaults.findIndex((r) => r.id === ribbon?.id)
  const defaultRibbon = defaults[baseIndex]
  return (
    <>
      <Ribbons line={props.line} plan={props.plan} projection={props.projection} />
      {kinds.flatMap((k) => {
        // Circles that would crowd each other on screen are spread apart along the line.
        const drawn = spreadStops(k.flatMap((r) => [r.startS, r.endS]), CIRCLE_GAP_PX / pxPerMetre(props.projection))
        return k.flatMap((r, n) => (['start', 'end'] as const).map((end, e) => <Circle key={`${r.id}-${end}`} {...props} ribbon={r} end={end} drawnS={drawn[2 * n + e]!} label={nameOf(r, n, end)} selected={isSel(r.id, end)} onTap={() => tap(r.id, end)} />))
      })}
      {ribbon && defaultRibbon && selected && <RibbonEditor key={`${ribbon.id}-${selected.end}`} ribbon={ribbon} defaultRibbon={defaultRibbon} end={selected.end} room={roomOf({ driven: list, index, unshifted: defaults, baseIndex, end: selected.end }, props.line.lengthM)} title={nameOf(ribbon, index, selected.end)} onClose={() => setSelected(null)} />}
    </>
  )
}

/**
 * One circle at a ribbon's end, labelled with its pedal value.
 *
 * @param props - The shared props plus this circle.
 * @param props.ribbon - Its ribbon.
 * @param props.end - Which end.
 * @param props.drawnS - Where along the line to draw it, metres; near its end, spread from crowding circles.
 * @param props.label - Its spoken name.
 * @param props.selected - True when selected.
 * @param props.onTap - Selects or deselects it.
 * @returns The circle's button.
 */
function Circle(props: InputMarkersProps & { ribbon: InputRibbon; end: RibbonEnd; drawnS: number; label: string; selected: boolean; onTap: () => void }) {
  // On the ribbon, at its end; the number is the pedal value there.
  const { ribbon, end } = props
  const value = Math.round(end === 'start' ? ribbon.startPct : ribbon.endPct)
  const at = besideLine(props.line, props.projection, props.drawnS, SIDE_PX[ribbon.kind])
  return (
    <button
      type="button"
      className={`input-marker input-marker-${ribbon.kind}${props.selected ? ' input-marker-selected' : ''}`}
      data-testid={`ribbon-${ribbon.id}-${end}`}
      aria-label={`${props.label}, ${value} percent`}
      aria-pressed={props.selected}
      style={{ left: `${at.x}px`, top: `${at.y}px` }}
      onClick={props.onTap}
    >
      <span aria-hidden="true">{value}</span>
    </button>
  )
}
