/**
 * Moves the selected element earlier or later in the sequence (TRK-1, PREF-6).
 *
 * @module ui/OrderField
 */
import { useScenarioStore } from '@state'

/**
 * The order control.
 *
 * @param props - The element's id, position and the element count.
 * @param props.id - Element id.
 * @param props.index - Position in the sequence.
 * @param props.count - Number of elements.
 * @returns A labelled pair of move buttons.
 */
export function OrderField({ id, index, count }: { id: string; index: number; count: number }) {
  // Moves stop at either end of the sequence.
  const moveElement = useScenarioStore((s) => s.moveElement)
  return (
    <div className="control order-field">
      <span className="control-label">
        Position {index + 1} of {count}
      </span>
      <div className="order-buttons">
        <button type="button" className="text-button" disabled={index === 0} onClick={() => moveElement(id, -1)}>
          ← Move earlier
        </button>
        <button type="button" className="text-button" disabled={index === count - 1} onClick={() => moveElement(id, 1)}>
          Move later →
        </button>
      </div>
    </div>
  )
}
