/**
 * Public entry point for the speed solver. Import from `@core/solver` only (NFR-12).
 *
 * @module core/solver
 */
export type * from './contract'
export { BOUNDARY_MODES } from './contract'
export { AIR_DENSITY, GRAVITY, MAX_SAMPLE_STEP_M } from './constants'
export { fastestPlan } from './default-plan'
export { applyPlanEdits, type PlanEdit, type PlanMarker } from './plan-edits'
export { createQuasiSteadySolver, quasiSteadySolver } from './qss-solver'
export { OVERSLOW_FACTOR } from './user-plan'
export { topSpeed } from './vehicle-model'
