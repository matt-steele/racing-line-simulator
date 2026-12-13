// NFR-14, T-086: the line, the solver and scoring work from sampled track geometry alone.
// Element references are optional labels, so stripping them (as an imported track or a
// telemetry trace would have none) must give the same run, near enough.
import { describe, expect, it } from 'vitest'
import { arcIntegratorGeometry, sampledGeometry, type TrackGeometry, type TrackSample, type TrackSpec } from '@core/geometry'
import { widestArcLine } from '@core/line'
import { summarizeRun } from '@core/scoring'
import { getVehiclePreset } from '@core/vehicle'
import { chicane, corner, straight } from '@test/track-arbitraries'
import { quasiSteadySolver } from './qss-solver'

/** Edge margin the app uses for the default line, metres. */
const MARGIN_M = 0.8

/** A track with a corner of each kind, plus a chicane. */
const MIXED: TrackSpec = {
  elements: [
    straight('a', { lengthM: 60 }),
    corner('b'),
    straight('c', { lengthM: 40 }),
    chicane('d'),
    straight('e', { lengthM: 40 }),
    corner('f', { direction: 'right', tightness: 1 }),
    straight('g', { lengthM: 50 }),
  ],
}

/**
 * The same track as raw samples: every element label removed.
 *
 * @param built - Geometry built from elements.
 * @returns Geometry built only from its samples.
 */
function rawCopy(built: TrackGeometry): TrackGeometry {
  // Step 1: drop the element label from every sample.
  const samples: TrackSample[] = built.samples.map(({ elementIndex: _label, ...rest }) => rest)
  // Step 2: rebuild, finding corners from curvature alone.
  return sampledGeometry.compute({ samples })
}

/**
 * Line, solver and outcomes on one geometry.
 *
 * @param track - The geometry.
 * @returns The run summary and the line length.
 */
function runOn(track: TrackGeometry) {
  const line = widestArcLine.compute({ geometry: track, edgeMarginM: MARGIN_M })
  const result = quasiSteadySolver.compute({ line, track, vehicle: getVehiclePreset('kart'), boundary: 'flyingStartFreeFinish' })
  return { lineLengthM: line.lengthM, summary: summarizeRun(result) }
}

describe('raw sampled tracks (NFR-14)', () => {
  const built = arcIntegratorGeometry.compute(MIXED)
  const raw = rawCopy(built)

  it('carries no element list or labels', () => {
    expect(raw.elements).toHaveLength(0)
    expect(raw.samples.every((p) => p.elementIndex === undefined)).toBe(true)
    expect(raw.corners.every((c) => c.elementIndex === undefined)).toBe(true)
  })

  it('finds the same corners from curvature as the elements describe', () => {
    // The chicane is two opposite corners; the others are one each.
    expect(raw.corners.map((c) => c.side)).toEqual(built.corners.map((c) => c.side))
    raw.corners.forEach((c, i) => expect(c.apexS[0]!).toBeCloseTo(built.corners[i]!.apexS[0]!, -1))
  })

  it('gives a finite run within 2% of the element-built one', () => {
    const fromElements = runOn(built)
    const fromSamples = runOn(raw)
    expect(Number.isFinite(fromSamples.summary.totalTimeS)).toBe(true)
    expect(Math.abs(fromSamples.summary.totalTimeS / fromElements.summary.totalTimeS - 1)).toBeLessThan(0.02)
    expect(Math.abs(fromSamples.lineLengthM / fromElements.lineLengthM - 1)).toBeLessThan(0.02)
  })
})
