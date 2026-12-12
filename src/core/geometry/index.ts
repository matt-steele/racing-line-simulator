/**
 * Public entry point for track geometry. Import from `@core/geometry` only (NFR-12).
 *
 * @module core/geometry
 */
export type * from './spec'
export type * from './contract'
export type { WidthPreset, WidthPresetGroup } from './width'
export { WIDTH_LIMITS, WIDTH_PRESET_GROUPS, clampWidth } from './width'
export { defaultCornerRadius, defaultLengthM, MIN_ELEMENT_LENGTH_M } from './defaults'
export { effectiveLengthM, lengthRangeM, minimumLengthM } from './limits'
export { edgePoint, offsetPoint } from './edges'
export { trackAt } from './lookup'
export { smootherstep } from './shapes'
export { arcIntegratorGeometry } from './builder'
