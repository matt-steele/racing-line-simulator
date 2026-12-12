/**
 * Public entry point for app state: the single serializable scenario store. Import from `@state` only (NFR-12).
 *
 * @module state
 */
export { INITIAL_STATE, MIN_ELEMENTS, useScenarioStore, type ScenarioActions, type ScenarioState, type UnitSystem } from './scenario-store'
export { createElement } from './element-factory'
export { useDefaultLine, useTrackGeometry } from './derived'
