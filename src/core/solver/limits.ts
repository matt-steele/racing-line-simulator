/**
 * Per-sample limits: what the road, the grip model and gravity allow at each grid
 * sample (SIM-1, SIM-6, SIM-7).
 *
 * With slope θ, cross-slope φ at the line's offset, vertical curvature κv and line curvature κ at speed v:
 * - road load (per kg) = g cos θ cos φ + v² (κv + κ sin φ)
 * - sideways demand on the tyres = v² κ cos φ − g sin φ (banking helps)
 * - gravity along the track = −g sin θ (uphill slows the car)
 * On v1's flat, unbanked, normal-grip track these reduce to g, v² κ and 0.
 *
 * @module core/solver/limits
 */
import type { GripModel, GripState } from '@core/grip'
import type { MetersPerSecond } from '@core/units'
import type { VehicleParams } from '@core/vehicle'
import { GRAVITY } from './constants'
import type { SolverGrid } from './resample'
import { resistAccel } from './vehicle-model'

/** Most rounds of the cornering-limit search. It usually settles in a few. */
const MAX_LIMIT_ROUNDS = 100

/**
 * Relative change in v² at which the cornering search stops. It stays this tight so a slider
 * that should only ever help (more grip, more power) can never cost even a nanosecond of lap time.
 */
const SETTLED = 1e-12

/** Speed the cornering search starts from, and returns at most, when the cap is unbounded (a car with no drag), m/s. */
const SEARCH_START_SPEED = 1000

/** The limits the sweeps need, all in m/s² or m/s, for one car on one grid. */
export interface SampleLimits {
  /**
   * Fastest steady speed at a sample using all the sideways grip, never above `cap`.
   *
   * @param i - Sample index.
   * @param cap - Speed to return when grip is not the limit, m/s.
   * @returns m/s.
   */
  cornering(i: number, cap: MetersPerSecond): MetersPerSecond
  /**
   * Largest forward acceleration the tyres allow at a sample and speed.
   *
   * @param i - Sample index.
   * @param v - Speed, m/s.
   * @returns m/s².
   */
  drive(i: number, v: MetersPerSecond): number
  /**
   * Largest braking deceleration the tyres allow at a sample and speed.
   *
   * @param i - Sample index.
   * @param v - Speed, m/s.
   * @returns m/s².
   */
  brake(i: number, v: MetersPerSecond): number
  /**
   * What slows the car at a sample and speed apart from brakes and gravity: drag, rolling resistance
   * and the scrub of the cornering there.
   *
   * @param i - Sample index.
   * @param v - Speed, m/s.
   * @returns m/s², positive.
   */
  resist(i: number, v: MetersPerSecond): number
  /**
   * Gravity's pull along the track at a sample: negative uphill.
   *
   * @param i - Sample index.
   * @returns m/s².
   */
  gravityAlong(i: number): number
}

/**
 * Builds the limits for a car on a grid, asking the grip model for every tyre limit.
 *
 * @param car - The car.
 * @param grid - The solver grid with its track conditions.
 * @param grip - The grip model (SIM-7).
 * @returns The per-sample limits.
 */
export function sampleLimits(car: VehicleParams, grid: SolverGrid, grip: GripModel): SampleLimits {
  // The tyres' view of sample i at speed v.
  const state = (i: number, v: number): GripState => {
    const k = grid.curvature[i]!
    const bank = grid.crossSlope[i]!
    // The speed term only exists over dips, crests and banking.
    const lift = grid.verticalCurvature[i]! + k * Math.sin(bank)
    const loadAccel = GRAVITY * Math.cos(grid.slope[i]!) * Math.cos(bank) + (lift === 0 ? 0 : v * v * lift)
    const lateralAccel = v * v * k * Math.cos(bank) - GRAVITY * Math.sin(bank)
    return { car, speed: v, loadAccel, gripFactor: grid.gripFactor[i]!, lateralAccel }
  }
  // Only the sideways demand, without building the tyres' whole state: the sweeps call this every step,
  // so each sample's turn and lean are worked out once.
  const n = grid.curvature.length
  const turn = new Float64Array(n)
  const lean = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    const bank = grid.crossSlope[i]!
    turn[i] = grid.curvature[i]! * Math.cos(bank)
    lean[i] = GRAVITY * Math.sin(bank)
  }
  const resist = (i: number, v: number) => resistAccel(car, v, v * v * turn[i]! - lean[i]!)
  return {
    cornering: (i, cap) => corneringSpeed(grid, grip, (j, v) => ({ grip: state(j, v), drag: resist(j, v) }), { i, cap }),
    drive: (i, v) => grip.driveLimit(state(i, v)),
    brake: (i, v) => grip.brakeLimit(state(i, v)),
    resist,
    gravityAlong: (i) => -GRAVITY * Math.sin(grid.slope[i]!),
  }
}

/**
 * Searches for the fastest speed whose sideways demand the tyres can still meet.
 *
 * A steady speed also needs the tyres to push against drag, and that push shares the
 * friction circle, so the sideways grip left is √(limit(v)² − drag(v)²). Then it needs
 * |v² κ cos φ − g sin φ| ≤ that. Starting from the cap, each round sets
 * v² = (sideways grip left(v) ± g sin φ) / |κ cos φ|, which settles on the answer in a
 * few rounds. Without the drag share, a car at top speed in a fast bend could ask the
 * tyres for more than the circle allows.
 *
 * @param grid - The solver grid.
 * @param grip - The grip model.
 * @param state - Builds the tyres' state and the drag deceleration (m/s²) at a sample and speed.
 * @param at - The sample index and the speed cap, m/s.
 * @param at.i - Sample index.
 * @param at.cap - Speed cap, m/s.
 * @returns The cornering limit, m/s.
 */
function corneringSpeed(
  grid: SolverGrid,
  grip: GripModel,
  state: (i: number, v: number) => { grip: GripState; drag: number },
  at: { i: number; cap: number },
): number {
  // Step 1: the curvature term; on a straight, grip never limits speed.
  const bank = grid.crossSlope[at.i]!
  const a = grid.curvature[at.i]! * Math.cos(bank)
  if (a === 0) return at.cap
  // Step 2: banking toward the turn lowers the sideways demand by g sin φ.
  const assist = Math.sign(a) * GRAVITY * Math.sin(bank)
  // Step 3: start from the cap, kept finite so v² times the load terms never overflows.
  const start = Number.isFinite(at.cap) ? at.cap : SEARCH_START_SPEED
  const fit = (v2: number) => {
    const here = state(at.i, Math.sqrt(v2))
    const limit = grip.lateralLimit(here.grip)
    return Math.max(0, (Math.sqrt(Math.max(0, limit * limit - here.drag * here.drag)) + assist) / Math.abs(a))
  }
  // Step 4: keep the answer between a speed the tyres can hold (lo) and one they cannot (hi). The first
  // round tries the speed the demand fits; later rounds take a secant step through the last two
  // misfits, which lands on the answer in a round or two (NFR-1). When a step lands outside the
  // bracket it tries halfway instead, so a light car whose drag at the cap outweighs its grip cannot
  // end at a standstill.
  let lo = 0
  let hi = start * start
  let v2 = hi
  let prev = Number.NaN
  let prevGap = Number.NaN
  for (let round = 0; round < MAX_LIMIT_ROUNDS; round++) {
    const next = fit(v2)
    if (Math.abs(next - v2) <= SETTLED * v2) return Math.sqrt(Math.min(next, v2))
    if (next > v2) lo = v2
    else hi = v2
    if (hi - lo <= SETTLED * hi) break
    const gap = next - v2
    const secant = Number.isNaN(prev) || gap === prevGap ? next : v2 - (gap * (v2 - prev)) / (gap - prevGap)
    prev = v2
    prevGap = gap
    v2 = secant > lo && secant < hi ? secant : (lo + hi) / 2
  }
  return Math.sqrt(lo)
}
