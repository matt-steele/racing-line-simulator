/**
 * Public entry point for track geometry. Import from `@core/geometry` only (NFR-12).
 *
 * @module core/geometry
 */
export type * from './spec'
export type * from './contract'
export type { WidthPreset } from './width'
export { WIDTH_LIMITS, WIDTH_PRESETS, clampWidth, exitWidthM } from './width'
export { DEFAULT_TIGHTNESS, defaultCornerRadius, defaultLengthM, MIN_ELEMENT_LENGTH_M } from './defaults'
export { effectiveLengthM, lengthRangeM, minimumLengthM } from './limits'
export { edgePoint, offsetPoint } from './edges'
export { trackAt } from './lookup'
export { clampChange, exitWidthMultiplier, MAX_WIDTH_CHANGE, smootherstep } from './shapes'
export { arcIntegratorGeometry } from './builder'
