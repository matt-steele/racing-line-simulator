/**
 * The rendering category's contract (NFR-12).
 *
 * Every drawing layer is a React component that takes {@link LayerProps}.
 * Layers draw in world metres inside the track view's shared SVG transform,
 * so a layer never pans, zooms or converts units itself. Swapping a layer
 * (say, a nicer kerb style) means writing a new component with the same props.
 *
 * @module render/contract
 */
import type { ComponentType } from 'react'

/** Props every drawing layer receives. */
export interface LayerProps<Data> {
  /** What to draw, in SI units from the physics core. */
  readonly data: Data
  /**
   * Current zoom, in screen pixels per metre. Layers divide by this to keep
   * strokes and markers a constant on-screen size while zooming.
   */
  readonly pxPerMeter: number
}

/** A drawing layer component. */
export type Layer<Data> = ComponentType<LayerProps<Data>>
