/**
 * Drops the default ribbons the ghost does not need, so the map shows one brake and one throttle
 * ribbon where a driver would use them, not a cluster of tiny dabs through a long corner (INP-5).
 *
 * The fastest run brakes and lifts in small dabs wherever the line's curvature wobbles. Once
 * tuned, most of those dabs are light: the ghost holds the line without them, because cornering
 * takes its grip first and a throttle the tyres cannot use does nothing.
 *
 * @module core/solver/prune-inputs
 */
import type { InputPlan, InputRibbon } from './contract'
import { ghostEnv, type GhostSetup } from './ghost-run'
import { drive } from './ghost-step'

/** A brake ribbon this light at both ends is a dab worth trying without, percent. */
export const LIGHT_BRAKE_PCT = 30

/** How far from the line the ghost may stray with the dabs gone, metres: a few per cent of a kart track's width, under what is drawn. */
export const PRUNED_TOLERANCE_M = 0.25

/** A tuned ribbon pair: a feature's brake ribbon, if it has one, and its throttle ribbon. */
export interface RibbonPair {
  /** The brake ribbon's id, for a braking zone. */
  readonly brakeId?: string
  /** The throttle ribbon's id. */
  readonly throttleId: string
}

/**
 * The plan without some features' ribbons.
 *
 * @param plan - The plan.
 * @param drop - The pairs to drop.
 * @returns The plan without them.
 */
function without(plan: InputPlan, drop: readonly RibbonPair[]): InputPlan {
  // Both ribbons of a feature go together, so the throttle still lifts at the brakes that stay.
  const ids = new Set(drop.flatMap((p) => (p.brakeId ? [p.brakeId, p.throttleId] : [p.throttleId])))
  const keep = (r: InputRibbon) => !ids.has(r.id)
  return { brakes: plan.brakes.filter(keep), throttles: plan.throttles.filter(keep) }
}

/**
 * How far the ghost strays from the line over the whole lap with a plan.
 *
 * @param setup - The prepared line and car.
 * @param plan - The ribbons.
 * @param startSpeed - Speed at the start, m/s.
 * @param cap - The driver's speed limit at each sample, as untouched ribbons are driven; none when absent.
 * @returns The largest distance from the line, metres.
 */
export function strayOf(setup: GhostSetup, plan: InputPlan, startSpeed: number, cap?: Float64Array): number {
  // A drive without recording, stopping once it is past the tolerance.
  const to = setup.track.s.length - 1
  return drive({ ...ghostEnv(setup, plan), cap }, { from: 0, to, limit: PRUNED_TOLERANCE_M }, { n: 0, psi: 0, v: startSpeed, t: 0 }).maxDev
}

/**
 * Turns brake ribbons tuned to no pressure into what they really are: a lift. The brake ribbon goes,
 * and its corner's throttle ribbon starts where it started instead, so the throttle still comes off
 * there; kept only if the ghost still holds the line.
 *
 * @param setup - The prepared line and car.
 * @param tuned - The tuned plan and its ribbon pairs.
 * @param tuned.plan - The tuned plan.
 * @param tuned.pairs - Its ribbon pairs.
 * @param startSpeed - Speed at the start, m/s.
 * @param cap - The driver's speed limit, as for {@link strayOf}.
 * @returns The plan and pairs, with the empty brake ribbons turned into lifts where that works.
 */
function liftEmpty(setup: GhostSetup, tuned: { plan: InputPlan; pairs: readonly RibbonPair[] }, startSpeed: number, cap?: Float64Array): { plan: InputPlan; pairs: readonly RibbonPair[] } {
  // Step 1: the empty brake ribbons and where each one's throttle ribbon should now start.
  const empty = new Map(tuned.plan.brakes.filter((r) => r.startPct === 0 && r.endPct === 0).map((r) => [r.id, r.startS]))
  if (empty.size === 0) return tuned
  const liftAt = new Map(tuned.pairs.filter((p) => p.brakeId && empty.has(p.brakeId)).map((p) => [p.throttleId, empty.get(p.brakeId!)!]))
  // Step 2: the plan without them, if the ghost still holds the line.
  const throttles = tuned.plan.throttles.map((r) => (liftAt.has(r.id) ? { ...r, startS: Math.min(r.startS, liftAt.get(r.id)!) } : r))
  const plan = { brakes: tuned.plan.brakes.filter((r) => !empty.has(r.id)), throttles }
  if (strayOf(setup, plan, startSpeed, cap) > PRUNED_TOLERANCE_M) return tuned
  return { plan, pairs: tuned.pairs.map((p) => (p.brakeId && empty.has(p.brakeId) ? { throttleId: p.throttleId } : p)) }
}

/**
 * Drops light braking dabs and their throttle ribbons when the ghost holds the line without them.
 * The first braking zone always stays. First every light dab goes at once; if that strays, only
 * the dabs tuned to no braking at all go; if that strays too, the plan is kept as it is.
 *
 * @param setup - The prepared line and car.
 * @param given - The tuned plan and its ribbon pairs in driving order.
 * @param given.plan - The tuned plan.
 * @param given.pairs - Its ribbon pairs.
 * @param startSpeed - Speed at the start, m/s.
 * @param cap - The driver's speed limit, as for {@link strayOf}.
 * @returns The plan with the unneeded ribbons dropped.
 */
export function pruneInputs(setup: GhostSetup, given: { plan: InputPlan; pairs: readonly RibbonPair[] }, startSpeed: number, cap?: Float64Array): InputPlan {
  // Step 1: brake ribbons tuned to no pressure become lifts; then the light dabs and the empty ones, past the first braking zone.
  const tuned = liftEmpty(setup, given, startSpeed, cap)
  const byId = new Map(tuned.plan.brakes.map((r) => [r.id, r]))
  const first = tuned.pairs.find((p) => p.brakeId)
  const dabs = tuned.pairs.filter((p) => p !== first && p.brakeId)
  const light = dabs.filter((p) => Math.max(byId.get(p.brakeId!)!.startPct, byId.get(p.brakeId!)!.endPct) <= LIGHT_BRAKE_PCT)
  const empty = light.filter((p) => Math.max(byId.get(p.brakeId!)!.startPct, byId.get(p.brakeId!)!.endPct) === 0)
  // Step 2: the biggest cut that still holds the line.
  for (const drop of [light, empty]) {
    if (drop.length === 0) continue
    const plan = without(tuned.plan, drop)
    if (strayOf(setup, plan, startSpeed, cap) <= PRUNED_TOLERANCE_M) return plan
  }
  return tuned.plan
}
