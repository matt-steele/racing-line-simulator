// Kerb placement follows the racing line (VIZ-6).
import { describe, expect, it } from 'vitest'
import { arcIntegratorGeometry, type TrackSpec } from '@core/geometry'
import { widestArcLine } from '@core/line'
import { chicane, corner, straight } from '@test/track-arbitraries'
import { APEX_KERB_M, EDGE_KERB_M, kerbSpans } from './kerbs'

const kerbsFor = (spec: TrackSpec) => {
  const geometry = arcIntegratorGeometry.compute(spec)
  return { geometry, kerbs: kerbSpans(geometry, widestArcLine.compute({ geometry, edgeMarginM: 0.8 })) }
}

describe('kerbs (VIZ-6)', () => {
  it('a left-hander gets an apex kerb inside and wider entry and exit kerbs outside', () => {
    const { geometry, kerbs } = kerbsFor({ elements: [straight('a', { lengthM: 60 }), corner('b'), straight('c', { lengthM: 60 })] })
    const c = geometry.corners[0]!
    const inside = kerbs.filter((k) => k.side === 1)
    const outside = kerbs.filter((k) => k.side === -1)
    expect(inside).toHaveLength(1)
    expect(inside[0]!.widthM).toBe(APEX_KERB_M)
    expect(inside[0]!.fromS).toBeLessThan(c.apexS[0]!)
    expect(inside[0]!.toS).toBeGreaterThan(c.apexS[0]!)
    // One outside kerb before turn-in, one after track-out, both wide.
    expect(outside).toHaveLength(2)
    expect(outside[0]!.toS).toBeLessThan(c.apexS[0]!)
    expect(outside[1]!.fromS).toBeGreaterThan(c.apexS[0]!)
    for (const k of outside) expect(k.widthM).toBe(EDGE_KERB_M)
  })

  it('entry and exit kerbs are 1.5 to 2 times wider than apex kerbs', () => {
    expect(EDGE_KERB_M / APEX_KERB_M).toBeGreaterThanOrEqual(1.5)
    expect(EDGE_KERB_M / APEX_KERB_M).toBeLessThanOrEqual(2)
  })

  it('kerbs do not run along whole straights or whole corners', () => {
    const { geometry, kerbs } = kerbsFor({ elements: [straight('a', { lengthM: 60 }), corner('b', { turnDeg: 120 }), straight('c', { lengthM: 60 })] })
    for (const k of kerbs) expect(k.toS - k.fromS).toBeLessThanOrEqual(16.5)
    expect(kerbs.every((k) => k.toS - k.fromS < geometry.totalLengthM / 4)).toBe(true)
  })

  it('a track with no corners has no kerbs', () => {
    expect(kerbsFor({ elements: [straight('a'), straight('b')] }).kerbs).toEqual([])
  })

  it('a chicane gets kerbs on both sides, where the line touches each edge', () => {
    const { kerbs } = kerbsFor({ elements: [straight('a', { lengthM: 40 }), chicane('b', { restriction: 'tight' }), straight('c', { lengthM: 40 })] })
    expect(new Set(kerbs.map((k) => k.side))).toEqual(new Set([1, -1]))
  })
})
