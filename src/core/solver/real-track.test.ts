// Default inputs on a real circuit (Matt, Dec 14): his copy of the Perris kart track, built from many
// short elements and closed into a loop, with his line. The defaults are read from the whole lap, so
// the map gets about one brake or lift per corner, not dozens of dabs, and they brake where Matt
// brakes in a KA100 there (his reference ribbons, below).
import { describe, expect, it } from 'vitest'
import { arcIntegratorGeometry, type TrackSpec } from '@core/geometry'
import { widestArcLine } from '@core/line'
import { buildVehicle } from '@core/vehicle'
import { corner, straight } from '@test/track-arbitraries'
import { defaultInputs, plannerCar } from './default-inputs'
import { driverCap } from './driver-cap'
import { ghostRun, prepareGhost } from './ghost-run'
import { quasiSteadySolver } from './qss-solver'

/** How far the ghost may stray from the line driven as the app drives it, metres: a few per cent of a kart track's width, under what is drawn. */
const DRIVEN_TOLERANCE_M = 0.25

/** Matt's copy of the Perris kart circuit: 8 m wide, about 800 m, 29 elements. */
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

/** The line points Matt moved and the one he added, from his KA100 reference file (Dec 14). */
const LINE_EDITS = {
  'c0-exit': { alongM: -2.1, offsetM: 3.05 },
  'c0-apex-0': { alongM: 4.9, offsetM: -3.05 },
  'c2-entry': { alongM: 0.45, offsetM: -0.05 },
  'c13-apex-0': { alongM: -6.25, offsetM: 3.05 },
  'c10-apex-0': { alongM: 3.7, offsetM: -3.05 },
  'c9-apex-0': { alongM: 1.45, offsetM: 3.05 },
  'c7-entry': { alongM: 0, offsetM: -2.15 },
  'c5-exit': { alongM: 0.65, offsetM: 1.95 },
  'c1-exit': { alongM: 0, offsetM: 0, removed: true },
}
const ADDED_POINTS = [{ id: 'u1', trackS: 361.52, offsetM: -3.05, kind: 'entry' as const }]

/**
 * Where Matt brakes in a KA100 (100cc 2-stroke, about 23 hp, 168 kg with driver) on this layout,
 * metres along his line: his file's brake ribbons, resolved against the defaults he edited. He
 * lifts to a partial throttle everywhere else.
 */
const MATT_BRAKES = [
  { startS: 89.4, endS: 123.3 },
  { startS: 354.6, endS: 368.4 },
  { startS: 466.2, endS: 475.8 },
  { startS: 658.2, endS: 686.2 },
]

describe('default inputs on a real circuit (INP-5; Matt, Dec 14)', () => {
  // Same steps and car as the app: a 2-stroke kart with 125% power.
  const car = buildVehicle({ type: 'kart', tune: { aero: 0, power: 125 }, driveline: { power: 'twoCycle' } })
  const geometry = arcIntegratorGeometry.compute(REAL_TRACK)
  const line = widestArcLine.compute({ geometry, edgeMarginM: car.widthM / 2 + 0.1, edits: LINE_EDITS, added: ADDED_POINTS })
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
    // Full throttle the moment a brake ends is fine: that throttle ribbon marks where the driver is back on it.
    const brakeEnds = plan.brakes.map((b) => b.endS)
    for (const b of plan.brakes) expect(Math.max(b.startPct, b.endPct)).toBeGreaterThan(0)
    for (const t of plan.throttles.filter((r) => !brakeEnds.includes(r.startS))) expect(Math.min(t.startPct, t.endPct)).toBeLessThan(100)
  })

  it("brakes for every corner Matt brakes for in his KA100, near where he does", () => {
    // Within 15 m either side: his line and the defaults' grid differ a little, and his points are by hand.
    for (const m of MATT_BRAKES) {
      expect(plan.brakes.some((b) => b.startS <= m.endS + 15 && b.endS >= m.startS - 15 && Math.abs(b.startS - m.startS) <= 15)).toBe(true)
    }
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
    expect(run.maxDeviationM).toBeLessThanOrEqual(DRIVEN_TOLERANCE_M)
    expect(run.totalTimeS).toBeLessThan(fastest.totalTimeS * 1.08)
  })
})

describe('lap times of a KA100 on Perris (Matt, Dec 14)', () => {
  // A KA100: the 2-stroke kart at 23 hp (92% power). A real one's best is 42 to 43 s; a sensible lap on
  // the default inputs, which keep grip in hand, about 47 s.
  const car = buildVehicle({ type: 'kart', tune: { aero: 0, power: 92 }, driveline: { power: 'twoCycle' } })
  const geometry = arcIntegratorGeometry.compute(REAL_TRACK)
  const line = widestArcLine.compute({ geometry, edgeMarginM: car.widthM / 2 + 0.1, edits: LINE_EDITS, added: ADDED_POINTS })
  const fastest = quasiSteadySolver.compute({ line, track: geometry, vehicle: car, boundary: 'closedLap' })
  const planned = quasiSteadySolver.compute({ line, track: geometry, vehicle: plannerCar(car), boundary: 'closedLap' })
  const setup = prepareGhost(line, geometry, car)
  const plan = defaultInputs(setup, planned)
  const run = ghostRun(setup, plan, planned.samples[0]!.speed, driverCap(setup, plan, {}, planned))

  it('has a fastest lap like a real KA100 best, 42 to 43 s', () => {
    expect(fastest.totalTimeS).toBeGreaterThan(42)
    expect(fastest.totalTimeS).toBeLessThan(43)
  })

  it('drives the default inputs in about 47 s, on the line', () => {
    expect(run.totalTimeS).toBeGreaterThan(46)
    expect(run.totalTimeS).toBeLessThan(48)
    expect(run.maxDeviationM).toBeLessThanOrEqual(DRIVEN_TOLERANCE_M)
  })
})
