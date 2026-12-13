/**
 * The ghost run (INP-4): the car driven by the driver's brake and throttle ribbons along the
 * planned line, with every channel the planned run has, plus how far it strays from the line.
 *
 * @module core/solver/ghost-run
 */
import { frictionCircleGrip } from '@core/grip'
import type { TrackGeometry } from '@core/geometry'
import type { RacingLine } from '@core/line'
import type { VehicleParams } from '@core/vehicle'
import { GRAVITY } from './constants'
import type { GhostRun, InputPlan, SolverSample } from './contract'
import { drive, emptyTrace, record, step, type GhostEnv, type GhostTrace } from './ghost-step'
import { ghostTrack, type GhostTrack } from './ghost-track'
import { lineComplexes, type LineComplex } from './line-corners'
import { pedalLevels, type PedalLevels, type SampleRange } from './pedal-levels'

/** Everything about a line and car that the ghost reuses between runs. */
export interface GhostSetup {
  /** The planned line on the grid, with the track beside it. */
  readonly track: GhostTrack
  /** The car. */
  readonly car: VehicleParams
  /** The line's corner complexes, for the default inputs. */
  readonly complexes: readonly LineComplex[]
}

/**
 * Prepares a line and car for ghost runs; build it once per line and reuse it while only the inputs change.
 *
 * @param line - The planned line.
 * @param track - The sampled track under it.
 * @param car - The car.
 * @returns The setup.
 */
export function prepareGhost(line: RacingLine, track: TrackGeometry, car: VehicleParams): GhostSetup {
  // The grid and the line's surroundings depend only on the line and track.
  return { track: ghostTrack(line, track), car, complexes: lineComplexes(line) }
}

/**
 * The ghost's world for a plan.
 *
 * @param setup - The prepared line and car.
 * @param plan - The driver's ribbons.
 * @param range - Only the samples a drive will use; every sample when absent.
 * @param into - Pedal arrays to reuse between short drives; new ones when absent.
 * @returns The environment the steps read.
 */
export const ghostEnv = (setup: GhostSetup, plan: InputPlan, range?: SampleRange, into?: PedalLevels): GhostEnv => ({ track: setup.track, car: setup.car, grip: frictionCircleGrip, pedals: pedalLevels(plan, setup.track.s, range, into) })

/**
 * Turns the trace into solver samples, placing the car beside the planned line.
 *
 * @param env - The ghost's world.
 * @param trace - The recorded channels.
 * @returns One sample per grid point.
 */
function samplesOf(env: GhostEnv, trace: GhostTrace): SolverSample[] {
  // Offset each line point sideways by the car's distance from the line (left of the heading is +n).
  const g = env.track
  const out: SolverSample[] = []
  for (let i = 0; i < g.s.length; i++) {
    const h = g.heading[i]!
    const n = trace.n[i]!
    const v = trace.v[i]!
    out.push({
      s: g.s[i]!,
      t: trace.t[i]!,
      x: g.x[i]! - Math.sin(h) * n,
      y: g.y[i]! + Math.cos(h) * n,
      speed: v,
      latG: (v * v * trace.curvature[i]!) / GRAVITY,
      longG: trace.accel[i]! / GRAVITY,
      throttle: env.pedals.throttle[i]!,
      brake: env.pedals.brake[i]!,
      steeringRad: Math.atan(env.car.wheelbaseM * trace.curvature[i]!) * env.car.steeringRatio,
    })
  }
  return out
}

/**
 * Drives the ghost along the whole line.
 *
 * @param setup - The prepared line and car.
 * @param plan - The driver's ribbons.
 * @param startSpeed - Speed at the start of the line, m/s (the planned run's, for a flying start).
 * @param cap - The most speed the driver allows at each sample, where untouched ribbons adapt (see {@link driverCap}); none when absent.
 * @returns The ghost run.
 */
export function ghostRun(setup: GhostSetup, plan: InputPlan, startSpeed: number, cap?: Float64Array): GhostRun {
  // Step 1: step through every sample, recording as it goes.
  const env = { ...ghostEnv(setup, plan), cap }
  const count = setup.track.s.length
  const trace = emptyTrace(count)
  let s = { n: 0, psi: 0, v: startSpeed, t: 0 }
  for (let i = 0; i < count - 1; i++) s = step(env, i, s, trace)
  const g = setup.track
  record(trace, count - 1, { s, kc: trace.curvature[count - 2] ?? 0, a: trace.accel[count - 2] ?? 0, off: Math.abs(g.lineOffset[count - 1]! + s.n) > g.halfWidth[count - 1]! })
  // Step 2: the samples, and how far the car strayed.
  const samples = samplesOf(env, trace)
  let maxDeviationM = 0
  for (const n of trace.n) maxDeviationM = Math.max(maxDeviationM, Math.abs(n))
  return { samples, totalTimeS: s.t, lengthM: g.s[count - 1]!, deviationM: trace.n, maxDeviationM, offTrack: trace.offTrack }
}

/**
 * The ghost's lap time alone, without recording the run: cheaper, for comparing a plan's time.
 *
 * @param setup - The prepared line and car.
 * @param plan - The driver's ribbons.
 * @param startSpeed - Speed at the start of the line, m/s.
 * @param cap - The most speed the driver allows at each sample; none when absent.
 * @returns The time to the end of the line, seconds.
 */
export function ghostTime(setup: GhostSetup, plan: InputPlan, startSpeed: number, cap?: Float64Array): number {
  // One drive over the whole line, keeping only where the car ends up.
  const to = setup.track.s.length - 1
  return drive({ ...ghostEnv(setup, plan), cap }, { from: 0, to }, { n: 0, psi: 0, v: startSpeed, t: 0 }).end.t
}
