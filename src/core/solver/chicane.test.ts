// TRK-5, SIM-1, T-071: chicane restriction is judged by how much the car must slow from its
// straight-line top speed. Open is threaded with little or no slowing, tight needs heavy
// braking, and medium sits in between. Kart only until M6 brings the other cars.
import { describe, expect, it } from 'vitest'
import type { ChicaneRestriction, ChicaneSpec } from '@core/geometry'
import { getVehiclePreset } from '@core/vehicle'
import { chicane, straight } from '@test/track-arbitraries'
import { quasiSteadySolver } from './qss-solver'
import { lineFor } from './solver-contract.suite'
import { topSpeed } from './vehicle-model'

/** Kart track widths from the presets: indoor, outdoor club and CIK Grade 1. */
const KART_WIDTHS = [5, 6.5, 8]

/** Long enough on both sides for the kart to reach close to top speed. */
const STRAIGHT_M = 150

/**
 * Speed drop through a chicane: 1 − (slowest speed / top speed), plus the hardest braking used.
 *
 * @param restriction - Open, medium or tight.
 * @param widthM - Track width.
 * @param direction - Which way it turns first.
 * @returns The drop (0 = no slowing) and the peak brake (0 to 1).
 */
function chicaneDrop(restriction: ChicaneRestriction, widthM: number, direction: ChicaneSpec['direction'] = 'left-right') {
  const kart = getVehiclePreset('kart')
  const line = lineFor({
    elements: [straight('a', { widthM, lengthM: STRAIGHT_M }), chicane('b', { widthM, restriction, direction }), straight('c', { widthM, lengthM: STRAIGHT_M })],
  })
  const { samples } = quasiSteadySolver.compute({ line, vehicle: kart })
  const slowest = Math.min(...samples.map((p) => p.speed))
  return { drop: 1 - slowest / topSpeed(kart), peakBrake: Math.max(...samples.map((p) => p.brake)) }
}

describe('chicane speed drop (TRK-5)', () => {
  for (const widthM of KART_WIDTHS) {
    it(`open is threaded with little or no slowing at ${widthM} m`, () => {
      expect(chicaneDrop('open', widthM).drop).toBeLessThan(0.05)
    })

    it(`tight needs heavy braking at ${widthM} m`, () => {
      const { drop, peakBrake } = chicaneDrop('tight', widthM)
      expect(drop).toBeGreaterThan(0.3)
      expect(peakBrake).toBeCloseTo(1, 6)
    })

    it(`medium sits between open and tight at ${widthM} m`, () => {
      const open = chicaneDrop('open', widthM).drop
      const medium = chicaneDrop('medium', widthM).drop
      const tight = chicaneDrop('tight', widthM).drop
      expect(medium).toBeGreaterThan(open + 0.05)
      expect(medium).toBeLessThan(tight - 0.05)
    })
  }

  it('gives the same drop whichever way the chicane turns first', () => {
    for (const restriction of ['open', 'medium', 'tight'] as const) {
      expect(chicaneDrop(restriction, 8, 'right-left').drop).toBeCloseTo(chicaneDrop(restriction, 8).drop, 6)
    }
  })
})
