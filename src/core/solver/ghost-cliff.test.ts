// Matt, Dec 13: moving a brake marker a few metres must not change the lap by tens of seconds.
// The ghost lets go of the brake and gets back on the throttle once it has slowed to a crawl, and
// braking shares the tyres with turning, so the lap changes steadily as a brake end slides along.
import { describe, expect, it } from 'vitest'
import { arcIntegratorGeometry, type TrackSpec } from '@core/geometry'
import { widestArcLine } from '@core/line'
import { buildVehicle, DEFAULT_CAR } from '@core/vehicle'
import { corner, straight } from '@test/track-arbitraries'
import { defaultInputs } from './default-inputs'
import { driverCap } from './driver-cap'
import { ghostRun, prepareGhost } from './ghost-run'
import { RECOVER_SPEED } from './ghost-step'
import { applyInputEdits } from './input-edits'
import { quasiSteadySolver } from './qss-solver'

/**
 * A track like Matt's: a straight into a tight right hairpin, a long left and a straight.
 *
 * @param tightness - How tight the hairpin is, 0 to 1.
 * @param turnDeg - How far it turns, degrees.
 * @returns The track.
 */
const hairpin = (tightness: number, turnDeg: number): TrackSpec => ({
  elements: [straight('e1', { lengthM: 40 }), corner('e2', { direction: 'right', tightness, turnDeg }), corner('e3', { direction: 'left', tightness: 0.6, turnDeg: 200 }), straight('e4', { lengthM: 60 })],
})

/**
 * Laps with the first brake ribbon's end at 69% and moved from 10 m earlier to 30 m later, 1 m at a time.
 *
 * @param spec - The track.
 * @returns Each lap's time and slowest speed.
 */
function sweep(spec: TrackSpec): { timeS: number; slowest: number }[] {
  // Same steps and the same default kart as the app.
  const car = buildVehicle(DEFAULT_CAR)
  const geometry = arcIntegratorGeometry.compute(spec)
  const line = widestArcLine.compute({ geometry, edgeMarginM: car.widthM / 2 + 0.1 })
  const fastest = quasiSteadySolver.compute({ line, track: geometry, vehicle: car, boundary: 'flyingStartFreeFinish' })
  const setup = prepareGhost(line, geometry, car)
  const plan = defaultInputs(setup, fastest)
  return Array.from({ length: 41 }, (_, k) => {
    const edits = { b0: { endShiftM: k - 10, endPct: 69 } }
    const run = ghostRun(setup, applyInputEdits(plan, edits), fastest.samples[0]!.speed, driverCap(setup, plan, edits, fastest))
    return { timeS: run.totalTimeS, slowest: Math.min(...run.samples.map((q) => q.speed)) }
  })
}

describe.each([
  [0.8, 150],
  [0.9, 160],
])('brake end sliding through a hairpin (tightness %s, %s°)', (tightness, turnDeg) => {
  const laps = sweep(hairpin(tightness, turnDeg))

  it('changes the lap by under 4 s for each metre the brake end moves', () => {
    // Not tens of seconds. About 3.3 s where one more metre of too little braking first slides the kart
    // along the barrier in the tight hairpin, which since the 2-stroke's grip was calibrated (Dec 14)
    // happens inside this sweep; the slide costs speed by design.
    const steps = laps.slice(1).map((l, k) => Math.abs(l.timeS - laps[k]!.timeS))
    expect(Math.max(...steps)).toBeLessThan(4)
  })

  it('never leaves the kart crawling: it is back on the throttle below the recovery speed', () => {
    for (const l of laps) expect(l.slowest).toBeGreaterThan(RECOVER_SPEED / 3)
  })
})
