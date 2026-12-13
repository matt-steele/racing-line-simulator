/**
 * Runs the car along the line following the driver's pedal plan, and prices each
 * overcook against the fastest run (INP-1 to INP-4, SIM-1).
 *
 * @module core/solver/plan-run
 */
import type { DriverPlan, OvercookEvent } from './contract'
import { backwardSweep, forwardSweep, limitProfile, type SweepContext } from './sweeps'
import { planSweep, toGridZones, type RawOvercook } from './user-plan'

/** Speeds within this of each other, m/s, count as the plan having caught up with the fastest run. */
const CAUGHT_UP = 0.05

/** The speed trace for a plan, and its overcooks. */
export interface PlanRun {
  /** Speed at each sample, m/s. */
  readonly speed: Float64Array
  /** Overcooks in driving order, priced in seconds. */
  readonly events: readonly OvercookEvent[]
}

/**
 * Elapsed time at each sample of a speed trace.
 *
 * @param speed - Speed at each sample, m/s.
 * @param stepM - Grid spacing, metres.
 * @returns Time at each sample, seconds from the first.
 */
function elapsed(speed: Float64Array, stepM: number): Float64Array {
  // Time grows by Δs over the average speed of each step.
  const t = new Float64Array(speed.length)
  for (let i = 1; i < speed.length; i++) t[i] = t[i - 1]! + (2 * stepM) / Math.max(1e-6, speed[i - 1]! + speed[i]!)
  return t
}

/**
 * Where the cost of an overcook ends: once the plan is back up to the fastest run's speed
 * after the corner, or at the next overcook, whichever comes first.
 *
 * @param plan - The plan's speed trace.
 * @param fastest - The fastest run's speed trace.
 * @param raw - The overcook.
 * @param next - Where the next overcook's stretch starts, or the last sample.
 * @returns The sample where the stretch ends.
 */
function costEnd(plan: Float64Array, fastest: Float64Array, raw: RawOvercook, next: number): number {
  // Walk on from the corner until the plan has caught up.
  let k = raw.corner
  while (k < next && fastest[k]! - plan[k]! > CAUGHT_UP) k++
  return k
}

/**
 * Prices each overcook as the time lost against the fastest run over its stretch.
 *
 * @param raws - The overcooks found by the sweep, in driving order.
 * @param plan - The plan's speed trace.
 * @param fastest - The fastest run's speed trace.
 * @param stepM - Grid spacing, metres.
 * @returns The events, with distances in metres.
 */
function priceOvercooks(raws: readonly RawOvercook[], plan: Float64Array, fastest: Float64Array, stepM: number): OvercookEvent[] {
  // Step 1: elapsed time along both traces.
  const tPlan = elapsed(plan, stepM)
  const tFast = elapsed(fastest, stepM)
  // Step 2: each event's cost is how much longer the plan took over its stretch.
  return raws.map((raw, n) => {
    const next = raws[n + 1]?.from ?? plan.length - 1
    const end = costEnd(plan, fastest, raw, next)
    const lost = tPlan[end]! - tPlan[raw.from]! - (tFast[end]! - tFast[raw.from]!)
    return { zoneId: raw.zoneId, startS: raw.start * stepM, cornerS: raw.corner * stepM, excessSpeed: raw.excess, timeLostS: Math.max(0, lost) }
  })
}

/**
 * The speed trace when the car follows a pedal plan, with its overcooks.
 *
 * The plan runs under the same braking envelope as the fastest run, so it is never faster.
 *
 * @param ctx - Sweep context.
 * @param plan - The driver's pedal plan.
 * @returns Speed at each sample and the priced overcooks.
 */
export function planRun(ctx: SweepContext, plan: DriverPlan): PlanRun {
  // Step 1: cornering limit, braking envelope and the fastest run, as the plain solve does (SIM-8).
  const limit = limitProfile(ctx)
  const envelope = backwardSweep(ctx, limit)
  const fastest = forwardSweep(ctx, envelope, envelope[0]!)
  // Step 2: follow the plan under the envelope, then price what it cost.
  const trace = planSweep(ctx, envelope, limit, toGridZones(plan.zones, ctx.stepM, limit))
  return { speed: trace.speed, events: priceOvercooks(trace.overcooks, trace.speed, fastest, ctx.stepM) }
}
