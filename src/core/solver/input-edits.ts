/**
 * The driver's changes to the default ribbons (INP-1, INP-2): each ribbon point's shift from
 * its default place, in metres along the line, and its pedal value. Shifts keep their meaning
 * when the line changes and the defaults move with it.
 *
 * @module core/solver/input-edits
 */
import type { InputPlan, InputRibbon } from './contract'

/** Which end of a ribbon. */
export type RibbonEnd = 'start' | 'end'

/** The driver's changes to one ribbon; absent fields keep the default. */
export interface RibbonEdit {
  /** Shift of the start point from its default place, metres. */
  readonly startShiftM?: number
  /** Shift of the end point from its default place, metres. */
  readonly endShiftM?: number
  /** Pedal value at the start, 0 to 100. */
  readonly startPct?: number
  /** Pedal value at the end, 0 to 100. */
  readonly endPct?: number
}

/**
 * A pedal value kept between 0 and 100.
 *
 * @param pct - The value.
 * @returns It, clamped.
 */
const pctOf = (pct: number): number => Math.min(100, Math.max(0, pct))

/**
 * One kind's ribbons with the edits applied. Each ribbon stays between its default neighbours
 * of the same kind, and its end never comes before its start.
 *
 * @param list - Default ribbons of one kind, in driving order.
 * @param edits - Edits by ribbon id.
 * @returns The edited ribbons.
 */
function editKind(list: readonly InputRibbon[], edits: Readonly<Record<string, RibbonEdit>>): InputRibbon[] {
  // Room runs from the previous ribbon's end to the next one's start, both as defaults.
  return list.map((r, k) => {
    const e = edits[r.id]
    if (!e) return r
    const from = list[k - 1]?.endS ?? 0
    const to = list[k + 1]?.startS ?? Infinity
    const clamp = (s: number) => Math.min(to, Math.max(from, s))
    const startS = clamp(r.startS + (e.startShiftM ?? 0))
    const endS = Math.max(startS, clamp(r.endS + (e.endShiftM ?? 0)))
    return { ...r, startS, endS, startPct: pctOf(e.startPct ?? r.startPct), endPct: pctOf(e.endPct ?? r.endPct) }
  })
}

/**
 * The plan with the driver's edits applied.
 *
 * @param plan - The default plan.
 * @param edits - Edits by ribbon id.
 * @returns The plan to drive.
 */
export function applyInputEdits(plan: InputPlan, edits: Readonly<Record<string, RibbonEdit>>): InputPlan {
  // Brake and throttle ribbons keep to themselves; the two kinds may overlap.
  return { brakes: editKind(plan.brakes, edits), throttles: editKind(plan.throttles, edits) }
}
