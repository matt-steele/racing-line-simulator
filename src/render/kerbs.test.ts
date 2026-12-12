// Kerb placement follows the racing line (VIZ-6).
import { describe, expect, it } from 'vitest'
import { arcIntegratorGeometry, type TrackSpec } from '@core/geometry'
import { widestArcLine } from '@core/line'
import { chicane, corner, straight } from '@test/track-arbitraries'
import { APEX_KERB_M, APEX_LENGTH_FACTOR, EDGE_KERB_M, kerbSpans } from './kerbs'

const kerbsFor = (spec: TrackSpec) => {
  const geometry = arcIntegratorGeometry.compute(spec)
  return { geometry, kerbs: kerbSpans(geometry, widestArcLine.compute({ geometry, edgeMarginM: 0.8 })) }
}

describe('kerbs (VIZ-6)', () => {
  it('a left-hander gets an apex kerb inside and farther-reaching entry and exit kerbs outside', () => {
    const { geometry, kerbs } = kerbsFor({ elements: [straight('a', { lengthM: 60 }), corner('b'), straight('c', { lengthM: 60 })] })
    const c = geometry.corners[0]!
    const inside = kerbs.filter((k) => k.side === 1)
    const outside = kerbs.filter((k) => k.side === -1)
    expect(inside).toHaveLength(1)
    expect(inside[0]!.reachM).toBe(APEX_KERB_M)
    expect(inside[0]!.fromS).toBeLessThan(c.apexS[0]!)
    expect(inside[0]!.toS).toBeGreaterThan(c.apexS[0]!)
    // One outside kerb before turn-in, one after track-out, both reaching farther off the track.
    expect(outside).toHaveLength(2)
    expect(outside[0]!.toS).toBeLessThan(c.apexS[0]!)
    expect(outside[1]!.fromS).toBeGreaterThan(c.apexS[0]!)
    for (const k of outside) expect(k.reachM).toBe(EDGE_KERB_M)
    // The apex kerb is the long one (about three times the stretch where the line hugs the edge).
    for (const k of outside) expect(inside[0]!.toS - inside[0]!.fromS).toBeGreaterThan(k.toS - k.fromS)
  })

  it('entry and exit kerbs reach 1.5 to 2 times farther off the track than apex kerbs', () => {
    expect(EDGE_KERB_M / APEX_KERB_M).toBeGreaterThanOrEqual(1.5)
    expect(EDGE_KERB_M / APEX_KERB_M).toBeLessThanOrEqual(2)
  })

  it('kerbs do not run along whole straights or whole corners', () => {
    const { geometry, kerbs } = kerbsFor({ elements: [straight('a', { lengthM: 60 }), corner('b', { turnDeg: 120 }), straight('c', { lengthM: 60 })] })
    // Entry and exit kerbs stay within 8 m of their handle; apex kerbs are three times their hugging stretch.
    const cornerLength = geometry.elements[1]!.lengthM
    for (const k of kerbs) {
      const limit = k.reachM === APEX_KERB_M ? 16.5 * APEX_LENGTH_FACTOR : 16.5
      expect(k.toS - k.fromS).toBeLessThanOrEqual(limit)
      expect(k.toS - k.fromS).toBeLessThan(cornerLength)
    }
  })

  it('a track with no corners has no kerbs', () => {
    expect(kerbsFor({ elements: [straight('a'), straight('b')] }).kerbs).toEqual([])
  })

  it('a chicane gets kerbs on both sides, where the line touches each edge', () => {
    const { kerbs } = kerbsFor({ elements: [straight('a', { lengthM: 40 }), chicane('b', { restriction: 'tight' }), straight('c', { lengthM: 40 })] })
    expect(new Set(kerbs.map((k) => k.side))).toEqual(new Set([1, -1]))
  })
})
