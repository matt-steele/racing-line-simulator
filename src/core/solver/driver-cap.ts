/**
 * Where the ghost driver adapts (Matt, Dec 13): ribbons the user has not touched are driven like
 * a real driver drives them, braking to a speed rather than pressing a fixed amount, so a car that
 * arrives a little faster still keeps to the line. The user's own changes are followed exactly from
 * where the changed ribbon starts until the next untouched brake ribbon, which is the corner it shapes,
 * so a change shows its cost where it was made and nowhere else.
 *
 * @module core/solver/driver-cap
 */
import type { InputPlan, InputRibbon, SolverResult } from './contract'
import type { GhostSetup } from './ghost-run'
import { withAddedRibbons, type RibbonEdit } from './input-edits'

/** A stretch of the line, metres. */
interface Stretch {
  /** Start. */
  readonly from: number
  /** End, not included. */
  readonly to: number
}

/**
 * The stretch a changed ribbon shapes: from the earlier of its old and new start to the next
 * untouched brake ribbon that starts after both its start and its end.
 *
 * @param r - The ribbon before the change.
 * @param e - The change.
 * @param untouched - Start of every untouched brake ribbon, metres, in order.
 * @returns The stretch, metres.
 */
function shaped(r: InputRibbon, e: RibbonEdit, untouched: readonly number[]): Stretch {
  // A ribbon moved later still shapes the corner it was in.
  const from = Math.min(r.startS, r.startS + (e.startShiftM ?? 0))
  const last = Math.max(from, r.endS, r.endS + (e.endShiftM ?? 0))
  return { from, to: untouched.find((s) => s > last) ?? Infinity }
}

/**
 * The most speed the driver allows at each sample: the fastest run's speed where the ribbons are
 * untouched, and no limit where the user's changes are being followed.
 *
 * @param setup - The prepared line and car.
 * @param plan - The default ribbons.
 * @param edits - The user's changes by ribbon id; none means every ribbon adapts.
 * @param fastest - The fastest run on the same line, sampled on the same grid.
 * @returns The limit at each sample, m/s.
 */
export function driverCap(setup: GhostSetup, plan: InputPlan, edits: Readonly<Record<string, RibbonEdit>>, fastest: SolverResult): Float64Array {
  // Step 1: the stretches the changed ribbons shape.
  const base = withAddedRibbons(plan, edits)
  const untouched = base.brakes.filter((r) => !edits[r.id]).map((r) => r.startS)
  const stretches = [...base.brakes, ...base.throttles].flatMap((r) => (edits[r.id] ? [shaped(r, edits[r.id]!, untouched)] : []))
  // Step 2: the fastest run's speed everywhere else.
  const s = setup.track.s
  const cap = new Float64Array(s.length)
  for (let i = 0; i < s.length; i++) {
    const followed = stretches.some((x) => x.from <= s[i]! && s[i]! < x.to)
    cap[i] = followed ? Infinity : (fastest.samples[i]?.speed ?? Infinity)
  }
  return cap
}
