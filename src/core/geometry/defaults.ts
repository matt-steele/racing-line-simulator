/**
 * Default sizes for each element, derived from width and attributes (TRK-3, TRK-4, TRK-5).
 *
 * Wider track and faster corners give longer elements. The length slider then
 * scales the element from this default.
 *
 * @module core/geometry/defaults
 */
import { degToRad, type Meters, type Radians } from '@core/units'
import type { ChicaneRestriction, ChicaneSpec, CornerSpec, TrackElementSpec } from './spec'

/** A radius rule: radius = factor × width + offset. */
interface RadiusRule {
  /** Multiplier on the track width. */
  readonly factor: number
  /** Fixed extra radius in metres. */
  readonly offsetM: Meters
}

/**
 * Radius rules at the fast (tightness 0), medium (0.5) and hairpin (1) points of the
 * corner speed slider. A kart hairpin on 8 m track is about 10 m.
 */
const RADIUS_ANCHORS: readonly [RadiusRule, RadiusRule, RadiusRule] = [
  { factor: 5, offsetM: 10 },
  { factor: 2.5, offsetM: 5 },
  { factor: 0.8, offsetM: 4 },
]

/** Corner speed slider starting point: a medium corner (TRK-4). */
export const DEFAULT_TIGHTNESS = 0.5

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
export function defaultCornerRadius(spec: Pick<CornerSpec, 'tightness' | 'widthM'>): Meters {
  // Step 1: clamp the slider to 0..1 (anything that is not a number counts as medium).
  const t = Number.isFinite(spec.tightness) ? Math.min(1, Math.max(0, spec.tightness)) : DEFAULT_TIGHTNESS
  // Step 2: pick the two anchors either side and how far between them the slider sits.
  const [fast, medium, hairpin] = RADIUS_ANCHORS
  const [from, to, f] = t <= 0.5 ? [fast, medium, t / 0.5] : [medium, hairpin, (t - 0.5) / 0.5]
  // Step 3: blend the rule linearly, then apply it to the width.
  const factor = from.factor + (to.factor - from.factor) * f
  const offsetM = from.offsetM + (to.offsetM - from.offsetM) * f
  return factor * spec.widthM + offsetM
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
