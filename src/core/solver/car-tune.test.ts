// CAR-1, CAR-2: every car type loads its baseline, and every slider moves the lap the expected way.
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { buildVehicle, engineBaseline, getVehiclePreset, withDriveline, TUNE_RANGE, VEHICLE_TYPES, type CarChoice, type CarTune, type TuneKey, type VehicleType } from '@core/vehicle'
import { pieceInput, pieceLine } from '@test/line-builders'
import { chicane, corner, straight } from '@test/track-arbitraries'
import { inputFor } from './solver-contract.suite'
import { quasiSteadySolver } from './qss-solver'

/** A track with a slow corner, a fast corner and a chicane, so every slider matters somewhere. */
const input = inputFor({ elements: [straight('a', { lengthM: 60 }), corner('b', { tightness: 0.8 }), straight('c', { lengthM: 40 }), corner('d', { tightness: 0.2 }), chicane('e'), straight('f')] })

/** The lap for a car choice. */
const run = (car: CarChoice) => quasiSteadySolver.compute({ ...input, vehicle: buildVehicle(car) })

/** A long 15 m radius bend: slow enough that grip, not top speed, sets the speed. */
const bend = pieceLine([{ lengthM: 120, curvature: 1 / 15 }])

/** Steady speed halfway round the bend, where the car has settled at its cornering limit. */
const bendSpeed = (car: CarChoice) => {
  const samples = quasiSteadySolver.compute(pieceInput(bend, buildVehicle(car))).samples
  return samples[Math.floor(samples.length / 2)]!.speed
}

/** A slider value on its step grid. */
const valueArb = (key: TuneKey) => fc.integer({ min: TUNE_RANGE[key].min / 5, max: TUNE_RANGE[key].max / 5 }).map((n) => n * 5)

/** Random settings for every slider. */
const tuneArb: fc.Arbitrary<CarTune> = fc.record({ aero: valueArb('aero'), power: valueArb('power'), grip: valueArb('grip'), mass: valueArb('mass') })

/** Two values of one slider, low then high. */
const pairArb = (key: TuneKey) => fc.tuple(valueArb(key), valueArb(key)).map(([a, b]) => [Math.min(a, b), Math.max(a, b)] as const)

/**
 * Checks that raising one slider moves a measure only one way, for random settings of the rest.
 *
 * @param type - The car type.
 * @param key - The slider raised.
 * @param check - Gets the car with the slider low and high, and asserts.
 */
function slider(type: VehicleType, key: TuneKey, check: (low: CarChoice, high: CarChoice) => void): void {
  fc.assert(
    fc.property(tuneArb, pairArb(key), (tune, [lo, hi]) => {
      check({ type, tune: { ...tune, [key]: lo } }, { type, tune: { ...tune, [key]: hi } })
    }),
    { numRuns: 12 },
  )
}

describe.each(VEHICLE_TYPES)('car type %s (CAR-1, CAR-2)', (type) => {
  it('is the presets file baseline, with the default engine power and grip and the default driveline, when the sliders are untouched', () => {
    expect(buildVehicle({ type, tune: {} })).toEqual(withDriveline(engineBaseline(getVehiclePreset(type), type), type))
  })

  it('is never slower with more power or grip', () => {
    for (const key of ['power', 'grip'] as const) slider(type, key, (lo, hi) => expect(run(hi).totalTimeS).toBeLessThanOrEqual(run(lo).totalTimeS + 1e-9))
  })

  it('is never faster with more mass', () => {
    slider(type, 'mass', (lo, hi) => expect(run(hi).totalTimeS).toBeGreaterThanOrEqual(run(lo).totalTimeS - 1e-9))
  })

  it('never takes a slow corner slower with more downforce, given the power to hold its speed there', () => {
    // A weak engine can fail to hold the cornering speed against scrub and rolling resistance (Dec 14), and
    // then the extra drag of downforce really does cost speed; at full power it never does.
    const strong = (car: CarChoice): CarChoice => ({ ...car, tune: { ...car.tune, power: TUNE_RANGE.power.max } })
    slider(type, 'aero', (lo, hi) => expect(bendSpeed(strong(hi))).toBeGreaterThanOrEqual(bendSpeed(strong(lo)) - 1e-9))
  })

  it('adds drag with downforce and keeps drag above zero with none', () => {
    const none = buildVehicle({ type, tune: { aero: 0 } })
    const high = buildVehicle({ type, tune: { aero: 100 } })
    expect(none.downforceClA).toBe(0)
    expect(high.downforceClA).toBeGreaterThan(none.downforceClA)
    expect(high.dragCdA).toBeGreaterThan(none.dragCdA)
    expect(none.dragCdA).toBeGreaterThan(0)
    expect(bendSpeed({ type, tune: { aero: 100 } })).toBeGreaterThan(bendSpeed({ type, tune: { aero: 0 } }))
  })
})
