// The car in the scenario: type and sliders are undoable and saved (CAR-1, CAR-2).
import { beforeEach, describe, expect, it } from 'vitest'
import { DEFAULT_CAR } from '@core/vehicle'
import { decodeScenario, encodeScenario } from '@storage'
import { INITIAL_STATE, useScenarioStore } from './scenario-store'
import { scenarioOf } from './scenario-io'

const state = () => useScenarioStore.getState()

beforeEach(() => useScenarioStore.setState(INITIAL_STATE))

describe('car choice', () => {
  it('starts as a kart at its baseline', () => {
    expect(state().car).toEqual(DEFAULT_CAR)
  })

  it('keeps power, grip and mass across a type change, and puts aero back at the new car baseline', () => {
    state().tuneCar('power', 120)
    state().tuneCar('aero', 40)
    state().setCarType('openWheel')
    expect(state().car).toEqual({ type: 'openWheel', tune: { power: 120 } })
  })

  it('makes one undo step per slider drag, and undoes a type change', () => {
    state().tuneCar('grip', 110)
    state().tuneCar('grip', 120)
    state().setCarType('coupe')
    state().undo()
    expect(state().car).toEqual({ type: 'kart', tune: { grip: 120 } })
    state().undo()
    expect(state().car).toEqual(DEFAULT_CAR)
  })

  it('resets the sliders, as an undoable step, and does nothing when they are untouched', () => {
    const before = state().history
    state().resetTune()
    expect(state().history).toBe(before)
    state().tuneCar('mass', 80)
    state().resetTune()
    expect(state().car.tune).toEqual({})
    state().undo()
    expect(state().car.tune).toEqual({ mass: 80 })
  })

  it('saves and loads the car, leaves a default kart out of the file, and drops bad values', () => {
    state().setCarType('coupe')
    state().tuneCar('power', 130)
    const file = JSON.parse(JSON.stringify(encodeScenario(scenarioOf(state()))))
    expect(file.car).toEqual({ type: 'coupe', tune: { power: 130 } })
    useScenarioStore.setState(INITIAL_STATE)
    state().loadScenario(decodeScenario(file)!, null)
    expect(state().car).toEqual({ type: 'coupe', tune: { power: 130 } })
    expect(encodeScenario({ track: INITIAL_STATE.track, car: DEFAULT_CAR })).not.toHaveProperty('car')
    expect(decodeScenario({ ...file, car: { type: 'truck', tune: {} } })).not.toHaveProperty('car')
    expect(decodeScenario({ ...file, car: { type: 'kart', tune: { power: 900, grip: 'x' } } })?.car).toEqual({ type: 'kart', tune: { power: 150 } })
  })

  it('starts an older save without a car as a kart', () => {
    const file = JSON.parse(JSON.stringify(encodeScenario({ track: INITIAL_STATE.track })))
    state().setCarType('coupe')
    state().loadScenario(decodeScenario(file)!, null)
    expect(state().car).toEqual(DEFAULT_CAR)
  })

  it('picks the driveline as an undoable step, saves it, and resets it on a type change (CAR-3)', () => {
    state().setCarType('coupe')
    state().setDriveline({ power: 'ev' })
    state().setDriveline({ drive: 'awd' })
    expect(state().car.driveline).toEqual({ power: 'ev', drive: 'awd' })
    const file = JSON.parse(JSON.stringify(encodeScenario(scenarioOf(state()))))
    expect(decodeScenario(file)?.car?.driveline).toEqual({ power: 'ev', drive: 'awd' })
    expect(decodeScenario({ ...file, car: { ...file.car, driveline: { power: 'steam', drive: 'awd' } } })?.car?.driveline).toEqual({ drive: 'awd' })
    state().undo()
    expect(state().car.driveline).toEqual({ power: 'ev' })
    state().setCarType('kart')
    expect(state().car).toEqual(DEFAULT_CAR)
  })
})
