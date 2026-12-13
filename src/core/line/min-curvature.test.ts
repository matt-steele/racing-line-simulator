// Least-bend line through chicanes (LINE-1, LINE-4, TRK-5, T-072): the banded solver, the
// bounded minimum-curvature offsets, and the default line through real chicanes.
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { arcIntegratorGeometry, CHICANE_RESTRICTION } from '@core/geometry'
import { chicane, straight } from '@test/track-arbitraries'
import { solvePentadiagonal, zeroPentadiagonal } from './banded-solve'
import { widestArcLine } from './generator'
import { minimumCurvatureOffsets } from './min-curvature'

describe('solvePentadiagonal', () => {
  it('matches A x = b for random diagonally dominant systems', () => {
    fc.assert(
      fc.property(fc.array(fc.double({ min: -1, max: 1, noNaN: true }), { minLength: 15, maxLength: 15 }), fc.integer({ min: 1, max: 5 }), (vals, n) => {
        const a = zeroPentadiagonal(n)
        for (let i = 0; i < n; i++) {
          a.d0[i] = 5 + vals[i]!
          a.d1[i] = vals[(i + 5) % 15]!
          a.d2[i] = vals[(i + 10) % 15]!
        }
        const b = Float64Array.from({ length: n }, (_, i) => i + 1)
        const x = solvePentadiagonal(a, b)
        // Multiply back by the full symmetric matrix and compare with b.
        for (let i = 0; i < n; i++) {
          let sum = 0
          for (let k = Math.max(0, i - 2); k <= Math.min(n - 1, i + 2); k++) {
            const lo = Math.min(i, k)
            const band = Math.abs(i - k) === 0 ? a.d0 : Math.abs(i - k) === 1 ? a.d1 : a.d2
            sum += band[lo]! * x[k]!
          }
          expect(sum).toBeCloseTo(b[i]!, 9)
        }
      }),
    )
  })
})

/** A straight centreline along +x with rows every metre, bound and start offsets given. */
const straightProblem = (bound: number[], start: number[]) => ({
  cx: Float64Array.from(bound, (_, i) => i),
  cy: new Float64Array(bound.length),
  nx: new Float64Array(bound.length),
  ny: new Float64Array(bound.length).fill(1),
  bound: Float64Array.from(bound),
  start: Float64Array.from(start),
})

describe('minimumCurvatureOffsets', () => {
  it('keeps a straight line straight', () => {
    const out = minimumCurvatureOffsets(straightProblem(Array(20).fill(3), [2, 2, ...Array(16).fill(-3), 2, 2]))
    out.forEach((o) => expect(o).toBeCloseTo(2, 4))
  })

  it('never leaves its bounds and holds both ends', () => {
    const bound = Array.from({ length: 40 }, (_, i) => (i > 15 && i < 25 ? 0.5 : 3))
    const start = [2, 2, ...Array(36).fill(0), 2, 2]
    const out = minimumCurvatureOffsets(straightProblem(bound, start))
    out.forEach((o, i) => expect(Math.abs(o)).toBeLessThanOrEqual(bound[i]! + 1e-12))
    expect([out[0], out[1], out[38], out[39]]).toEqual([2, 2, 2, 2])
    // The narrow middle holds the line down to its edge or inside it.
    expect(Math.max(...out.slice(16, 25))).toBeCloseTo(0.5, 6)
  })
})

describe('default line through chicanes (T-072)', () => {
  const run = (name: keyof typeof CHICANE_RESTRICTION) => {
    const geometry = arcIntegratorGeometry.compute({ elements: [straight('a', { lengthM: 100 }), chicane('b', { restriction: CHICANE_RESTRICTION[name] }), straight('c', { lengthM: 100 })] })
    return { geometry, line: widestArcLine.compute({ geometry, edgeMarginM: 0.8 }) }
  }
  const tightestRadius = (name: keyof typeof CHICANE_RESTRICTION) => 1 / Math.max(...run(name).line.points.map((p) => Math.abs(p.curvature)))

  it('threads an open chicane almost straight', () => {
    expect(tightestRadius('open')).toBeGreaterThan(100)
  })

  it('bends more as the chicane tightens', () => {
    expect(tightestRadius('medium')).toBeLessThan(tightestRadius('open'))
    expect(tightestRadius('tight')).toBeLessThan(tightestRadius('medium'))
  })

  it('keeps every handle on the line', () => {
    const { line } = run('tight')
    for (const h of line.handles) {
      const nearest = line.points.reduce((best, p) => (Math.abs(p.trackS - h.trackS) < Math.abs(best.trackS - h.trackS) ? p : best))
      expect(Math.abs(nearest.offsetM - h.offsetM)).toBeLessThan(0.2)
    }
  })
})
