// NFR-6, T-028: ten reference scenarios with stored time and speed traces. Any change to the
// solver, line or geometry that moves these numbers fails here until the golden files are
// deliberately updated with `npx vitest run -u src/core/solver/golden.test.ts`.
import { describe, expect, it } from 'vitest'
import type { TrackSpec } from '@core/geometry'
import { getVehiclePreset } from '@core/vehicle'
import { chicane, corner, straight } from '@test/track-arbitraries'
import { quasiSteadySolver } from './qss-solver'
import { lineFor } from './solver-contract.suite'

/** Spacing of the stored trace, in metres. */
const TRACE_STEP_M = 5

/**
 * Rounds to a fixed number of decimals. Rounding keeps the files readable and absorbs
 * last-digit differences in Math.sin and friends between browsers and devices.
 */
const round = (value: number, decimals: number) => Number(value.toFixed(decimals))

/** The ten reference scenarios, all driven by the kart on its default line. */
const SCENARIOS: Readonly<Record<string, TrackSpec>> = {
  'medium-90-left': { elements: [straight('a'), corner('b'), straight('c')] },
  'hairpin-right': { elements: [straight('a', { lengthM: 60 }), corner('b', { direction: 'right', tightness: 1, turnDeg: 180 }), straight('c', { lengthM: 60 })] },
  'fast-sweeper': { elements: [straight('a'), corner('b', { tightness: 0, turnDeg: 60 }), straight('c')] },
  'corner-270': { elements: [straight('a'), corner('b', { tightness: 0.6, turnDeg: 270 }), straight('c')] },
  'double-apex': { elements: [straight('a'), corner('b', { turnDeg: 150, apexType: 'multi' }), straight('c')] },
  'decreasing-radius': { elements: [straight('a'), corner('b', { turnDeg: 120, radiusChange: -1 }), straight('c')] },
  esses: { elements: [straight('a'), corner('b', { turnDeg: 60 }), corner('c', { direction: 'right', turnDeg: 60 }), straight('d')] },
  'open-chicane': { elements: [straight('a', { lengthM: 80 }), chicane('b', { restriction: 'open' }), straight('c', { lengthM: 80 })] },
  'medium-chicane-narrow': { elements: [straight('a', { widthM: 6.5, lengthM: 80 }), chicane('b', { widthM: 6.5 }), straight('c', { widthM: 6.5, lengthM: 80 })] },
  'tight-chicane': { elements: [straight('a', { lengthM: 80 }), chicane('b', { restriction: 'tight', direction: 'right-left' }), straight('c', { lengthM: 80 })] },
}

/**
 * Solves one scenario and keeps the parts worth storing: total time and a coarse trace.
 *
 * @param spec - The track.
 * @returns A small, rounded summary.
 */
function goldenOf(spec: TrackSpec) {
  const result = quasiSteadySolver.compute({ line: lineFor(spec), vehicle: getVehiclePreset('kart') })
  const every = Math.round(TRACE_STEP_M / (result.samples[1]!.s - result.samples[0]!.s))
  const trace = result.samples
    .filter((_, i) => i % every === 0 || i === result.samples.length - 1)
    .map((p) => [round(p.s, 2), round(p.t, 3), round(p.speed, 3)])
  return { solver: quasiSteadySolver.id, totalTimeS: round(result.totalTimeS, 4), lengthM: round(result.lengthM, 3), trace }
}

/** Writes a golden summary as JSON with one trace row per line, so diffs show which samples moved. */
const formatGolden = ({ trace, ...head }: ReturnType<typeof goldenOf>) => {
  const top = JSON.stringify(head, null, 2).slice(0, -2)
  const rows = trace.map((row) => `    ${JSON.stringify(row)}`).join(',\n')
  return `${top},\n  "trace (s m, t s, speed m/s)": [\n${rows}\n  ]\n}\n`
}

describe('golden files (NFR-6)', () => {
  it('stores exactly ten reference scenarios', () => {
    expect(Object.keys(SCENARIOS)).toHaveLength(10)
  })

  for (const [name, spec] of Object.entries(SCENARIOS)) {
    it(`matches the stored trace: ${name}`, async () => {
      await expect(formatGolden(goldenOf(spec))).toMatchFileSnapshot(`./__golden__/${name}.json`)
    })
  }
})
