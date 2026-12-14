// Default inputs on a real circuit (Matt, Dec 14): a copy of a real kart track built from many short
// elements, closed into a loop. The defaults are read from the whole lap, so the map gets about one
// brake and one throttle ribbon per corner, with no empty brakes or idle lifts, not dozens of dabs.
import { describe, expect, it } from 'vitest'
import { arcIntegratorGeometry, type TrackSpec } from '@core/geometry'
import { widestArcLine } from '@core/line'
import { buildVehicle } from '@core/vehicle'
import { corner, straight } from '@test/track-arbitraries'
import { defaultInputs } from './default-inputs'
import { driverCap } from './driver-cap'
import { ghostRun, prepareGhost } from './ghost-run'
import { PRUNED_TOLERANCE_M } from './prune-inputs'
import { quasiSteadySolver } from './qss-solver'

/** Matt's copy of a real kart circuit: 8 m wide, about 800 m, 30 elements. */
const REAL_TRACK: TrackSpec = {
  elements: [
    straight('e1', { lengthM: 119 }),
    corner('e3', { direction: 'right', tightness: 0.36, turnDeg: 0 }),
    corner('e10', { direction: 'right', tightness: 0.84, turnDeg: 110 }),
    straight('e11', { lengthM: 35 }),
    corner('e12', { direction: 'right', tightness: 0.75, turnDeg: 130 }),
    straight('e13', { lengthM: 34 }),
    corner('e14', { direction: 'left', tightness: 0.89, turnDeg: 60 }),
    straight('e15', { lengthM: 19 }),
    corner('e16', { direction: 'right', tightness: 0.5, turnDeg: 5 }),
    straight('e17', { lengthM: 15 }),
    corner('e18', { direction: 'left', tightness: 0.85, turnDeg: 75 }),
    corner('e19', { direction: 'right', tightness: 0.75, turnDeg: 88, radiusChange: 1 }),
    straight('e20', { lengthM: 49 }),
    corner('e21', { direction: 'left', tightness: 0.94, turnDeg: 177 }),
    straight('e22', { lengthM: 38 }),
    corner('e23', { direction: 'left', tightness: 0.78, turnDeg: 48 }),
    corner('e24', { direction: 'right', tightness: 0.93, turnDeg: 90 }),
    straight('e25', { lengthM: 4 }),
    corner('e26', { direction: 'left', tightness: 0.92, turnDeg: 102 }),
    straight('e27', { lengthM: 11 }),
    corner('e28', { direction: 'right', tightness: 0.83, turnDeg: 150, radiusChange: -1 }),
    straight('e29', { lengthM: 14 }),
    corner('e30', { direction: 'right', tightness: 1, turnDeg: 89, radiusChange: -1 }),
    straight('e31', { lengthM: 79 }),
    straight('e32', { lengthM: 71 }),
    corner('e33', { direction: 'right', tightness: 0.86, turnDeg: 158, radiusChange: 1 }),
    straight('e34', { lengthM: 15 }),
    corner('e35', { direction: 'right', tightness: 0.5, turnDeg: 1.5 }),
    straight('e36', { lengthM: 81 }),
  ],
  start: { x: 5.723807710858274, y: 7.417297511809364, heading: 0 },
  closed: true,
}

/** The line points Matt moved. */
const LINE_EDITS = {"c0-exit": {alongM: 1.299999999999983, offsetM: 0.95}, "c0-apex-0": {alongM: 4.900000000000006, offsetM: -3.04999990026315}, "c2-entry": {alongM: 2.3999999999999773, offsetM: -2.85}}

describe('default inputs on a real circuit (INP-5; Matt, Dec 14)', () => {
  // Same steps and car as the app: a 2-stroke kart with 125% power.
  const car = buildVehicle({ type: 'kart', tune: { aero: 0, power: 125 }, driveline: { power: 'twoCycle' } })
  const geometry = arcIntegratorGeometry.compute(REAL_TRACK)
  const line = widestArcLine.compute({ geometry, edgeMarginM: car.widthM / 2 + 0.1, edits: LINE_EDITS })
  const fastest = quasiSteadySolver.compute({ line, track: geometry, vehicle: car, boundary: 'closedLap' })
  const setup = prepareGhost(line, geometry, car)
  const plan = defaultInputs(setup, fastest)

  it('is a closed lap', () => {
    expect(geometry.closed).toBe(true)
  })

  it('places about one brake and one throttle ribbon per corner, not a cluster per element', () => {
    // The circuit has a dozen corners; the old per-element reading placed 17 brakes and 25 throttles.
    expect(plan.brakes.length).toBeLessThanOrEqual(12)
    expect(plan.throttles.length).toBeLessThanOrEqual(12)
  })

  it('has no empty brakes and no lifts that do not lift', () => {
    for (const b of plan.brakes) expect(Math.max(b.startPct, b.endPct)).toBeGreaterThan(0)
    for (const t of plan.throttles) expect(Math.min(t.startPct, t.endPct)).toBeLessThan(100)
  })

  it('keeps the ribbons in driving order, inside the lap', () => {
    for (const list of [plan.brakes, plan.throttles]) {
      for (const r of list) {
        expect(r.startS).toBeLessThanOrEqual(r.endS)
        expect(r.endS).toBeLessThanOrEqual(line.lengthM + 1e-6)
      }
      expect(list.map((r) => r.startS)).toEqual(list.map((r) => r.startS).sort((a, b) => a - b))
    }
  })

  it('holds the line driven as the app drives untouched ribbons, within a few per cent of the fastest lap', () => {
    const run = ghostRun(setup, plan, fastest.samples[0]!.speed, driverCap(setup, plan, {}, fastest))
    expect(run.maxDeviationM).toBeLessThanOrEqual(PRUNED_TOLERANCE_M)
    expect(run.totalTimeS).toBeLessThan(fastest.totalTimeS * 1.08)
  })
})
