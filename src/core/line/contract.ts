/**
 * The line category's contract: builds a racing line through track geometry (LINE-1, LINE-2).
 *
 * @module core/line/contract
 */
import type { PhysicsComponent } from '@core/contract'
import type { TrackGeometry } from '@core/geometry'
import type { Meters, PerMeter, Radians, Vec2 } from '@core/units'

/** Input to a line generator. */
export interface LineInput {
  /** The track to drive. */
  readonly geometry: TrackGeometry
  /** Closest the line's centre may come to a track edge, in metres: half the car width plus a safety gap. */
  readonly edgeMarginM: Meters
}

/** One sample along the racing line. */
export interface LinePoint extends Vec2 {
  /** Distance along the line itself from its start, in metres. */
  readonly s: Meters
  /** Centreline distance of the matching track point, in metres. */
  readonly trackS: Meters
  /** Signed offset from the centreline, in metres. Positive is left of the direction of travel. */
  readonly offsetM: Meters
  /** Direction of travel, in radians. */
  readonly heading: Radians
  /** Signed curvature of the line, 1/m. Positive turns left. */
  readonly curvature: PerMeter
}

/** What a handle marks on a corner (LINE-3, LINE-4). */
export type HandleKind = 'entry' | 'apex' | 'exit'

/** A draggable point that shapes the line. Placed on the track by centreline distance and offset. */
export interface LineHandle {
  /** Stable id, unique within the line, for example "c0-apex-1". */
  readonly id: string
  /** What the handle marks. */
  readonly kind: HandleKind
  /** Index of the corner feature this handle belongs to. */
  readonly cornerIndex: number
  /**
   * Centreline distance of the handle, in metres. The first entry and last exit
   * may lie before 0 or past the track's end when the track starts or ends
   * mid-transition; such handles are not drawn.
   */
  readonly trackS: Meters
  /** Signed offset from the centreline, in metres. Positive is left. */
  readonly offsetM: Meters
}

/** A complete racing line. */
export interface RacingLine {
  /** Evenly spaced samples along the line, start to finish. */
  readonly points: readonly LinePoint[]
  /** Total line length, in metres. */
  readonly lengthM: Meters
  /** The handles that define the line's shape. */
  readonly handles: readonly LineHandle[]
}

/** A line implementation: track geometry in, racing line out. */
export type LineGenerator = PhysicsComponent<LineInput, RacingLine>
