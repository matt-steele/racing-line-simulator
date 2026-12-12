/**
 * Default sizes for each element, derived from width and attributes (TRK-3, TRK-4, TRK-5).
 *
 * Wider track and faster corners give longer elements. The length slider then
 * scales the element from this default.
 *
 * @module core/geometry/defaults
 */
import { degToRad, type Meters, type Radians } from '@core/units'
import type { ChicaneRestriction, ChicaneSpec, CornerSpec, SpeedClass, TrackElementSpec } from './spec'

/** Radius = factor × width + offset, per speed class. A kart hairpin on 8 m track is about 10 m. */
const RADIUS_RULES: Readonly<Record<SpeedClass, { factor: number; offsetM: Meters }>> = {
  hairpin: { factor: 0.8, offsetM: 4 },
  medium: { factor: 2.5, offsetM: 5 },
  fast: { factor: 5, offsetM: 10 },
}

/** Per-corner turn angle and radius factor for each chicane restriction (TRK-5). */
const CHICANE_RULES: Readonly<Record<ChicaneRestriction, { turnDeg: number; radiusFactor: number }>> = {
  open: { turnDeg: 20, radiusFactor: 5 },
  medium: { turnDeg: 38, radiusFactor: 2.5 },
  tight: { turnDeg: 55, radiusFactor: 1.5 },
}

/** A straight is this many track widths long by default. */
const STRAIGHT_WIDTHS = 6

/** No element is ever shorter than this, in metres. */
export const MIN_ELEMENT_LENGTH_M = 2

/**
 * Default centreline radius of a corner.
 *
 * @param spec - The corner.
 * @returns Radius in metres.
 */
export function defaultCornerRadius(spec: Pick<CornerSpec, 'speedClass' | 'widthM'>): Meters {
  // Look up the rule for the speed class and apply it to the width.
  const rule = RADIUS_RULES[spec.speedClass]
  return rule.factor * spec.widthM + rule.offsetM
}

/**
 * Turn angle of each of a chicane's two corners.
 *
 * @param restriction - How tight the chicane is.
 * @returns Angle of each corner, in radians.
 */
export function chicaneTurnAngle(restriction: ChicaneRestriction): Radians {
  // Tighter chicanes turn more sharply.
  return degToRad(CHICANE_RULES[restriction].turnDeg)
}

/**
 * Default length of a chicane: two arcs at the restriction's radius.
 *
 * @param spec - The chicane.
 * @returns Length in metres.
 */
function defaultChicaneLength(spec: ChicaneSpec): Meters {
  // Each arc is radius × angle; there are two arcs.
  const rule = CHICANE_RULES[spec.restriction]
  return 2 * rule.radiusFactor * spec.widthM * degToRad(rule.turnDeg)
}

/**
 * The dynamic default length of any element (TRK-3).
 *
 * @param spec - The element.
 * @returns Length in metres, never below {@link MIN_ELEMENT_LENGTH_M}.
 */
export function defaultLengthM(spec: TrackElementSpec): Meters {
  // Pick the formula for the element kind.
  let length: Meters
  if (spec.kind === 'straight') length = STRAIGHT_WIDTHS * spec.widthM
  else if (spec.kind === 'chicane') length = defaultChicaneLength(spec)
  else length = defaultCornerRadius(spec) * degToRad(spec.turnDeg)
  // A zero-degree corner would have zero length, so keep a floor.
  return Math.max(MIN_ELEMENT_LENGTH_M, length)
}

/**
 * Range the length slider offers for an element.
 *
 * @param spec - The element.
 * @returns Smallest and largest length in metres.
 */
export function lengthRangeM(spec: TrackElementSpec): { min: Meters; max: Meters } {
  // A third to three times the default covers tight to sweeping versions.
  const base = defaultLengthM(spec)
  return { min: Math.max(MIN_ELEMENT_LENGTH_M, base / 3), max: Math.max(base * 3, 20) }
}

/**
 * The length an element is actually built at: the slider value if set, else the default.
 *
 * @param spec - The element.
 * @returns Length in metres.
 */
export function effectiveLengthM(spec: TrackElementSpec): Meters {
  // Respect the slider, but never below the floor.
  return Math.max(MIN_ELEMENT_LENGTH_M, spec.lengthM ?? defaultLengthM(spec))
}
