/**
 * The geometry category's contract: turns a {@link TrackSpec} into drawable,
 * measurable track geometry (TRK-1 to TRK-5).
 *
 * @module core/geometry/contract
 */
import type { PhysicsComponent } from '@core/contract'
import type { Meters, PerMeter, Radians, Vec2 } from '@core/units'
import type { TrackElementKind, TrackSpec } from './spec'

/** Position and heading at a point on the centreline. */
export interface Pose extends Vec2 {
  /** Direction of travel in radians, 0 = +x, counter-clockwise positive. */
  readonly heading: Radians
}

/** One sample along the centreline. Samples are evenly spaced in `s`. */
export interface TrackSample extends Pose {
  /** Distance from the start of the track along the centreline, in metres. */
  readonly s: Meters
  /** Signed centreline curvature, 1/m. Positive turns left. */
  readonly curvature: PerMeter
  /** Half the track width at this point, in metres. */
  readonly halfWidthM: Meters
  /** Index of the element this sample belongs to. */
  readonly elementIndex: number
}

/** One corner the racing line must negotiate. A chicane contributes two. */
export interface CornerFeature {
  /** Index of the element the corner belongs to. */
  readonly elementIndex: number
  /** Centreline distance where the corner starts turning, in metres. */
  readonly startS: Meters
  /** Centreline distance where the corner stops turning, in metres. */
  readonly endS: Meters
  /** Centreline distances of each apex, in metres: one for a single apex, two for a double apex. */
  readonly apexS: readonly Meters[]
  /** +1 for a left turn, -1 for a right turn. */
  readonly side: 1 | -1
}

/** Summary of one element after it is placed on the track. */
export interface ElementGeometry {
  /** Index in the track's element list. */
  readonly index: number
  /** The element's id from the spec. */
  readonly id: string
  /** The element's kind. */
  readonly kind: TrackElementKind
  /** Centreline distance where the element starts, in metres. */
  readonly startS: Meters
  /** Element length along the centreline, in metres. */
  readonly lengthM: Meters
  /** Pose at the element's start. */
  readonly start: Pose
  /** Pose at the element's end. */
  readonly end: Pose
}

/** Axis-aligned box around the whole track, edges included, in metres. */
export interface Bounds {
  /** Smallest x. */
  readonly minX: Meters
  /** Smallest y. */
  readonly minY: Meters
  /** Largest x. */
  readonly maxX: Meters
  /** Largest y. */
  readonly maxY: Meters
}

/** Everything downstream code needs to know about the track's shape. */
export interface TrackGeometry {
  /** Evenly spaced centreline samples from start to finish, both ends included. */
  readonly samples: readonly TrackSample[]
  /** Spacing between samples, in metres. */
  readonly sampleStepM: Meters
  /** Per-element summaries, in driving order. */
  readonly elements: readonly ElementGeometry[]
  /** Corners in driving order, used by the line generator. */
  readonly corners: readonly CornerFeature[]
  /** Total centreline length, in metres. */
  readonly totalLengthM: Meters
  /** Box around the track including its edges. */
  readonly bounds: Bounds
}

/** A geometry implementation: track spec in, track geometry out. */
export type TrackGeometryBuilder = PhysicsComponent<TrackSpec, TrackGeometry>
