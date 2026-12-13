/**
 * The quasi-steady-state point-mass speed solver (SIM-1, SIM-2, SIM-6 to SIM-8).
 *
 * @module core/solver/qss-solver
 */
import { frictionCircleGrip, type GripModel } from '@core/grip'
import { buildSamples } from './channels'
import type { SolverInput, SolverResult, SpeedSolver } from './contract'
import { sampleLimits } from './limits'
import { planRun } from './plan-run'
import { resampleLine } from './resample'
import { speedProfile, type SweepContext } from './sweeps'

/**
 * Makes a quasi-steady-state solver that takes its tyre limits from a grip model (SIM-7).
 *
 * @param grip - The grip model.
 * @param id - The solver's id; defaults to one naming the grip model.
 * @returns The solver.
 */
export function createQuasiSteadySolver(grip: GripModel, id = `solver/quasi-steady-state+${grip.id}`): SpeedSolver {
  /**
   * Solves the fastest speed trace along a line for a car.
   *
   * @param input - The line, the track under it, the car, the boundary mode and any driver plan.
   * @returns Samples every 0.1 m or closer, with the total time.
   */
  const solve = (input: SolverInput): SolverResult => {
    // Step 1: put the line, and the track conditions under it, on an even grid no coarser than 0.1 m.
    const grid = resampleLine(input.line, input.track)
    // Step 2: cornering limit, then the braking and acceleration sweeps, all asking the grip model.
    const ctx: SweepContext = { car: input.vehicle, limits: sampleLimits(input.vehicle, grid, grip), count: grid.s.length, stepM: grid.stepM }
    // With a driver plan the car follows it under the same braking envelope, and overcooks are priced (INP-4).
    const run = input.plan ? planRun(ctx, input.plan) : { speed: speedProfile(ctx, input.boundary), events: [] }
    // Step 3: time, G, pedals and steering at every sample.
    const samples = buildSamples(ctx, grid, run.speed)
    const result = { samples, totalTimeS: samples[samples.length - 1]!.t, lengthM: input.line.lengthM }
    return input.plan ? { ...result, events: run.events } : result
  }
  return {
    id,
    description: `Point mass with tyre limits from ${grip.id}: cornering limit at every sample, then a backward braking sweep and a forward acceleration sweep, keeping the lowest speed.`,
    compute: solve,
  }
}

/** The v1 solver: quasi-steady-state sweeps on the friction-circle grip model. Its id is unchanged since M2, so golden files still match. */
export const quasiSteadySolver: SpeedSolver = createQuasiSteadySolver(frictionCircleGrip, 'solver/quasi-steady-state')
