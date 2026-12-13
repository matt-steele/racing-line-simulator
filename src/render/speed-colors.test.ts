// VIZ-5: the speed colour scale and the coloured stretches of line.
import { describe, expect, it } from 'vitest'
import type { SolverSample } from '@core/solver'
import { SPEED_GRADIENT, speedColor, speedRuns } from './speed-colors'

/** A straight run of samples along +x with the given speeds. */
const samplesOf = (speeds: number[]): SolverSample[] =>
  speeds.map((speed, i) => ({ s: i * 0.1, t: i, x: i * 0.1, y: 0, speed, latG: 0, longG: 0, throttle: 0, brake: 0, steeringRad: 0 }))

/** Relative luminance-ish lightness of an rgb() string, 0 to 255. */
const lightness = (rgb: string) => {
  const [r, g, b] = rgb.match(/\d+/g)!.map(Number)
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}

describe('speed colours (VIZ-5, NFR-8)', () => {
  it('runs rose to cyan and clamps outside the range', () => {
    expect(speedColor(0)).toBe('rgb(255 77 109)')
    expect(speedColor(1)).toBe('rgb(34 211 238)')
    expect(speedColor(-1)).toBe(speedColor(0))
    expect(speedColor(2)).toBe(speedColor(1))
    expect(speedColor(Number.NaN)).toBe(speedColor(1))
  })

  it('gets lighter from slow to fast, so it reads without colour vision', () => {
    expect(lightness(speedColor(1))).toBeGreaterThan(lightness(speedColor(0.5)))
    expect(lightness(speedColor(0.5))).toBeGreaterThan(lightness(speedColor(0)) - 40)
    expect(lightness(speedColor(1))).toBeGreaterThan(lightness(speedColor(0)) + 40)
  })

  it('offers the same scale as a CSS gradient', () => {
    expect(SPEED_GRADIENT).toContain(speedColor(0))
    expect(SPEED_GRADIENT).toContain(speedColor(1))
  })
})

describe('speedRuns', () => {
  it('draws one fast path when the speed never changes', () => {
    const runs = speedRuns(samplesOf([10, 10, 10, 10, 10, 10, 10]), 10, 10)
    expect(runs).toHaveLength(1)
    expect(runs[0]!.color).toBe(speedColor((15 + 0.5) / 16))
    expect(runs[0]!.d.startsWith('M0.00 0.00')).toBe(true)
    expect(runs[0]!.d.endsWith('L0.60 0.00')).toBe(true)
  })

  it('splits where the colour changes, with no gap between stretches', () => {
    const runs = speedRuns(samplesOf([...Array(30).fill(5), ...Array(30).fill(25)]), 5, 25)
    expect(runs).toHaveLength(2)
    const end = runs[0]!.d.split(' L').at(-1)
    expect(runs[1]!.d.startsWith(`M${end}`)).toBe(true)
  })

  it('draws nothing for no samples', () => {
    expect(speedRuns([], 0, 1)).toEqual([])
  })
})
