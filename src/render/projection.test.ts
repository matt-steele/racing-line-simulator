// The top-down projection passes the projection contract at several pans and zooms (VIZ-9).
import { describe, expect, it } from 'vitest'
import { describeProjectionContract } from './projection.suite'
import { topDownProjection } from './projection'

describeProjectionContract('top-down, zoomed in', () => topDownProjection({ scale: 12, tx: 40, ty: 300 }))
describeProjectionContract('top-down, zoomed out', () => topDownProjection({ scale: 0.7, tx: -120, ty: 80 }))

describe('top-down projection', () => {
  it('puts north up on screen', () => {
    const p = topDownProjection({ scale: 2, tx: 100, ty: 100 })
    expect(p.toScreen({ x: 0, y: 10 }).y).toBeLessThan(p.toScreen({ x: 0, y: 0 }).y)
    expect(p.pxPerMeterAt({ x: 5, y: 5 })).toBe(2)
  })
})
