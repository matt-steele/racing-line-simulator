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
import { TapChooser } from './TapChooser'

/** Props for the chooser. */
export interface AddInputMenuProps {
  /** The racing line. */
  readonly line: RacingLine
  /** The ribbons driven now. */
  readonly plan: InputPlan
}

/** The two kinds, with their button labels. */
const KINDS: Readonly<Record<RibbonKind, string>> = { brake: 'Brake', throttle: 'Throttle' }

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
  // Step 2: two buttons and a close, just above the tap; a kind with no room there cannot be picked.
  const options = (['brake', 'throttle'] as const).map((kind) => ({ key: kind, label: KINDS[kind], disabled: !newRibbonAt(plan, { kind, s: spot.s }, line.lengthM) }))
  return <TapChooser at={spot} options={options} onPick={add} onCancel={() => setInputSpot(null)} />
}
