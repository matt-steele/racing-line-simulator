// NFR-1, SIM-4 (single plan), T-031. Runs with `npm run test:perf`, outside coverage so timings are real.
// a drag must update the line and results inside one 16 ms frame on a mid-range phone.
import { describe, expect, it } from 'vitest'
import { arcIntegratorGeometry, type TrackSpec } from '@core/geometry'
import { widestArcLine } from '@core/line'
import { getVehiclePreset } from '@core/vehicle'
import { chicane, corner, straight } from '@test/track-arbitraries'
import { defaultInputs } from './default-inputs'
import { ghostRun, ghostTime, prepareGhost } from './ghost-run'
import { quasiSteadySolver } from './qss-solver'

/** One frame at 60 fps, in milliseconds. */
const FRAME_MS = 16

/**
 * How much slower a mid-range phone runs this code than a CI runner (the "throttled
 * CPU profile" in the plan). Tight numeric loops typically run about 3 times slower
 * on a mid-range phone, so CI must finish inside a third of a frame.
 */
const PHONE_SLOWDOWN = 3

/** A long, busy track: about 500 m with every element type. */
const BUSY_TRACK: TrackSpec = {
  elements: [
    straight('a', { lengthM: 80 }),
    corner('b', { tightness: 1, turnDeg: 180 }),
    straight('c', { lengthM: 60 }),
    chicane('d', { restriction: 1 }),
    corner('e', { direction: 'right', tightness: 0.2, turnDeg: 90, apexType: 'multi' }),
    chicane('f', { restriction: 0, direction: 'right-left' }),
    corner('g', { tightness: 0.6, turnDeg: 270, radiusChange: -1 }),
    straight('h', { lengthM: 100 }),
  ],
}

/** A typical track while editing: the starting straight-corner-straight plus a chicane. */
const TYPICAL_TRACK: TrackSpec = {
  elements: [straight('a'), corner('b'), straight('c'), chicane('d'), straight('e')],
}

/** Median of a list of numbers. */
const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]!

/** Median wall time of a function over several runs, after a warm-up, in milliseconds. */
const medianMs = (run: () => void, runs = 21) => {
  for (let i = 0; i < 5; i++) run()
  const times: number[] = []
  for (let i = 0; i < runs; i++) {
    const start = performance.now()
    run()
    times.push(performance.now() - start)
  }
  return median(times)
}

describe('solve time (NFR-1)', () => {
  const kart = getVehiclePreset('kart')
  const geometry = arcIntegratorGeometry.compute(BUSY_TRACK)
  const line = widestArcLine.compute({ geometry, edgeMarginM: 0.8 })

  it('solves a 500 m track inside a third of a frame on CI (one frame on a phone)', () => {
    expect(line.lengthM).toBeGreaterThan(450)
    const ms = medianMs(() => quasiSteadySolver.compute({ line, track: geometry, vehicle: kart, boundary: 'flyingStartFreeFinish' }))
    console.info(`solver: ${ms.toFixed(2)} ms for ${line.lengthM.toFixed(0)} m`)
    expect(ms).toBeLessThan(FRAME_MS / PHONE_SLOWDOWN)
  })

  it('rebuilds geometry, line and speed for a typical track inside a third of a frame on CI', () => {
    const ms = medianMs(() => {
      const g = arcIntegratorGeometry.compute(TYPICAL_TRACK)
      const l = widestArcLine.compute({ geometry: g, edgeMarginM: 0.8 })
      quasiSteadySolver.compute({ line: l, track: g, vehicle: kart, boundary: 'flyingStartFreeFinish' })
    })
    console.info(`geometry + line + solver: ${ms.toFixed(2)} ms`)
    expect(ms).toBeLessThan(FRAME_MS / PHONE_SLOWDOWN)
  })

  it('drives the ghost on a 500 m track inside a third of a frame on CI, for a slider move (INP-4)', () => {
    const fastest = quasiSteadySolver.compute({ line, track: geometry, vehicle: kart, boundary: 'flyingStartFreeFinish' })
    const setup = prepareGhost(line, geometry, kart)
    const plan = defaultInputs(setup, fastest)
    const ms = medianMs(() => ghostRun(setup, plan, fastest.samples[0]?.speed ?? 0))
    console.info(`ghost: ${ms.toFixed(2)} ms`)
    expect(ms).toBeLessThan(FRAME_MS / PHONE_SLOWDOWN)
  })

  // With the Inputs tool open or changed ribbons, a line edit also drives the ghost twice (the
  // default ribbons' time and the user's ribbons) on the new line: half a frame on CI.
  it('rebuilds the line, speed and both ghosts for a typical track inside half a frame on CI (INP-4)', () => {
    const g0 = arcIntegratorGeometry.compute(TYPICAL_TRACK)
    const l0 = widestArcLine.compute({ geometry: g0, edgeMarginM: 0.8 })
    const plan = defaultInputs(prepareGhost(l0, g0, kart), quasiSteadySolver.compute({ line: l0, track: g0, vehicle: kart, boundary: 'flyingStartFreeFinish' }))
    const ms = medianMs(() => {
      const g = arcIntegratorGeometry.compute(TYPICAL_TRACK)
      const l = widestArcLine.compute({ geometry: g, edgeMarginM: 0.8 })
      const fastest = quasiSteadySolver.compute({ line: l, track: g, vehicle: kart, boundary: 'flyingStartFreeFinish' })
      const setup = prepareGhost(l, g, kart)
      ghostTime(setup, plan, fastest.samples[0]?.speed ?? 0)
      ghostRun(setup, plan, fastest.samples[0]?.speed ?? 0)
    })
    console.info(`geometry + line + solver + ghosts: ${ms.toFixed(2)} ms`)
    expect(ms).toBeLessThan(FRAME_MS / 2)
  })

  // The default ribbons are worked out again in the background once a line edit settles: one frame on CI.
  it('works out the default ribbons for a typical track inside one frame on CI (INP-5)', () => {
    const g = arcIntegratorGeometry.compute(TYPICAL_TRACK)
    const l = widestArcLine.compute({ geometry: g, edgeMarginM: 0.8 })
    const fastest = quasiSteadySolver.compute({ line: l, track: g, vehicle: kart, boundary: 'flyingStartFreeFinish' })
    const ms = medianMs(() => defaultInputs(prepareGhost(l, g, kart), fastest))
    console.info(`default inputs: ${ms.toFixed(2)} ms`)
    expect(ms).toBeLessThan(FRAME_MS)
  })
})
