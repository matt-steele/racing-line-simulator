/**
 * The card for a selected ribbon point (INP-1, INP-2, NFR-5): an Earlier/Later slider moves the
 * point along the line within its room, a 0 to 100 slider sets the pedal value there, and Remove
 * takes the whole ribbon away (Matt, Dec 13).
 *
 * @module ui/RibbonEditor
 */
import type { InputRibbon, RibbonEnd } from '@core/solver'
import { fromDisplayLength, lengthUnit, toDisplayLength } from '@render'
import { useScenarioStore } from '@state'
import { useCardDrag } from './card-drag'
import { SliderControl } from './SliderControl'

/** Props for the ribbon editor. */
export interface RibbonEditorProps {
  /** The ribbon as driven, with the user's changes. */
  readonly ribbon: InputRibbon
  /** The same ribbon's optimal default, from which shifts are measured. */
  readonly defaultRibbon: InputRibbon
  /** Which end of it is selected. */
  readonly end: RibbonEnd
  /** Where the point may slide, metres: between the markers of its kind either side of it. */
  readonly room: { readonly from: number; readonly to: number }
  /** The point's name, for the card's title. */
  readonly title: string
  /** Closes the card. */
  readonly onClose: () => void
}

/**
 * The selected ribbon point's card.
 *
 * @param props - See {@link RibbonEditorProps}.
 * @param props.ribbon - The ribbon as driven.
 * @param props.defaultRibbon - Its default.
 * @param props.end - Which end is selected.
 * @param props.room - Where its neighbours leave room.
 * @param props.title - Its name.
 * @param props.onClose - Closes the card.
 * @returns A small card with two sliders.
 */
export function RibbonEditor({ ribbon, defaultRibbon, end, room, title, onClose }: RibbonEditorProps) {
  // Step 1: units, where the point sits now and by default, and where it may go.
  const units = useScenarioStore((s) => s.units)
  const editRibbon = useScenarioStore((s) => s.editRibbon)
  const removeRibbon = useScenarioStore((s) => s.removeRibbon)
  const isStart = end === 'start'
  const at = isStart ? ribbon.startS : ribbon.endS
  const unmoved = isStart ? defaultRibbon.startS : defaultRibbon.endS
  const { from, to } = room
  const step = units === 'imperial' ? 0.5 : 0.1
  const show = (m: number) => toDisplayLength(m, units)
  // Step 2: the slider's full travel is the room, from one neighbouring marker to the other (Matt, Dec 13),
  // to the nearest whole step inside it, so the default place stays a stop.
  // A whole number of steps, without float dust: a slider whose minimum is -38.400000000000006 puts every stop a hair off.
  const steps = (k: number) => Number((k * step).toFixed(6))
  const now = show(at - unmoved)
  const lo = Math.min(now, steps(Math.ceil(show(from - unmoved) / step - 1e-9)))
  const hi = Math.max(now, steps(Math.floor(show(to - unmoved) / step + 1e-9)))
  const move = (v: number) => editRibbon(ribbon.id, isStart ? { startShiftM: fromDisplayLength(v, units) } : { endShiftM: fromDisplayLength(v, units) })
  const setPct = (v: number) => editRibbon(ribbon.id, isStart ? { startPct: v } : { endPct: v })
  // Step 3: the card, which the user can drag by its header to anywhere on the map.
  const card = useCardDrag()
  return (
    <div className="point-editor" role="group" aria-label={`${title} settings`} ref={card.ref} style={card.style}>
      <div className="point-editor-head" {...card.handle}>
        <span className="point-editor-grip" aria-hidden="true">⠿</span>
        <span className="point-editor-title">{title}</span>
        <button type="button" className="point-editor-remove" onClick={() => (removeRibbon(ribbon.id), onClose())}>
          Remove
        </button>
        <button type="button" className="point-editor-close" aria-label="Close marker" onClick={onClose}>
          ×
        </button>
      </div>
      <SliderControl label="Earlier ← → Later" value={show(at - unmoved)} onChange={move} min={lo} max={hi} step={step} decimals={1} unit={lengthUnit(units)} />
      <SliderControl label={ribbon.kind === 'brake' ? 'Brake pressure' : 'Throttle'} value={isStart ? ribbon.startPct : ribbon.endPct} onChange={setPct} min={0} max={100} step={1} unit="%" />
    </div>
  )
}
