// The curvature a car can drive (SIM-2; Matt, Dec 14): kinks in a line built from short pieces are
// steered through, so the fastest run does not brake for them, while real corners keep their curvature.
import { describe, expect, it } from 'vitest'
import { drivableCurvature } from './drivable-curvature'

/** Grid spacing, metres, as on the solver grid. */
const STEP = 0.1

/**
 * A curvature profile from pieces.
 *
 * @param pieces - Each piece's length, metres, and curvature, 1/m.
 * @returns The samples.
 */
function profile(pieces: readonly (readonly [number, number])[]): Float64Array {
  // Whole samples per piece.
  return Float64Array.from(pieces.flatMap(([m, k]) => Array.from({ length: Math.round(m / STEP) }, () => k)))
}

const peak = (k: Float64Array, from = 0, to = k.length) => Math.max(...k.slice(from, to))

describe('drivable curvature (SIM-2)', () => {
  it('leaves a steady arc as it is', () => {
    const k = profile([[60, 0.05]])
    const out = drivableCurvature(k, STEP, false)
    for (const v of out) expect(v).toBeCloseTo(0.05, 12)
  })

  it('spreads a one-metre kink on a straight, so it is not read as a hairpin', () => {
    // A 1 m spike to a 7.5 m radius turns 0.13 rad: a hand's width over a few metres of steering.
    const k = profile([[30, 0], [1, 0.13], [30, 0]])
    const out = drivableCurvature(k, STEP, false)
    expect(peak(out)).toBeLessThan(0.13 / 3)
    // The total turn is about kept: windows differ from sample to sample, so not exactly.
    const turn = (c: Float64Array) => c.reduce((a, b) => a + b, 0) * STEP
    expect(Math.abs(turn(out) - turn(k))).toBeLessThan(0.1 * turn(k))
  })

  it('keeps a real hairpin at nearly its full curvature', () => {
    // A 180° hairpin of 6 m radius: about 19 m of arc.
    const k = profile([[30, 0], [Math.PI * 6, 1 / 6], [30, 0]])
    const out = drivableCurvature(k, STEP, false)
    expect(peak(out)).toBeGreaterThan(0.95 / 6)
  })

  it('wraps past the finish on a closed lap', () => {
    // The kink straddles the start; the last sample repeats the first.
    const open = profile([[0.5, 0.13], [60, 0], [0.5, 0.13]])
    const k = Float64Array.from([...open, open[0]!])
    const out = drivableCurvature(k, STEP, true)
    expect(peak(out)).toBeLessThan(0.13 / 3)
    expect(out[out.length - 1]).toBe(out[0])
  })

  it('copies a grid too short to smooth', () => {
    const k = Float64Array.from([0.1, 0.2])
    expect(Array.from(drivableCurvature(k, STEP, false))).toEqual([0.1, 0.2])
  })
})
