/**
 * Public entry point for the speed solver. Import from `@core/solver` only (NFR-12).
 *
 * @module core/solver
 */
export type * from './contract'
export { BOUNDARY_MODES } from './contract'
export { AIR_DENSITY, GRAVITY, MAX_SAMPLE_STEP_M } from './constants'
export { createQuasiSteadySolver, quasiSteadySolver } from './qss-solver'
export { topSpeed } from './vehicle-model'
