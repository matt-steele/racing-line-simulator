/**
 * The speed trace when the car follows the driver's pedal plan (INP-1 to INP-4).
 *
 * On the throttle the car runs flat out, lifting (never braking) to stay within
 * what the corner ahead allows. From a brake point it brakes at the grip limit
 * (tapering through any trail-brake zone) until it is slow enough for the corner
 * or it reaches turn-in, rides the limit through the corner, and is back on the
 * throttle at the throttle point. Whenever it carries more speed than it can shed in time for
 * what is ahead (more than the fastest run's braking envelope), it has
 * overcooked: like an experienced driver it abandons the plan, brakes hard,
 * scrubs down to what the corner allows and over-slows below the corner's limit
 * to stay on the track, so it leaves with less speed. The event is recorded.
 *
 * Because the trace never rises above the braking envelope and never accelerates
 * harder than the forward sweep, a plan is never faster than the fastest run.
 *
 * @module core/solver/user-plan
 */
import type { BrakeZone } from './contract'
import type { SweepContext } from './sweeps'
import { dragAccel, powerAccel } from './vehicle-model'

/** An overcooked driver slows to this share of the corner's limit speed to be sure of staying on the track. */
export const OVERSLOW_FACTOR = 0.9

/** Speed the plan asks for above the braking envelope, summed over consecutive steps, m/s, that the driver absorbs by easing off rather than overcooking. */
const OVERCOOK_TOLERANCE = 0.3

/** How far past turn-in the braking target looks for the corner's slowest point, in samples (2 m at 0.1 m). */
const TURN_IN_LOOKAHEAD = 20

/** How far ahead an overcook outside any zone looks for the corner it is trying to make, in samples. */
const LOOKAHEAD_SAMPLES = 400

/** A brake zone on the solver grid: sample indices instead of distances. */
export interface GridZone {
  /** The zone's id. */
  readonly id: string
  /** Brake point index. */
  readonly brake: number
  /** Index where braking ends: trail end if set, else turn-in. */
  readonly brakeEnd: number
  /** Trail-brake taper start index, or -1 without trail-brake. */
  readonly trailStart: number
  /** Throttle point index. */
  readonly throttle: number
  /** Slowest cornering limit from the brake point to just past turn-in, m/s: the speed braking aims for. */
  readonly needed: number
}

/** An overcook found during the sweep, in sample indices. */
export interface RawOvercook {
  /** The zone's id, or null outside every zone. */
  readonly zoneId: string | null
  /** Sample where the car was first too fast. */
  readonly start: number
  /** Sample of the slowest point it was trying to make. */
  readonly corner: number
  /** Speed above the braking envelope there, m/s. */
  readonly excess: number
  /** Where the stretch used for its time cost starts: the zone's brake point, or the overcook itself. */
  readonly from: number
}

/** Where the car is while it recovers from an overcook. */
interface Recovery {
  /** Speed it is slowing to, m/s. */
  readonly target: number
  /** Sample until which it brakes or holds instead of following the plan. */
  readonly until: number
}

/**
 * Index of the lowest value in a stretch of an array.
 *
 * @param values - The array.
 * @param from - First index.
 * @param to - Last index, inclusive.
 * @returns The index of the minimum.
 */
function argMin(values: Float64Array, from: number, to: number): number {
  // A plain scan.
  let best = from
  for (let k = from; k <= to; k++) if (values[k]! < values[best]!) best = k
  return best
}

/**
 * Converts plan zones from distances to grid indices, with the speed each aims for.
 *
 * @param zones - Zones in metres along the line.
 * @param stepM - Grid spacing, metres.
 * @param limit - Cornering limit at each sample, m/s.
 * @returns The zones on the grid.
 */
export function toGridZones(zones: readonly BrakeZone[], stepM: number, limit: Float64Array): GridZone[] {
  // Round each distance to the nearest sample, inside the grid.
  const last = limit.length - 1
  const at = (s: number) => Math.min(last, Math.max(0, Math.round(s / stepM)))
  return zones.map((z) => {
    const brake = at(z.brakeS)
    const throttle = Math.max(brake, at(z.throttleS))
    const trail = z.trailStartS !== undefined && z.trailEndS !== undefined
    const brakeEnd = trail ? at(z.trailEndS!) : at(z.turnInS)
    const aimTo = Math.max(brake, Math.min(throttle, brakeEnd + TURN_IN_LOOKAHEAD))
    return { id: z.id, brake, brakeEnd, trailStart: trail ? at(z.trailStartS!) : -1, throttle, needed: limit[argMin(limit, brake, aimTo)]! }
  })
}

/**
 * Speed after one step of braking at a share of the grip limit.
 *
 * @param ctx - Sweep context.
 * @param i - Sample index.
 * @param v - Speed, m/s.
 * @param share - Share of the brake limit used, 0 to 1.
 * @returns Speed at the next sample, m/s.
 */
function brakeStep(ctx: SweepContext, i: number, v: number, share: number): number {
  // Tyres, drag and any uphill all slow the car.
  const decel = share * ctx.limits.brake(i, v) + dragAccel(ctx.car, v) - ctx.limits.gravityAlong(i)
  return Math.sqrt(Math.max(0, v * v - 2 * decel * ctx.stepM))
}

/**
 * Speed after one step at full throttle.
 *
 * @param ctx - Sweep context.
 * @param i - Sample index.
 * @param v - Speed, m/s.
 * @returns Speed at the next sample, m/s.
 */
function throttleStep(ctx: SweepContext, i: number, v: number): number {
  // Engine push, capped by the tyres, less drag, plus gravity along the track.
  const accel = Math.min(powerAccel(ctx.car, v), ctx.limits.drive(i, v)) - dragAccel(ctx.car, v) + ctx.limits.gravityAlong(i)
  return Math.sqrt(Math.max(0, v * v + 2 * accel * ctx.stepM))
}

/**
 * Brake share at a sample inside a zone: full, then tapering linearly to none through the trail-brake stretch.
 *
 * @param zone - The zone.
 * @param i - Sample index.
 * @returns Share of the brake limit, 0 to 1.
 */
function brakeShare(zone: GridZone, i: number): number {
  // Before the taper, or with no trail markers, braking is full.
  if (zone.trailStart < 0 || i < zone.trailStart) return 1
  const span = zone.brakeEnd - zone.trailStart
  return span > 0 ? Math.max(0, 1 - (i - zone.trailStart) / span) : 0
}

/** What a plan step needs: the sweep context and the braking envelope at each sample. */
interface PlanContext {
  /** Sweep context. */
  readonly ctx: SweepContext
  /** The fastest run's braking envelope at each sample, m/s. */
  readonly envelope: Float64Array
}

/**
 * Mid-corner, between turn-in and the throttle point: the driver holds the car at the
 * limit with part throttle or a touch of brake, as fast as the corner allows and no faster.
 *
 * @param run - Sweep context and braking envelope.
 * @param i - Sample index.
 * @param v - Speed now, m/s.
 * @returns Speed at the next sample, m/s.
 */
function midCornerStep(run: PlanContext, i: number, v: number): number {
  // As fast as the engine allows, but never above what the corner ahead allows.
  return Math.min(throttleStep(run.ctx, i, v), run.envelope[i + 1]!)
}

/**
 * On the throttle, outside the brake zones: flat out, but the driver lifts (never brakes) to
 * stay within what the corner ahead allows. A lift can only shed what drag and gravity take
 * away, so a corner that needs braking here overcooks.
 *
 * @param run - Sweep context and braking envelope.
 * @param i - Sample index.
 * @param v - Speed now, m/s.
 * @returns Speed at the next sample, m/s.
 */
function onThrottleStep(run: PlanContext, i: number, v: number): number {
  // No faster than the envelope, and no slower than coasting.
  return Math.max(brakeStep(run.ctx, i, v, 0), Math.min(throttleStep(run.ctx, i, v), run.envelope[i + 1]!))
}

/**
 * The speed the plan asks for at the next sample, before any overcook check.
 *
 * @param run - Sweep context and braking envelope.
 * @param zone - The zone the car is in, if any.
 * @param i - Sample index.
 * @param v - Speed now, m/s.
 * @returns Planned speed at the next sample, m/s.
 */
function plannedStep(run: PlanContext, zone: GridZone | undefined, i: number, v: number): number {
  // Step 1: outside a zone, or past its throttle point, the car is on the throttle.
  if (!zone || i < zone.brake || i >= zone.throttle) return onThrottleStep(run, i, v)
  // Step 2: brake until slow enough for the corner or until turn-in, never below the target; early, hold the speed.
  if (i < zone.brakeEnd) return v > zone.needed ? Math.max(zone.needed, brakeStep(run.ctx, i, v, brakeShare(zone, i))) : v
  // Step 3: from turn-in to the throttle point, ride the limit.
  return midCornerStep(run, i, v)
}

/**
 * The speed an overcooked car asks for: hard braking down to its over-slow target, then holding it.
 *
 * @param ctx - Sweep context.
 * @param recovery - The recovery in progress.
 * @param i - Sample index.
 * @param v - Speed now, m/s.
 * @returns Speed at the next sample, m/s.
 */
function recoveryStep(ctx: SweepContext, recovery: Recovery, i: number, v: number): number {
  // Brake hard while above the target, then hold it.
  return v > recovery.target ? Math.max(recovery.target, brakeStep(ctx, i, v, 1)) : v
}

/** The result of a plan sweep. */
export interface PlanTrace {
  /** Speed at each sample, m/s. */
  readonly speed: Float64Array
  /** Overcooks found, in driving order. */
  readonly overcooks: readonly RawOvercook[]
}

/**
 * Starts a recovery when the car is too fast for what is ahead.
 *
 * @param limit - Cornering limit at each sample, m/s.
 * @param zone - The zone the car is in, if any.
 * @param at - Sample where the car is too fast.
 * @returns The recovery, and the corner sample it aims at.
 */
function startRecovery(limit: Float64Array, zone: GridZone | undefined, at: number): { recovery: Recovery; corner: number } {
  // The corner to make: the slowest point up to the zone's throttle point, or a little way ahead outside zones.
  const end = Math.min(limit.length - 1, zone && zone.throttle > at ? zone.throttle : at + LOOKAHEAD_SAMPLES)
  const corner = argMin(limit, at, end)
  return { recovery: { target: OVERSLOW_FACTOR * limit[corner]!, until: Math.max(corner, zone?.throttle ?? 0) }, corner }
}

/** What the sweep carries from one sample to the next. */
interface SweepState {
  /** The recovery in progress, or null while following the plan. */
  recovery: Recovery | null
  /** Overcooks found so far. */
  readonly overcooks: RawOvercook[]
  /** Speed asked for above the envelope over the current run of capped steps, m/s. */
  excess: number
}

/**
 * Checks one step for an overcook: more speed than the braking envelope allows. On the first
 * such step the car abandons the plan and starts recovering, and the event is recorded.
 *
 * @param state - The sweep state, updated in place.
 * @param zone - The zone covering this sample, if any.
 * @param step - The step: index, wanted speed and the envelope and limit arrays.
 * @param step.i - Sample index.
 * @param step.wanted - Speed the plan asks for at the next sample, m/s.
 * @param step.envelope - The braking envelope, m/s.
 * @param step.limit - The cornering limit, m/s.
 */
function checkOvercook(state: SweepState, zone: GridZone | undefined, step: { i: number; wanted: number; envelope: Float64Array; limit: Float64Array }) {
  // Step 1: within the envelope, or only a little over it for a few steps (easing off), all is well.
  const { i, wanted, envelope, limit } = step
  const over = wanted - envelope[i + 1]!
  state.excess = over > 0 ? state.excess + over : 0
  if (state.recovery || state.excess <= OVERCOOK_TOLERANCE) return
  // Step 2: too fast: recover toward the corner ahead and record it against the zone it spoils, if any.
  const inZone = zone && i < zone.throttle ? zone : undefined
  const started = startRecovery(limit, zone, i + 1)
  state.recovery = started.recovery
  state.overcooks.push({ zoneId: inZone?.id ?? null, start: i + 1, corner: started.corner, excess: state.excess, from: inZone ? Math.min(inZone.brake, i + 1) : i + 1 })
}

/**
 * Sweeps forward through the plan.
 *
 * @param ctx - Sweep context.
 * @param envelope - The fastest run's braking envelope at each sample, m/s.
 * @param limit - Cornering limit at each sample, m/s.
 * @param zones - Plan zones on the grid, in driving order.
 * @returns The speed trace and any overcooks.
 */
export function planSweep(ctx: SweepContext, envelope: Float64Array, limit: Float64Array, zones: readonly GridZone[]): PlanTrace {
  // Step 1: a flying start at the fastest arrival the braking envelope allows (SIM-8).
  const speed = new Float64Array(ctx.count)
  const state: SweepState = { recovery: null, overcooks: [], excess: 0 }
  speed[0] = envelope[0]!
  let z = 0
  for (let i = 0; i < ctx.count - 1; i++) {
    // Step 2: move on to the zone that covers this sample, and end a finished recovery.
    while (z < zones.length - 1 && i >= zones[z]!.throttle) z++
    const zone = zones[z]
    if (state.recovery && i >= state.recovery.until) state.recovery = null
    const v = speed[i]!
    const wanted = state.recovery ? recoveryStep(ctx, state.recovery, i, v) : plannedStep({ ctx, envelope }, zone, i, v)
    // Step 3: more than the envelope allows means overcooked; the car never goes above the envelope.
    checkOvercook(state, zone, { i, wanted, envelope, limit })
    speed[i + 1] = Math.min(wanted, envelope[i + 1]!)
  }
  return { speed, overcooks: state.overcooks }
}
