/**
 * The small chooser a tap on the line opens with the Inputs tool (INP-1, INP-2; Matt, Dec 13):
 * Brake or Throttle adds a ribbon of that kind where the tap landed and opens its card.
 * A kind with no room there is shown but cannot be picked.
 *
 * @module ui/AddInputMenu
 */
import type { RacingLine } from '@core/line'
import type { InputPlan, RibbonKind } from '@core/solver'
import { useScenarioStore, useUiStore } from '@state'
import { newRibbonAt } from './input-tap'

/** Props for the chooser. */
export interface AddInputMenuProps {
  /** The racing line. */
  readonly line: RacingLine
  /** The ribbons driven now. */
  readonly plan: InputPlan
}

/** Closer to the map's side than this, pixels, the chooser is held in so it stays on screen. */
const EDGE_PX = 110

/** A tap closer to the map's top than this, pixels, opens the chooser below it instead of above. */
const BELOW_PX = 70

/** The two kinds, with their button labels. */
const KINDS: readonly { kind: RibbonKind; label: string }[] = [
  { kind: 'brake', label: 'Brake' },
  { kind: 'throttle', label: 'Throttle' },
]

/**
 * The Brake / Throttle chooser, beside the tap, or nothing while it is closed.
 *
 * @param props - See {@link AddInputMenuProps}.
 * @param props.line - The racing line.
 * @param props.plan - The ribbons driven now.
 * @returns The chooser, or null.
 */
export function AddInputMenu({ line, plan }: AddInputMenuProps) {
  // Step 1: the open spot, and what each choice does.
  const spot = useUiStore((s) => s.inputSpot)
  const setInputSpot = useUiStore((s) => s.setInputSpot)
  const setSelectedRibbon = useUiStore((s) => s.setSelectedRibbon)
  const addRibbon = useScenarioStore((s) => s.addRibbon)
  if (!spot) return null
  const add = (kind: RibbonKind) => {
    const ribbon = newRibbonAt(plan, { kind, s: spot.s }, line.lengthM)
    setInputSpot(null)
    if (ribbon) setSelectedRibbon({ id: addRibbon(ribbon), end: 'start' })
  }
  // Step 2: two buttons and a close, just above the tap.
  return (
    <div className={spot.y < BELOW_PX ? 'add-input add-input-below' : 'add-input'} role="group" aria-label="Add a marker here" style={{ left: `clamp(${EDGE_PX}px, ${spot.x}px, calc(100% - ${EDGE_PX}px))`, top: `${spot.y}px` }}>
      {KINDS.map(({ kind, label }) => (
        <button key={kind} type="button" className={`add-input-option add-input-${kind}`} disabled={!newRibbonAt(plan, { kind, s: spot.s }, line.lengthM)} onClick={() => add(kind)}>
          {label}
        </button>
      ))}
      <button type="button" className="add-input-close" aria-label="Cancel" onClick={() => setInputSpot(null)}>
        ×
      </button>
    </div>
  )
}
