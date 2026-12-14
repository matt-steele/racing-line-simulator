// CAR-3: each driveline choice changes traction and power delivery in a plausible direction.
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { buildVehicle, TUNE_RANGE, type CarChoice, type VehicleParams, type CarTune, type DriveLayout, type PowerSource, type TuneKey, type VehicleType } from '@core/vehicle'
import { chicane, corner, straight } from '@test/track-arbitraries'
import { inputFor } from './solver-contract.suite'
import { quasiSteadySolver } from './qss-solver'
import { powerAccel, topSpeed } from './vehicle-model'

/** A twisty track: hairpins and a chicane, where getting the power down out of slow corners counts. */
const input = inputFor({ elements: [straight('a', { lengthM: 30 }), corner('b', { tightness: 0.9 }), straight('c', { lengthM: 50 }), corner('d', { tightness: 0.8, direction: 'left' }), chicane('e'), straight('f', { lengthM: 40 })] })

/** Lap time for a built car. */
const lapOf = (vehicle: VehicleParams) => quasiSteadySolver.compute({ ...input, vehicle }).totalTimeS

/** Lap time for a car choice. */
const lap = (car: CarChoice) => lapOf(buildVehicle(car))

/** A slider value on its step grid. */
const valueArb = (key: TuneKey) => fc.integer({ min: TUNE_RANGE[key].min / 5, max: TUNE_RANGE[key].max / 5 }).map((n) => n * 5)

/** Random settings for every slider. */
const tuneArb: fc.Arbitrary<CarTune> = fc.record({ aero: valueArb('aero'), power: valueArb('power'), grip: valueArb('grip'), mass: valueArb('mass') })

/** Engine push at a share of the car's top speed, m/s². */
const pushAt = (type: VehicleType, power: PowerSource, share: number) => {
  const car = buildVehicle({ type, tune: {}, driveline: { power } })
  return powerAccel(car, share * topSpeed(car)) * car.massKg
}

describe.each(['coupe', 'openWheel'] as const)('%s driven wheels (CAR-3)', (type) => {
  it('puts more grip to the road with more driven wheels', () => {
    const share = (drive: DriveLayout) => buildVehicle({ type, tune: {}, driveline: { drive } }).driveShare!
    expect(share('awd')).toBeGreaterThan(share('rwd'))
    expect(share('rwd')).toBeGreaterThan(share('fwd'))
  })

  it('is faster on a twisty track with more driven wheels at the baseline', () => {
    const time = (drive: DriveLayout) => lap({ type, tune: {}, driveline: { drive } })
    expect(time('awd')).toBeLessThan(time('rwd'))
    expect(time('rwd')).toBeLessThan(time('fwd'))
  })

  it('is never slower with more driven wheels at the same mass, whatever the sliders', () => {
    // A power-starved car cannot use the extra traction, so AWD's extra mass alone can cost it; compared at equal mass, traction only helps.
    fc.assert(
      fc.property(tuneArb, fc.constantFrom<PowerSource>('ice', 'ev'), (tune, power) => {
        const fwd = buildVehicle({ type, tune, driveline: { power, drive: 'fwd' } })
        const same = (drive: DriveLayout) => lapOf({ ...buildVehicle({ type, tune, driveline: { power, drive } }), massKg: fwd.massKg })
        expect(same('rwd')).toBeLessThanOrEqual(lapOf(fwd) + 1e-9)
        expect(same('awd')).toBeLessThanOrEqual(same('rwd') + 1e-9)
      }),
      { numRuns: 15 },
    )
  })

  it('pushes harder at low speed with an EV, and is heavier', () => {
    expect(pushAt(type, 'ev', 0.2)).toBeGreaterThan(pushAt(type, 'ice', 0.2))
    expect(buildVehicle({ type, tune: {}, driveline: { power: 'ev' } }).massKg).toBeGreaterThan(buildVehicle({ type, tune: {} }).massKg)
  })
})

/** Engine push at a share of the car's top speed, as a share of what its peak power would give there: how power builds, whatever its size. */
const shapeAt = (power: PowerSource, share: number) => {
  const car = buildVehicle({ type: 'kart', tune: {}, driveline: { power } })
  const v = share * topSpeed(car)
  return powerAccel(car, v) / powerAccel({ ...car, powerCurve: undefined }, v)
}

describe('kart engines (CAR-3)', () => {
  it('builds power from low down most fully when electric and least with a 2-stroke', () => {
    expect(shapeAt('electric', 0.2)).toBeGreaterThan(shapeAt('fourStroke', 0.2))
    expect(shapeAt('fourStroke', 0.2)).toBeGreaterThan(shapeAt('twoCycle', 0.2))
  })

  it('starts each engine from its own power and grip, which the sliders scale (Matt, Dec 13)', () => {
    const hp = (car: VehicleParams) => car.powerW / 745.7
    const four = buildVehicle({ type: 'kart', tune: {} })
    const two = buildVehicle({ type: 'kart', tune: {}, driveline: { power: 'twoCycle' } })
    expect([hp(four), four.gripMu]).toEqual([expect.closeTo(13, 6), expect.closeTo(0.9, 9)])
    // The 2-stroke's grip is calibrated to a KA100's lap of Perris (Matt, Dec 14).
    expect([hp(two), two.gripMu]).toEqual([expect.closeTo(25, 6), expect.closeTo(1.45, 9)])
    expect(hp(buildVehicle({ type: 'kart', tune: { power: 120 }, driveline: { power: 'twoCycle' } }))).toBeCloseTo(30, 6)
  })

  it('pushes hardest near top speed with a 2-stroke', () => {
    expect(pushAt('kart', 'twoCycle', 0.95)).toBeGreaterThan(pushAt('kart', 'fourStroke', 0.95))
    expect(pushAt('kart', 'twoCycle', 0.95)).toBeGreaterThan(pushAt('kart', 'electric', 0.95))
  })

  it('ignores a drive layout and an engine the type does not offer', () => {
    expect(buildVehicle({ type: 'kart', tune: {}, driveline: { power: 'ev', drive: 'awd' } })).toEqual(buildVehicle({ type: 'kart', tune: {} }))
  })
})
