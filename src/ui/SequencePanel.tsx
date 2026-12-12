/**
 * The element browser: swipe through the element cards to select one, remove
 * one with its red X, and add new elements (TRK-1, PREF-6).
 *
 * @module ui/SequencePanel
 */
import { useEffect, useRef } from 'react'
import type { TrackElementKind, TrackGeometry, TrackElementSpec } from '@core/geometry'
import { formatLength } from '@render'
import { MIN_ELEMENTS, useScenarioStore } from '@state'
import { describeShape, KIND_LABELS } from './describe'
import { ElementIcon } from './ElementIcon'
import { nearestToCentre } from './strip-math'

/** Kinds offered by the add buttons, in order. */
const ADDABLE: readonly TrackElementKind[] = ['straight', 'corner', 'chicane']

/** How long the strip must be still before the centred card is selected, in milliseconds. */
const SETTLE_MS = 140

/** Props for one element card. */
interface ElementCardProps {
  /** The element. */
  readonly spec: TrackElementSpec
  /** Position in the sequence. */
  readonly index: number
  /** Built length in metres. */
  readonly lengthM: number
  /** True when removing would drop below the minimum. */
  readonly locked: boolean
}

/**
 * One element card with its red delete button.
 *
 * @param props - See {@link ElementCardProps}.
 * @param props.spec - The element.
 * @param props.index - Position in the sequence.
 * @param props.lengthM - Built length in metres.
 * @param props.locked - Disables the delete button at the two-element minimum.
 * @returns A selectable card.
 */
function ElementCard({ spec, index, lengthM, locked }: ElementCardProps) {
  // Read only what the card needs from the store.
  const selected = useScenarioStore((s) => s.selectedId === spec.id)
  const units = useScenarioStore((s) => s.units)
  const select = useScenarioStore((s) => s.select)
  const removeElement = useScenarioStore((s) => s.removeElement)
  return (
    <li data-id={spec.id} className="element-slot">
      <button type="button" className={selected ? 'element-card element-card-on' : 'element-card'} aria-pressed={selected} onClick={() => select(spec.id)}>
        <span className="element-card-index">{index + 1}</span>
        <ElementIcon spec={spec} />
        <span className="element-card-text">
          <strong>{KIND_LABELS[spec.kind]}</strong>
          <small>{[describeShape(spec), formatLength(lengthM, units, 0)].filter(Boolean).join(' · ')}</small>
        </span>
      </button>
      <button type="button" className="card-delete" aria-label={`Remove element ${index + 1}`} disabled={locked} onClick={() => removeElement(spec.id)}>
        ✕
      </button>
    </li>
  )
}

/**
 * Keeps the strip and the selection in step: swiping selects the centred card,
 * and selecting elsewhere (for example on the track) brings its card to the centre.
 *
 * @param selectedId - The selected element's id.
 * @returns A ref for the strip and its scroll handler.
 */
function useSwipeSelect(selectedId: string | null) {
  // Step 1: bring the selected card to the centre whenever the selection changes.
  const listRef = useRef<HTMLOListElement>(null)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => {
    const card = listRef.current?.querySelector<HTMLElement>(`[data-id="${selectedId}"]`)
    card?.scrollIntoView?.({ inline: 'center', block: 'nearest', behavior: 'smooth' })
  }, [selectedId])
  // Step 2: once a swipe settles, select whichever card sits in the middle.
  const onScroll = () => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      const id = listRef.current ? nearestToCentre(listRef.current) : null
      const store = useScenarioStore.getState()
      if (id && id !== store.selectedId) store.select(id)
    }, SETTLE_MS)
  }
  return { listRef, onScroll }
}

/**
 * The element browser.
 *
 * @param props - Current geometry, for each element's built length.
 * @param props.geometry - The track geometry.
 * @returns The swipeable strip of cards and the add buttons.
 */
export function SequencePanel({ geometry }: { geometry: TrackGeometry }) {
  // Step 1: the elements and which one is selected.
  const elements = useScenarioStore((s) => s.track.elements)
  const selectedId = useScenarioStore((s) => s.selectedId)
  const addElement = useScenarioStore((s) => s.addElement)
  const { listRef, onScroll } = useSwipeSelect(selectedId)
  const locked = elements.length <= MIN_ELEMENTS
  // Step 2: cards, then add buttons.
  return (
    <section className="panel-section sequence-section" aria-label="Track sequence">
      <ol ref={listRef} className="sequence" data-testid="sequence" onScroll={onScroll}>
        {elements.map((e, i) => (
          <ElementCard key={e.id} spec={e} index={i} lengthM={geometry.elements[i]?.lengthM ?? 0} locked={locked} />
        ))}
      </ol>
      <div className="add-row">
        {ADDABLE.map((kind) => (
          <button key={kind} type="button" className="add-button" onClick={() => addElement(kind)}>
            + {KIND_LABELS[kind]}
          </button>
        ))}
      </div>
    </section>
  )
}
