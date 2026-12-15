// SIM-7, T-084: the v1 friction-circle grip model passes the grip contract and its known answers.
import { describe, expect, it } from 'vitest'
import { getVehiclePreset } from '@core/vehicle'
import { frictionCircleGrip } from './friction-circle'
import { describeGripContract } from './grip-contract.suite'

describeGripContract(frictionCircleGrip)

describe('friction circle', () => {
  const kart = getVehiclePreset('kart')
  const flat = { car: kart, speed: 20, loadAccel: 9.81, gripFactor: 1, lateralAccel: 0 }

  it('gives mu g with no downforce on flat ground', () => {
    expect(frictionCircleGrip.lateralLimit(flat)).toBeCloseTo(kart.gripMu * 9.81, 12)
  })

  it('shares the circle: cornering at 60% leaves 80% for the pedals', () => {
    const total = kart.gripMu * 9.81
    expect(frictionCircleGrip.brakeLimit({ ...flat, lateralAccel: 0.6 * total })).toBeCloseTo(0.8 * total * (kart.brakeGrip ?? 1), 9)
  })

  it('scales with the surface grip factor (SIM-6)', () => {
    expect(frictionCircleGrip.lateralLimit({ ...flat, gripFactor: 0.5 })).toBeCloseTo(0.5 * kart.gripMu * 9.81, 12)
  })

  it('adds downforce with speed squared', () => {
    const openWheel = getVehiclePreset('openWheel')
    const slow = frictionCircleGrip.lateralLimit({ ...flat, car: openWheel, speed: 10 })
    const fast = frictionCircleGrip.lateralLimit({ ...flat, car: openWheel, speed: 60 })
    expect(fast).toBeGreaterThan(2 * slow)
  })

  it('has no grip when a crest lifts the load away', () => {
    expect(frictionCircleGrip.lateralLimit({ ...flat, loadAccel: -1, speed: 0 })).toBe(0)
  })
})
