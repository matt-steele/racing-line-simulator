/**
 * The small chooser a tap on the line opens with the Inputs tool (INP-1, INP-2; Matt, Dec 13):
 * Brake or Throttle adds a ribbon of that kind where the tap landed and opens its card, and Info adds a
 * read-only info marker (SCORE-1). A pedal with no room there is shown but cannot be picked.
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

/** What the chooser adds: a ribbon of either kind, or a read-only info marker (SCORE-1). */
type Choice = RibbonKind | 'info'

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
  const setSelectedInfo = useUiStore((s) => s.setSelectedInfo)
  const addRibbon = useScenarioStore((s) => s.addRibbon)
  const addInfo = useScenarioStore((s) => s.addInfo)
  if (!spot) return null
  const add = (choice: Choice) => {
    setInputSpot(null)
    if (choice === 'info') return setSelectedInfo(addInfo(spot.s))
    const ribbon = newRibbonAt(plan, { kind: choice, s: spot.s }, line.lengthM)
    if (ribbon) setSelectedRibbon({ id: addRibbon(ribbon), end: 'start' })
  }
  // Step 2: the buttons and a close, just above the tap; a pedal with no room there cannot be picked, Info always can.
  const pedals = (['brake', 'throttle'] as const).map((kind) => ({ key: kind, label: KINDS[kind], disabled: !newRibbonAt(plan, { kind, s: spot.s }, line.lengthM) }))
  return <TapChooser<Choice> at={spot} options={[...pedals, { key: 'info', label: 'Info' }]} onPick={add} onCancel={() => setInputSpot(null)} />
}
