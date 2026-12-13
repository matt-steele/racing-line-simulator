/**
 * The driver's changes to the default ribbons (INP-1, INP-2): each ribbon point's shift from
 * its default place, in metres along the line, and its pedal value. Shifts keep their meaning
 * when the line changes and the defaults move with it.
 *
 * @module core/solver/input-edits
 */
import type { InputPlan, InputRibbon, RibbonKind } from './contract'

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
  /** True when the user removed this default ribbon (Matt, Dec 13). */
  readonly removed?: boolean
  /** For a ribbon the user added, where it was added: shifts and values above apply to it like to a default. */
  readonly added?: AddedRibbon
}

/** A ribbon the user added by tapping the line, before any shift. */
export interface AddedRibbon {
  /** Which pedal it sets. */
  readonly kind: RibbonKind
  /** Where it starts, metres along the line. */
  readonly startS: number
  /** Where it ends, metres along the line. */
  readonly endS: number
  /** Pedal value at the start, 0 to 100. */
  readonly startPct: number
  /** Pedal value at the end, 0 to 100. */
  readonly endPct: number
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
 * The default plan with the user's added ribbons put in, each among its kind in driving order,
 * before any shift: what the sliders measure from (Matt, Dec 13).
 *
 * @param plan - The default plan.
 * @param edits - Edits by ribbon id; those with `added` are the user's ribbons.
 * @returns The plan the edits apply to.
 */
export function withAddedRibbons(plan: InputPlan, edits: Readonly<Record<string, RibbonEdit>>): InputPlan {
  // Step 1: the added ribbons, as ribbons.
  const added = Object.entries(edits).flatMap(([id, e]) => (e.added ? [{ id, ...e.added }] : []))
  if (added.length === 0) return plan
  // Step 2: each kind's ribbons in driving order.
  const kind = (list: readonly InputRibbon[], k: RibbonKind) => [...list, ...added.filter((r) => r.kind === k)].sort((a, b) => a.startS - b.startS)
  return { brakes: kind(plan.brakes, 'brake'), throttles: kind(plan.throttles, 'throttle') }
}

/**
 * The plan with the driver's edits applied: added ribbons in, removed ones out, the rest shifted and set.
 *
 * @param plan - The default plan.
 * @param edits - Edits by ribbon id.
 * @returns The plan to drive.
 */
export function applyInputEdits(plan: InputPlan, edits: Readonly<Record<string, RibbonEdit>>): InputPlan {
  // Brake and throttle ribbons keep to themselves; the two kinds may overlap. A removed ribbon still bounds its neighbours' room.
  const base = withAddedRibbons(plan, edits)
  const kept = (list: InputRibbon[]) => list.filter((r) => !edits[r.id]?.removed)
  return { brakes: kept(editKind(base.brakes, edits)), throttles: kept(editKind(base.throttles, edits)) }
}
