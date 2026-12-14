/**
 * Public entry point for the speed solver. Import from `@core/solver` only (NFR-12).
 *
 * @module core/solver
 */
export type * from './contract'
export { BOUNDARY_MODES } from './contract'
export { AIR_DENSITY, GRAVITY, MAX_SAMPLE_STEP_M } from './constants'
export { DEFAULT_GRIP_SHARE, DEFAULT_INPUTS_VERSION, defaultInputs, ON_LINE_TOLERANCE_M, plannerCar } from './default-inputs'
export { OFF_TRACK_GRIP, RUNOFF_M } from './ghost-step'
export { driverCap } from './driver-cap'
export { ghostRun, ghostTime, prepareGhost, type GhostSetup } from './ghost-run'
export { applyInputEdits, withAddedRibbons, type AddedRibbon, type RibbonEdit, type RibbonEnd } from './input-edits'
export { pedalLevels, type PedalLevels } from './pedal-levels'
export { createQuasiSteadySolver, quasiSteadySolver } from './qss-solver'
export { topSpeed } from './vehicle-model'
