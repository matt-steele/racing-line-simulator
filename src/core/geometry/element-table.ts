/**
 * Integrates one element into a fine table of poses, curvature and width.
 *
 * Heading is the integral of curvature, and position is the integral of
 * heading. Corners are normalized so their heading change is exact (a 90°
 * corner turns exactly 90°), and right turns use exactly negated angles, so a
 * mirrored corner is an exact mirror image (TRK-4).
 *
 * @module core/geometry/element-table
 */
import type { Meters } from '@core/units'
import type { Pose } from './contract'
import { effectiveLengthM } from './defaults'
import { curvatureShape, smootherstep, widthMultiplier, type CurvatureShape } from './shapes'
import type { TrackElementSpec } from './spec'
import { clampWidth } from './width'

/** Fine-grained samples through one element, at evenly spaced u. */
export interface ElementTable {
  /** Element length along the centreline, in metres. */
  readonly lengthM: Meters
  /** Number of intervals; arrays below have `steps + 1` entries. */
  readonly steps: number
  /** East positions, metres. */
  readonly x: Float64Array
  /** North positions, metres. */
  readonly y: Float64Array
  /** Headings, radians (not wrapped, so they stay continuous). */
  readonly heading: Float64Array
  /** Signed curvature, 1/m. */
  readonly curvature: Float64Array
  /** Half track width, metres. */
  readonly halfWidth: Float64Array
}

/** Target spacing of the fine table, in metres. */
const FINE_STEP_M = 0.02

/** Distance over which a width change from the previous element is blended in, in metres. */
const WIDTH_BLEND_M = 10

/**
 * Fills headings and curvature for a corner or straight, normalized to the exact total turn.
 *
 * @param shape - The element's curvature shape (unsigned).
 * @param table - Table to fill; `heading[0]` must already hold the start heading.
 */
function fillNormalizedTurn(shape: CurvatureShape, table: ElementTable): void {
  // Step 1: cumulative weight using the midpoint of each interval.
  const { steps, lengthM, heading, curvature } = table
  const cumulative = new Float64Array(steps + 1)
  for (let i = 0; i < steps; i++) cumulative[i + 1] = cumulative[i]! + shape.weight((i + 0.5) / steps)
  const total = cumulative[steps]!
  // Step 2: scale so the final heading change equals totalTurn exactly.
  const start = heading[0]!
  for (let i = 0; i <= steps; i++) {
    const fraction = total > 0 ? cumulative[i]! / total : 0
    heading[i] = start + shape.totalTurn * fraction
    curvature[i] = total > 0 ? (shape.totalTurn * shape.weight(i / steps) * steps) / (lengthM * total) : 0
  }
}

/**
 * Fills headings and curvature for a chicane: two equal, opposite arcs, net turn exactly zero.
 *
 * @param shape - The chicane's signed shape.
 * @param table - Table to fill; `heading[0]` must already hold the start heading.
 */
function fillChicaneTurn(shape: CurvatureShape, table: ElementTable): void {
  // Each half of the element turns lobeTurn, first one way and then back.
  const { steps, lengthM, heading, curvature } = table
  const start = heading[0]!
  const first = shape.weight(0)
  const lobeCurvature = (2 * shape.lobeTurn) / lengthM
  for (let i = 0; i <= steps; i++) {
    const u = i / steps
    // Heading rises linearly to the middle, then falls back to the start heading at u = 1.
    heading[i] = start + first * shape.lobeTurn * (u <= 0.5 ? 2 * u : 2 - 2 * u)
    curvature[i] = shape.weight(u) * lobeCurvature
  }
}

/**
 * Integrates heading into positions with the midpoint heading of each interval.
 *
 * @param table - Table whose headings are filled and whose first position is set.
 */
function fillPositions(table: ElementTable): void {
  // Each interval moves ds along the average of its two headings (exact for arcs up to a tiny chord error).
  const { steps, lengthM, x, y, heading } = table
  const ds = lengthM / steps
  for (let i = 0; i < steps; i++) {
    const mid = 0.5 * (heading[i]! + heading[i + 1]!)
    x[i + 1] = x[i]! + ds * Math.cos(mid)
    y[i + 1] = y[i]! + ds * Math.sin(mid)
  }
}

/**
 * Fills half widths, blending in from the previous element's end width so edges stay continuous (TRK-1).
 *
 * @param spec - The element.
 * @param table - Table to fill.
 * @param previousHalfWidth - Half width where the previous element ended, or undefined for the first element.
 */
function fillWidths(spec: TrackElementSpec, table: ElementTable, previousHalfWidth: Meters | undefined): void {
  // Step 1: the element's own width along its length (only corners have a profile).
  const { steps, lengthM, halfWidth } = table
  const profile = spec.kind === 'corner' ? spec.widthProfile : 'constant'
  const own = (u: number) => clampWidth(spec.widthM * widthMultiplier(profile, u)) / 2
  // Step 2: fade any jump from the previous element's end width over the blend distance.
  const jump = previousHalfWidth === undefined ? 0 : previousHalfWidth - own(0)
  const blend = Math.min(WIDTH_BLEND_M, lengthM)
  for (let i = 0; i <= steps; i++) {
    const u = i / steps
    halfWidth[i] = own(u) + jump * (1 - smootherstep((u * lengthM) / blend))
  }
}

/**
 * Builds the fine table for one element.
 *
 * @param spec - The element.
 * @param start - Pose where the element starts (the previous element's end).
 * @param previousHalfWidth - Half width where the previous element ended, or undefined for the first.
 * @returns The filled table.
 */
export function buildElementTable(spec: TrackElementSpec, start: Pose, previousHalfWidth: Meters | undefined): ElementTable {
  // Step 1: size the table from the element's length.
  const lengthM = effectiveLengthM(spec)
  const steps = Math.max(200, Math.ceil(lengthM / FINE_STEP_M))
  const make = () => new Float64Array(steps + 1)
  const table: ElementTable = { lengthM, steps, x: make(), y: make(), heading: make(), curvature: make(), halfWidth: make() }
  // Step 2: seed the start pose.
  table.x[0] = start.x
  table.y[0] = start.y
  table.heading[0] = start.heading
  // Step 3: headings and curvature, then positions, then widths.
  const shape = curvatureShape(spec)
  if (shape.signed) fillChicaneTurn(shape, table)
  else fillNormalizedTurn(shape, table)
  fillPositions(table)
  fillWidths(spec, table, previousHalfWidth)
  return table
}
