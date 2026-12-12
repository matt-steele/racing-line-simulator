/**
 * The element sequence strip: tap to select, reorder, remove, and add new elements (TRK-1).
 *
 * @module ui/SequencePanel
 */
import type { TrackElementKind, TrackGeometry, TrackElementSpec } from '@core/geometry'
import { formatLength } from '@render'
import { MIN_ELEMENTS, useScenarioStore } from '@state'
import { describeShape, KIND_LABELS } from './describe'
import { ElementIcon } from './ElementIcon'

/** Kinds offered by the add buttons, in order. */
const ADDABLE: readonly TrackElementKind[] = ['straight', 'corner', 'chicane']

/**
 * One element card in the strip.
 *
 * @param props - The element, its index and its built length.
 * @param props.spec - The element.
 * @param props.index - Position in the sequence.
 * @param props.lengthM - Built length in metres.
 * @returns A selectable card.
 */
function ElementCard({ spec, index, lengthM }: { spec: TrackElementSpec; index: number; lengthM: number }) {
  // Read only what the card needs from the store.
  const selected = useScenarioStore((s) => s.selectedId === spec.id)
  const units = useScenarioStore((s) => s.units)
  const select = useScenarioStore((s) => s.select)
  return (
    <li>
      <button type="button" className={selected ? 'element-card element-card-on' : 'element-card'} aria-pressed={selected} onClick={() => select(spec.id)}>
        <span className="element-card-index">{index + 1}</span>
        <ElementIcon spec={spec} />
        <span className="element-card-text">
          <strong>{KIND_LABELS[spec.kind]}</strong>
          <small>{[describeShape(spec), formatLength(lengthM, units, 0)].filter(Boolean).join(' · ')}</small>
        </span>
      </button>
    </li>
  )
}

/**
 * Move and remove buttons for the selected element.
 *
 * @param props - The selected element's id and position.
 * @param props.id - Element id.
 * @param props.index - Position in the sequence.
 * @param props.count - Number of elements.
 * @returns The three action buttons.
 */
function SelectionActions({ id, index, count }: { id: string; index: number; count: number }) {
  // Moves stop at the ends; removing stops at the two-element minimum (TRK-1).
  const moveElement = useScenarioStore((s) => s.moveElement)
  const removeElement = useScenarioStore((s) => s.removeElement)
  return (
    <div className="sequence-actions">
      <button type="button" className="icon-button" aria-label="Move earlier" disabled={index === 0} onClick={() => moveElement(id, -1)}>
        ←
      </button>
      <button type="button" className="icon-button" aria-label="Move later" disabled={index === count - 1} onClick={() => moveElement(id, 1)}>
        →
      </button>
      <button type="button" className="icon-button icon-button-danger" aria-label="Remove element" disabled={count <= MIN_ELEMENTS} onClick={() => removeElement(id)}>
        ✕
      </button>
    </div>
  )
}

/**
 * The sequence panel.
 *
 * @param props - Current geometry, for each element's built length.
 * @param props.geometry - The track geometry.
 * @returns The strip of cards, the selection actions and the add buttons.
 */
export function SequencePanel({ geometry }: { geometry: TrackGeometry }) {
  // Step 1: the elements and which one is selected.
  const elements = useScenarioStore((s) => s.track.elements)
  const selectedId = useScenarioStore((s) => s.selectedId)
  const addElement = useScenarioStore((s) => s.addElement)
  const selectedIndex = elements.findIndex((e) => e.id === selectedId)
  // Step 2: cards, then actions for the selection, then add buttons.
  return (
    <section className="panel-section" aria-label="Track sequence">
      <ol className="sequence" data-testid="sequence">
        {elements.map((e, i) => (
          <ElementCard key={e.id} spec={e} index={i} lengthM={geometry.elements[i]?.lengthM ?? 0} />
        ))}
      </ol>
      {selectedId && selectedIndex >= 0 && <SelectionActions id={selectedId} index={selectedIndex} count={elements.length} />}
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
