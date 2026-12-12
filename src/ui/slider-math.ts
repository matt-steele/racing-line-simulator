/**
 * Small pure helpers for slider controls.
 *
 * @module ui/slider-math
 */

/** Fraction of the range around the middle that snaps to it, so "constant" is easy to hit. */
const MIDDLE_SNAP = 0.04

/**
 * Snaps a value to the middle of the range when it lands close to it.
 *
 * @param value - Raw slider value.
 * @param min - Left end.
 * @param max - Right end.
 * @returns The value, or the exact middle when within the snap band.
 */
export function snapToMiddle(value: number, min: number, max: number): number {
  // Within a few percent of the middle counts as the middle.
  const middle = (min + max) / 2
  return Math.abs(value - middle) <= MIDDLE_SNAP * (max - min) ? middle : value
}
