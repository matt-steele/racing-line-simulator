/**
 * The quasi-steady-state point-mass speed solver (SIM-1, SIM-2).
 *
 * @module core/solver/qss-solver
 */
import { buildSamples } from './channels'
import type { SolverInput, SolverResult, SpeedSolver } from './contract'
import { resampleLine } from './resample'
import { speedProfile } from './sweeps'

/**
 * Solves the fastest speed trace along a line for a car.
 *
 * @param input - The line and the car.
 * @returns Samples every 0.1 m or closer, with the total time.
 */
function solve(input: SolverInput): SolverResult {
  // Step 1: put the line on an even grid no coarser than 0.1 m.
  const grid = resampleLine(input.line)
  // Step 2: cornering limit, then the braking and acceleration sweeps.
  const speed = speedProfile(input.vehicle, grid)
  // Step 3: time, G, pedals and steering at every sample.
  const samples = buildSamples(input.vehicle, grid, speed)
  return { samples, totalTimeS: samples[samples.length - 1]!.t, lengthM: input.line.lengthM }
}

/** Point mass on a friction circle, solved with forward and backward sweeps. */
export const quasiSteadySolver: SpeedSolver = {
  id: 'solver/quasi-steady-state',
  description:
    'Point-mass car on a friction circle: cornering limit at every sample, then a backward braking sweep and a forward acceleration sweep, keeping the lowest speed.',
  compute: solve,
}
