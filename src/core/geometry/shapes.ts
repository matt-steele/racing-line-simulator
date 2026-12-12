/**
 * Curvature and width shapes along one element, as functions of normalized
 * position u (0 at the element's start, 1 at its end) (TRK-4, TRK-5).
 *
 * A curvature shape only says how curvature is distributed; the element
 * table scales it so the total turn is exact.
 *
 * @module core/geometry/shapes
 */
import { degToRad, type Radians } from '@core/units'
import { chicaneTurnAngle } from './defaults'
import type { ApexType, CornerSpec, RadiusProgression, TrackElementSpec, WidthProfile } from './spec'

/** How curvature is spread over an element, plus the total heading change it must add up to. */
export interface CurvatureShape {
  /** Total signed heading change across the element, in radians. Positive is left. */
  readonly totalTurn: Radians
  /**
   * Relative curvature at u. For corners this is never negative and the table
   * scales it to `totalTurn`. For chicanes it is the absolute signed curvature
   * per radian of `turnScale`.
   */
  readonly weight: (u: number) => number
  /** True when `weight` already carries its own sign and must not be normalized to `totalTurn`. */
  readonly signed: boolean
  /** For signed shapes: the angle each lobe turns, in radians. */
  readonly lobeTurn: Radians
}

/**
 * Curvature weight for a radius progression (TRK-4). Each averages to 1 over 0..1.
 *
 * @param progression - Constant, decreasing (tightening) or increasing (opening) radius.
 * @param u - Position through the corner, 0 to 1.
 * @returns Relative curvature.
 */
function progressionWeight(progression: RadiusProgression, u: number): number {
  // Decreasing radius means curvature grows toward the exit, and the reverse.
  if (progression === 'decreasing') return 0.5 + u
  if (progression === 'increasing') return 1.5 - u
  return 1
}

/**
 * Curvature weight for the apex type (TRK-4). A double apex has two peaks with an easing between.
 *
 * @param apexType - Single or multi.
 * @param u - Position through the corner, 0 to 1.
 * @returns Relative curvature, averaging 1 over 0..1.
 */
function apexWeight(apexType: ApexType, u: number): number {
  // Two peaks at u = 0.25 and 0.75, dipping to 0.2 at the start, middle and end.
  return apexType === 'multi' ? 1 - 0.8 * Math.cos(4 * Math.PI * u) : 1
}

/**
 * Curvature shape of a corner.
 *
 * @param spec - The corner.
 * @returns Its shape.
 */
function cornerShape(spec: CornerSpec): CurvatureShape {
  // Right turns are mirror images: the same weights with a negative total turn.
  const sign = spec.direction === 'left' ? 1 : -1
  return {
    totalTurn: sign * degToRad(Math.min(180, Math.max(0, spec.turnDeg))),
    weight: (u) => progressionWeight(spec.radiusProgression, u) * apexWeight(spec.apexType, u),
    signed: false,
    lobeTurn: 0,
  }
}

/**
 * Curvature shape of any element.
 *
 * @param spec - The element.
 * @returns Its shape. Straights have zero turn; chicanes have two opposite lobes.
 */
export function curvatureShape(spec: TrackElementSpec): CurvatureShape {
  // Straights never turn.
  if (spec.kind === 'straight') return { totalTurn: 0, weight: () => 0, signed: false, lobeTurn: 0 }
  if (spec.kind === 'corner') return cornerShape(spec)
  // Chicanes: first half turns one way, second half the other, net turn zero.
  const first = spec.direction === 'left-right' ? 1 : -1
  return { totalTurn: 0, weight: (u) => (u < 0.5 ? first : -first), signed: true, lobeTurn: chicaneTurnAngle(spec.restriction) }
}

/**
 * Smooth 0-to-1 ramp with zero slope and zero curvature at both ends (quintic smootherstep).
 *
 * @param t - Ramp position; values outside 0..1 are clamped.
 * @returns Eased value from 0 to 1.
 */
export function smootherstep(t: number): number {
  // Clamp, then apply 6t^5 - 15t^4 + 10t^3.
  const x = Math.min(1, Math.max(0, t))
  return x * x * x * (x * (x * 6 - 15) + 10)
}

/**
 * Width multiplier through a corner for its width profile (TRK-4).
 *
 * @param profile - Constant, narrowing or widening.
 * @param u - Position through the element, 0 to 1.
 * @returns Multiplier on the element's set width.
 */
export function widthMultiplier(profile: WidthProfile, u: number): number {
  // Narrowing ends at 70% of the set width, widening at 130%.
  const eased = smootherstep(u)
  if (profile === 'narrowing') return 1 - 0.3 * eased
  if (profile === 'widening') return 1 + 0.3 * eased
  return 1
}
