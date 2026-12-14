/**
 * The ghost car (INP-4): a point mass that follows the driver's pedals and steers to follow
 * the planned line. Cornering, braking and throttle share one friction circle. Braking and turning
 * share it in proportion; the throttle gets what turning leaves. When the tyres cannot give the turn
 * the line needs, the car runs wide, off the line and perhaps off the track onto lower grip.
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
import { powerAccel, resistAccel, tractionAccel } from './vehicle-model'

/** How hard the ghost steers back toward the line per metre of offset, 1/m². */
const STEER_GAIN = 0.2
/** How hard it damps its heading toward the line's, 1/m (critically damped with {@link STEER_GAIN}). */
const STEER_DAMPING = 2 * Math.sqrt(STEER_GAIN)
/** Grip off the track, relative to the track's: grass or gravel. */
export const OFF_TRACK_GRIP = 0.35
/**
 * How hard grass or gravel drags the car back while it is off the track at speed, m/s² (about a sixth of a g):
 * running wide costs real time, not just a wider line (Matt, Dec 14).
 */
export const OFF_TRACK_DRAG = 1.5
/**
 * Speed at which the grass drags with all of {@link OFF_TRACK_DRAG}, m/s. Slower, it drags in proportion:
 * the drag is the tyres ploughing through the grass, which eases as the car slows. A flat drag left a
 * kart on the grass at a walking pace with its little off-track traction all spent against it.
 */
const OFF_TRACK_DRAG_SPEED = 10
/** How far past the track edge the car can go before the barrier stops it running wider, metres. */
export const RUNOFF_M = 2.5
/** Share of its speed the car loses per metre while sliding along the barrier: hard at speed, gentle at a crawl. */
const BARRIER_SCRUB = 0.05
/**
 * Largest road-wheel angle, radians (30°): with the wheelbase, the tightest turn the car can make.
 * Without it, a ghost crawling back from the grass asked the tyres for full grip sideways at walking
 * pace, and cornering scrub held it there (Dec 14).
 */
const MAX_WHEEL_ANGLE_RAD = Math.PI / 6
/** Slowest the car ever goes, m/s, so time stays finite. */
const MIN_SPEED = 1
/**
 * Below this speed the driver lets go of the brake and is back on full throttle (Matt, Dec 13):
 * after braking to a crawl or sliding into the barrier, nobody holds the brake at a standstill or
 * sits still waiting for the next throttle marker. Without it the car crawled at {@link MIN_SPEED}
 * and moving a brake end 3 m could cost 27 s. m/s.
 */
export const RECOVER_SPEED = 5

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
 * @param at - Speed, the car's curvature and how much of it is off the track.
 * @param at.v - Speed, m/s.
 * @param at.kc - The car's path curvature, 1/m.
 * @param at.off - Share of the car off the track, 0 to 1.
 * @returns The grip state, with the tyres' sideways share as its lateral acceleration.
 */
function gripState(env: GhostEnv, i: number, at: { v: number; kc: number; off: number }): GripState {
  // Off the track the surface grips less.
  const g = env.track
  const bank = g.crossSlope[i]!
  const v2 = at.v * at.v
  const loadAccel = GRAVITY * Math.cos(g.slope[i]!) * Math.cos(bank) + v2 * (g.verticalCurvature[i]! + at.kc * Math.sin(bank))
  const lateralAccel = v2 * at.kc * Math.cos(bank) - GRAVITY * Math.sin(bank)
  return { car: env.car, speed: at.v, loadAccel, gripFactor: g.gripFactor[i]! * (1 - at.off * (1 - OFF_TRACK_GRIP)), lateralAccel }
}

/**
 * Shares the tyres between turning and braking (Matt, Dec 13). When the two together ask for more
 * than the friction circle (an ellipse, for a car that brakes harder than it turns) holds, both are scaled back along the asked-for direction, as a tyre does:
 * the car runs a little wide and still slows. Giving turning all of it instead left nothing for the
 * brake at the limit, so a car that arrived a fraction too fast could not slow at all, and one a
 * fraction slower braked to a crawl: a 1 m change to a brake marker could cost seconds.
 *
 * @param lateral - Sideways grip the line asks for, m/s², signed.
 * @param brake - Braking asked for, m/s².
 * @param most - The friction circle's radius sideways, m/s².
 * @param brakeMost - Its reach along the car for braking, m/s²: further when the car brakes harder than it turns.
 * @returns The sideways and braking grip the car gets, m/s².
 */
function shareGrip(lateral: number, brake: number, most: number, brakeMost: number): { lateral: number; brake: number } {
  // Inside the ellipse both are met; outside, both shrink by the same factor.
  const asked = Math.hypot(lateral / most, brakeMost > 0 ? brake / brakeMost : 0)
  if (asked <= 1 || asked === 0 || most === 0) return { lateral, brake }
  const f = 1 / asked
  return { lateral: lateral * f, brake: brake * f }
}

/**
 * Turn and push for one step: the curvature the car manages and its longitudinal acceleration.
 *
 * @param env - The ghost's world.
 * @param i - Sample index.
 * @param s - The car now.
 * @param off - Share of the car off the track, 0 to 1: the grass takes hold wheel by wheel.
 * @returns The car's curvature (1/m) and acceleration (m/s²).
 */
function controls(env: GhostEnv, i: number, s: GhostState, off: number): { kc: number; a: number } {
  // Step 1: the curvature that holds the line, plus a pull back toward it.
  const g = env.track
  const k = g.curvature[i]!
  const scale = Math.max(0.2, 1 - k * s.n)
  const wanted = (k * Math.cos(s.psi)) / scale - STEER_GAIN * s.n - STEER_DAMPING * s.psi
  // Step 2: a car slowed to a crawl is off the brake and on full throttle.
  const crawling = s.v < RECOVER_SPEED
  const pressure = crawling ? 0 : env.pedals.brake[i]!
  const throttle = crawling ? 1 : env.pedals.throttle[i]!
  // Step 3: turning and braking share the friction circle; with the brake off, turning comes first (banking helps or hurts).
  const bank = g.crossSlope[i]!
  const v2c = s.v * s.v * Math.cos(bank)
  const here = gripState(env, i, { v: s.v, kc: wanted, off })
  const most = env.grip.lateralLimit(here)
  const lean = GRAVITY * Math.sin(bank)
  const asked = pressure > 0 ? pressure * env.grip.brakeLimit({ ...here, lateralAccel: 0 }) : 0
  const shared = shareGrip(v2c * wanted - lean, asked, most, env.grip.brakeLimit({ ...here, lateralAccel: 0 }))
  // The steering lock caps the turn too: at a crawl the tyres could turn the car on the spot, the wheels cannot.
  const lock = Math.tan(MAX_WHEEL_ANGLE_RAD) / env.car.wheelbaseM
  const kc = Math.max(-lock, (lean - most) / v2c, Math.min(lock, (lean + most) / v2c, (shared.lateral + lean) / v2c))
  // Step 4: the throttle gets what turning leaves.
  const left = gripState(env, i, { v: s.v, kc, off })
  const brake = shared.brake
  const drive = throttle > 0 ? throttle * Math.min(tractionAccel(env.car, env.grip.driveLimit(left)), powerAccel(env.car, s.v)) : 0
  const resist = resistAccel(env.car, s.v, s.v * s.v * kc) + GRAVITY * Math.sin(g.slope[i]!) + (off * OFF_TRACK_DRAG * Math.min(s.v, OFF_TRACK_DRAG_SPEED)) / OFF_TRACK_DRAG_SPEED
  // Step 5: over the driver's limit, off the throttle and onto the brake as hard as it takes.
  const cap = env.cap?.[i + 1] ?? Infinity
  if (s.v <= cap) return { kc, a: drive - brake - resist }
  const need = (s.v * s.v - cap * cap) / (2 * g.stepM) - resist
  return { kc, a: -Math.min(Math.max(brake, need), env.grip.brakeLimit(left)) - resist }
}

/**
 * How much of the car is off the track: none while its outer wheels are on, half with its centre on
 * the edge, all once its inner wheels are off. A hard switch at the edge made a 1 m change to a brake
 * marker the difference between holding the corner and sliding into the barrier.
 *
 * @param past - How far the car's centre is past the track edge, metres (negative inside it).
 * @param widthM - The car's width, metres.
 * @returns Share of the car off the track, 0 to 1.
 */
function offShare(past: number, widthM: number): number {
  return Math.min(1, Math.max(0, past / widthM + 0.5))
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
  const past = Math.abs(g.lineOffset[i]! + s.n) - g.halfWidth[i]!
  const off = past > 0
  const { kc, a } = controls(env, i, s, offShare(past, env.car.widthM))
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
    v = Math.max(MIN_SPEED, v * (1 - BARRIER_SCRUB * dl))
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
