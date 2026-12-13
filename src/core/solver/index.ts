/**
 * Public entry point for the speed solver. Import from `@core/solver` only (NFR-12).
 *
 * @module core/solver
 */
export type * from './contract'
export { AIR_DENSITY, GRAVITY, MAX_SAMPLE_STEP_M } from './constants'
export { quasiSteadySolver } from './qss-solver'
export { corneringLimit, topSpeed } from './vehicle-model'
