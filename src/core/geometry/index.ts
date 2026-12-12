/**
 * Public entry point for track geometry. Import from `@core/geometry` only (NFR-12).
 *
 * @module core/geometry
 */
export type * from './spec'
export type * from './contract'
export type { WidthPreset, WidthPresetGroup } from './width'
export { WIDTH_LIMITS, WIDTH_PRESET_GROUPS, clampWidth } from './width'
export { defaultCornerRadius, defaultLengthM, effectiveLengthM, lengthRangeM, MIN_ELEMENT_LENGTH_M } from './defaults'
export { edgePoint, offsetPoint } from './edges'
export { smootherstep } from './shapes'
export { arcIntegratorGeometry } from './builder'
