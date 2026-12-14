// TRK-5, SIM-1, T-071: chicane restriction is judged by how much the car must slow from its
// straight-line top speed. Open is threaded with little or no slowing, tight needs heavy
// braking, and medium sits in between. Kart only until M6 brings the other cars.
import { describe, expect, it } from 'vitest'
import { CHICANE_RESTRICTION, type ChicaneRestriction, type ChicaneSpec } from '@core/geometry'
import { getVehiclePreset } from '@core/vehicle'
import { chicane, straight } from '@test/track-arbitraries'
import { quasiSteadySolver } from './qss-solver'
import { inputFor } from './solver-contract.suite'
import { topSpeed } from './vehicle-model'

/** Kart track widths from the presets: indoor, outdoor club and CIK Grade 1. */
const KART_WIDTHS = [5, 6.5, 8]

/** Long enough on both sides for the kart to reach close to top speed. */
const STRAIGHT_M = 150

/**
 * Speed drop through a chicane: 1 − (slowest speed / top speed), plus the hardest braking used.
 *
 * @param restriction - 0 open to 1 tight.
 * @param widthM - Track width.
 * @param direction - Which way it turns first.
 * @returns The drop (0 = no slowing) and the peak brake (0 to 1).
 */
function chicaneDrop(restriction: ChicaneRestriction, widthM: number, direction: ChicaneSpec['direction'] = 'left-right') {
  const kart = getVehiclePreset('kart')
  const input = inputFor({
    elements: [straight('a', { widthM, lengthM: STRAIGHT_M }), chicane('b', { widthM, restriction, direction }), straight('c', { widthM, lengthM: STRAIGHT_M })],
  })
  const { samples } = quasiSteadySolver.compute(input)
  const slowest = Math.min(...samples.map((p) => p.speed))
  return { drop: 1 - slowest / topSpeed(kart), peakBrake: Math.max(...samples.map((p) => p.brake)) }
}

describe('chicane speed drop (TRK-5)', () => {
  for (const widthM of KART_WIDTHS) {
    it(`open is threaded with little or no slowing at ${widthM} m`, () => {
      // Under 8%: the kart scrubs a little speed through any bend (cornering drag, Matt, Dec 14).
      expect(chicaneDrop(CHICANE_RESTRICTION.open, widthM).drop).toBeLessThan(0.08)
    })

    it(`tight needs heavy braking at ${widthM} m`, () => {
      const { drop, peakBrake } = chicaneDrop(CHICANE_RESTRICTION.tight, widthM)
      expect(drop).toBeGreaterThan(0.3)
      expect(peakBrake).toBeCloseTo(1, 6)
    })

    it(`medium sits between open and tight at ${widthM} m`, () => {
      const open = chicaneDrop(CHICANE_RESTRICTION.open, widthM).drop
      const medium = chicaneDrop(CHICANE_RESTRICTION.medium, widthM).drop
      const tight = chicaneDrop(CHICANE_RESTRICTION.tight, widthM).drop
      expect(medium).toBeGreaterThan(open + 0.05)
      expect(medium).toBeLessThan(tight - 0.05)
    })
  }

  it('slows the car more and more as the slider moves from open to tight (TRK-5)', () => {
    // Every step along the slider needs at least as much slowing as the one before.
    for (const widthM of KART_WIDTHS) {
      const drops = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1].map((r) => chicaneDrop(r, widthM).drop)
      drops.slice(1).forEach((drop, i) => expect(drop).toBeGreaterThanOrEqual(drops[i]! - 1e-9))
      expect(drops.at(-1)! - drops[0]!).toBeGreaterThan(0.3)
    }
  })

  it('gives the same drop whichever way the chicane turns first', () => {
    for (const restriction of [0, 0.5, 1] as const) {
      expect(chicaneDrop(restriction, 8, 'right-left').drop).toBeCloseTo(chicaneDrop(restriction, 8).drop, 6)
    }
  })
})
