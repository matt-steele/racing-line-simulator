/**
 * Public entry point for rendering. Import from `@render` only (NFR-12).
 *
 * @module render
 */
export type { Layer, LayerProps } from './contract'
export { TrackView, type TrackViewProps } from './TrackView'
export { formatLength, formatSpeed, fromDisplayLength, lengthUnit, speedUnit, toDisplayLength, toDisplaySpeed, type DisplayUnits } from './units'
export { worldToScreen } from './hit-test'
export type { ViewTransform } from './view-transform'
export { SPEED_GRADIENT, speedColor } from './speed-colors'
