/**
 * The ghost car (INP-4): a point mass that follows the driver's pedals and steers to follow
 * the planned line. Cornering, braking and throttle share one friction circle, and holding the
 * line comes first: when the tyres cannot give the turn the line needs, the car turns as much
 * as they allow and runs wide, off the line and perhaps off the track onto lower grip.
 *
 * The car's place is kept relative to the planned line: its sideways offset n (positive left)
 * and its heading relative to the line ψ. Per step Δs along the line, with line curvature κ:
 * the car covers Δl = Δs (1 − κ n) / cos ψ, ψ changes by κ_car Δl − κ Δs, and n by (1 − κ n) tan ψ Δs.
 *
 * @module core/solver/ghost-step
 */
import type { GripModel, GripState } from '@core/grip'
import type { VehicleParams } from '@core/vehicle'
import { GRAVITY } from './constants'
import type { GhostTrack } from './ghost-track'
import type { PedalLevels } from './pedal-levels'
import { dragAccel, powerAccel, tractionAccel } from './vehicle-model'

/** How hard the ghost steers back toward the line per metre of offset, 1/m². */
const STEER_GAIN = 0.2
/** How hard it damps its heading toward the line's, 1/m (critically damped with {@link STEER_GAIN}). */
const STEER_DAMPING = 2 * Math.sqrt(STEER_GAIN)
/** Grip off the track, relative to the track's: grass or gravel. */
export const OFF_TRACK_GRIP = 0.5
/** How far past the track edge the car can go before the barrier stops it running wider, metres. */
export const RUNOFF_M = 2.5
/** Speed scrubbed per metre while sliding along the barrier, m/s per metre. */
const BARRIER_SCRUB = 1.5
/** Slowest the car ever goes, m/s, so time stays finite. */
const MIN_SPEED = 1

/** The ghost car at one sample. */
export interface GhostState {
  /** Offset from the planned line, metres; positive is left. */
  readonly n: number
  /** Heading relative to the planned line, radians; positive points left of it. */
  readonly psi: number
  /** Speed, m/s. */
  readonly v: number
  /** Time since the start, seconds. */
  readonly t: number
}

/** What the ghost drives on and with. */
export interface GhostEnv {
  /** The planned line and the track beside it. */
  readonly track: GhostTrack
  /** The car. */
  readonly car: VehicleParams
  /** The grip model (SIM-7). */
  readonly grip: GripModel
  /** The driver's pedals at each sample. */
  readonly pedals: PedalLevels
  /**
   * The most speed the driver allows at each sample, m/s: where the driver's own ribbons are
   * untouched they brake as much as it takes to keep to it (Matt, Dec 13). Absent, or Infinity
   * at a sample, means the ribbons are followed exactly.
   */
  readonly cap?: Float64Array
}

/** Per-sample channels a full run records. */
export interface GhostTrace {
  /** Offset from the planned line, metres. */
  readonly n: Float64Array
  /** Heading relative to the line, radians. */
  readonly psi: Float64Array
  /** Speed, m/s. */
  readonly v: Float64Array
  /** Time, seconds. */
  readonly t: Float64Array
  /** The car's path curvature, 1/m. */
  readonly curvature: Float64Array
  /** Longitudinal acceleration, m/s². */
  readonly accel: Float64Array
  /** 1 where the car is off the track. */
  readonly offTrack: Uint8Array
}

/**
 * Makes an empty trace for a track.
 *
 * @param count - Number of samples.
 * @returns Zeroed channels.
 */
export function emptyTrace(count: number): GhostTrace {
  // One array per channel.
  const f = () => new Float64Array(count)
  return { n: f(), psi: f(), v: f(), t: f(), curvature: f(), accel: f(), offTrack: new Uint8Array(count) }
}

/**
 * The tyres' grip at a sample for a speed, curvature and surface, with the same road load and
 * banking terms as the planned run (SIM-6): load = g cos θ cos φ + v² (κv + κ sin φ), and the
 * tyres' sideways share = v² κ cos φ − g sin φ.
 *
 * @param env - The ghost's world.
 * @param i - Sample index.
 * @param at - Speed, the car's curvature and whether it is off the track.
 * @param at.v - Speed, m/s.
 * @param at.kc - The car's path curvature, 1/m.
 * @param at.off - True when off the track.
 * @returns The grip state, with the tyres' sideways share as its lateral acceleration.
 */
function gripState(env: GhostEnv, i: number, at: { v: number; kc: number; off: boolean }): GripState {
  // Off the track the surface grips less.
  const g = env.track
  const bank = g.crossSlope[i]!
  const v2 = at.v * at.v
  const loadAccel = GRAVITY * Math.cos(g.slope[i]!) * Math.cos(bank) + v2 * (g.verticalCurvature[i]! + at.kc * Math.sin(bank))
  const lateralAccel = v2 * at.kc * Math.cos(bank) - GRAVITY * Math.sin(bank)
  return { car: env.car, speed: at.v, loadAccel, gripFactor: g.gripFactor[i]! * (at.off ? OFF_TRACK_GRIP : 1), lateralAccel }
}

/**
 * Turn and push for one step: the curvature the car manages and its longitudinal acceleration.
 *
 * @param env - The ghost's world.
 * @param i - Sample index.
 * @param s - The car now.
 * @param off - True when off the track.
 * @returns The car's curvature (1/m) and acceleration (m/s²).
 */
function controls(env: GhostEnv, i: number, s: GhostState, off: boolean): { kc: number; a: number } {
  // Step 1: the curvature that holds the line, plus a pull back toward it.
  const g = env.track
  const k = g.curvature[i]!
  const scale = Math.max(0.2, 1 - k * s.n)
  const wanted = (k * Math.cos(s.psi)) / scale - STEER_GAIN * s.n - STEER_DAMPING * s.psi
  // Step 2: turning comes first, up to the sideways grip the tyres have (banking helps or hurts).
  const bank = g.crossSlope[i]!
  const v2c = s.v * s.v * Math.cos(bank)
  const most = env.grip.lateralLimit(gripState(env, i, { v: s.v, kc: wanted, off }))
  const lean = GRAVITY * Math.sin(bank)
  const kc = Math.max((lean - most) / v2c, Math.min((lean + most) / v2c, wanted))
  // Step 3: brake and throttle get the grip left over; 100% brake is the straight-line limit.
  const left = gripState(env, i, { v: s.v, kc, off })
  // A pedal that is off needs no grip worked out, which keeps the step cheap.
  const pressure = env.pedals.brake[i]!
  const throttle = env.pedals.throttle[i]!
  const brake = pressure > 0 ? Math.min(pressure * env.grip.brakeLimit({ ...left, lateralAccel: 0 }), env.grip.brakeLimit(left)) : 0
  const drive = throttle > 0 ? throttle * Math.min(tractionAccel(env.car, env.grip.driveLimit(left)), powerAccel(env.car, s.v)) : 0
  const resist = dragAccel(env.car, s.v) + GRAVITY * Math.sin(g.slope[i]!)
  // Step 4: over the driver's limit, off the throttle and onto the brake as hard as it takes.
  const cap = env.cap?.[i + 1] ?? Infinity
  if (s.v <= cap) return { kc, a: drive - brake - resist }
  const need = (s.v * s.v - cap * cap) / (2 * g.stepM) - resist
  return { kc, a: -Math.min(Math.max(brake, need), env.grip.brakeLimit(left)) - resist }
}

/**
 * Moves the ghost one grid step forward.
 *
 * @param env - The ghost's world.
 * @param i - Sample index the step starts from.
 * @param s - The car at sample i.
 * @param trace - Where to record sample i's channels, if recording.
 * @returns The car at sample i + 1.
 */
export function step(env: GhostEnv, i: number, s: GhostState, trace?: GhostTrace): GhostState {
  // Step 1: where it is, and what it can do there.
  const g = env.track
  const off = Math.abs(g.lineOffset[i]! + s.n) > g.halfWidth[i]!
  const { kc, a } = controls(env, i, s, off)
  // Step 2: move along: path length, speed, time, heading and offset.
  const k = g.curvature[i]!
  const scale = Math.max(0.2, 1 - k * s.n)
  const dl = (g.stepM * scale) / Math.max(0.2, Math.cos(s.psi))
  let v = Math.sqrt(Math.max(MIN_SPEED * MIN_SPEED, s.v * s.v + 2 * a * dl))
  const t = s.t + (2 * dl) / (s.v + v)
  let psi = s.psi + kc * dl - k * g.stepM
  let n = s.n + scale * Math.tan(psi) * g.stepM
  // Step 3: the barrier past the run-off stops it going wider, and scrubs speed.
  const edge = g.halfWidth[i + 1]! + RUNOFF_M
  const across = g.lineOffset[i + 1]! + n
  if (Math.abs(across) > edge) {
    n = Math.sign(across) * edge - g.lineOffset[i + 1]!
    psi = 0
    v = Math.max(MIN_SPEED, v - BARRIER_SCRUB * dl)
  }
  if (trace) record(trace, i, { s, kc, a, off })
  return { n, psi, v, t }
}

/**
 * Records one sample's channels.
 *
 * @param trace - The trace.
 * @param i - Sample index.
 * @param at - The car and its controls there.
 * @param at.s - The car.
 * @param at.kc - Its curvature, 1/m.
 * @param at.a - Its acceleration, m/s².
 * @param at.off - True when off the track.
 */
export function record(trace: GhostTrace, i: number, at: { s: GhostState; kc: number; a: number; off: boolean }) {
  // Copy each channel in.
  trace.n[i] = at.s.n
  trace.psi[i] = at.s.psi
  trace.v[i] = at.s.v
  trace.t[i] = at.s.t
  trace.curvature[i] = at.kc
  trace.accel[i] = at.a
  trace.offTrack[i] = at.off ? 1 : 0
}

/**
 * Drives the ghost over a stretch of samples.
 *
 * @param env - The ghost's world.
 * @param range - First and last sample index, and an optional limit on the distance from the line.
 * @param range.from - First sample.
 * @param range.to - Last sample (not stepped from).
 * @param range.limit - Stop early once the car is further than this from the line, metres.
 * @param start - The car at the first sample.
 * @returns The car where it stopped and the largest distance from the line on the way.
 */
export function drive(env: GhostEnv, range: { from: number; to: number; limit?: number }, start: GhostState): { end: GhostState; maxDev: number } {
  // Step through, watching the distance from the line; past the limit the answer is already known.
  const limit = range.limit ?? Infinity
  let s = start
  let maxDev = Math.abs(s.n)
  for (let i = range.from; i < range.to && maxDev <= limit; i++) {
    s = step(env, i, s)
    maxDev = Math.max(maxDev, Math.abs(s.n))
  }
  return { end: s, maxDev }
}
