// The driver's marker moves: shifted from the default markers, kept in driving order and
// inside the room between neighbouring zones (INP-1 to INP-3).
import { describe, expect, it } from 'vitest'
import type { DriverPlan } from './contract'
import { applyPlanEdits } from './plan-edits'

/** Two corners: braking 40–50 m with the throttle at 60 m, then 100–110 m with the throttle at 120 m. */
const PLAN: DriverPlan = {
  zones: [
    { id: 'b0', brakeS: 40, turnInS: 50, throttleS: 60 },
    { id: 'b1', brakeS: 100, turnInS: 110, throttleS: 120 },
  ],
}

describe('applying pedal marker moves', () => {
  it('leaves the plan as it is with no moves', () => {
    expect(applyPlanEdits(PLAN, {})).toEqual(PLAN)
  })

  it('shifts each marker by its move, metres along the line', () => {
    const plan = applyPlanEdits(PLAN, { b1: { brake: 4, throttle: -3 } })
    expect(plan.zones[0]).toEqual(PLAN.zones[0])
    expect(plan.zones[1]).toEqual({ id: 'b1', brakeS: 104, turnInS: 110, throttleS: 117 })
  })

  it('keeps brake, turn-in and throttle in driving order (INP-2)', () => {
    const plan = applyPlanEdits(PLAN, { b0: { brake: 15, throttle: -30 } })
    expect(plan.zones[0]).toEqual({ id: 'b0', brakeS: 55, turnInS: 55, throttleS: 55 })
  })

  it('keeps each zone between the previous throttle point and the next brake point', () => {
    const plan = applyPlanEdits(PLAN, { b0: { throttle: 80 }, b1: { brake: -70 } })
    expect(plan.zones[0]!.throttleS).toBe(100)
    expect(plan.zones[1]!.brakeS).toBe(60)
  })
})
