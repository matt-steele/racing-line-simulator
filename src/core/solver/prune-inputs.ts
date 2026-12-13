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
 * @returns The largest distance from the line, metres.
 */
function strayOf(setup: GhostSetup, plan: InputPlan, startSpeed: number): number {
  // A drive without recording, stopping once it is past the tolerance.
  const to = setup.track.s.length - 1
  return drive(ghostEnv(setup, plan), { from: 0, to, limit: PRUNED_TOLERANCE_M }, { n: 0, psi: 0, v: startSpeed, t: 0 }).maxDev
}

/**
 * Drops light braking dabs and their throttle ribbons when the ghost holds the line without them.
 * The first braking zone always stays. First every light dab goes at once; if that strays, only
 * the dabs tuned to no braking at all go; if that strays too, the plan is kept as it is.
 *
 * @param setup - The prepared line and car.
 * @param tuned - The tuned plan and its ribbon pairs in driving order.
 * @param tuned.plan - The tuned plan.
 * @param tuned.pairs - Its ribbon pairs.
 * @param startSpeed - Speed at the start, m/s.
 * @returns The plan with the unneeded ribbons dropped.
 */
export function pruneInputs(setup: GhostSetup, tuned: { plan: InputPlan; pairs: readonly RibbonPair[] }, startSpeed: number): InputPlan {
  // Step 1: the light dabs and the empty ones, past the first braking zone.
  const byId = new Map(tuned.plan.brakes.map((r) => [r.id, r]))
  const first = tuned.pairs.find((p) => p.brakeId)
  const dabs = tuned.pairs.filter((p) => p !== first && p.brakeId)
  const light = dabs.filter((p) => Math.max(byId.get(p.brakeId!)!.startPct, byId.get(p.brakeId!)!.endPct) <= LIGHT_BRAKE_PCT)
  const empty = light.filter((p) => Math.max(byId.get(p.brakeId!)!.startPct, byId.get(p.brakeId!)!.endPct) === 0)
  // Step 2: the biggest cut that still holds the line.
  for (const drop of [light, empty]) {
    if (drop.length === 0) continue
    const plan = without(tuned.plan, drop)
    if (strayOf(setup, plan, startSpeed) <= PRUNED_TOLERANCE_M) return plan
  }
  return tuned.plan
}
