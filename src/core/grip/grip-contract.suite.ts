/**
 * Contract test suite every grip model must pass (SIM-7, NFR-12).
 *
 * @module core/grip/grip-contract.suite
 */
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { getVehiclePreset, VEHICLE_TYPES } from '@core/vehicle'
import type { GripModel, GripState } from './contract'

/** Any plausible moment for any car. */
const stateArb = fc.record({
  type: fc.constantFrom(...VEHICLE_TYPES),
  speed: fc.double({ min: 0, max: 90, noNaN: true }),
  loadAccel: fc.double({ min: 0, max: 20, noNaN: true }),
  gripFactor: fc.double({ min: 0.3, max: 1.5, noNaN: true }),
  lateralAccel: fc.double({ min: -40, max: 40, noNaN: true }),
}).map(({ type, ...rest }): GripState => ({ car: getVehiclePreset(type), ...rest }))

/**
 * Registers the grip contract tests for one model.
 *
 * @param model - The model under test.
 */
export function describeGripContract(model: GripModel): void {
  describe(`grip contract: ${model.id}`, () => {
    it('has a readable id and description', () => {
      expect(model.id.trim()).not.toBe('')
      expect(model.description.trim()).not.toBe('')
    })

    it('never returns a negative or non-finite limit, and is deterministic', () => {
      fc.assert(
        fc.property(stateArb, (s) => {
          for (const f of [model.lateralLimit, model.driveLimit, model.brakeLimit]) {
            const v = f(s)
            expect(Number.isFinite(v) && v >= 0).toBe(true)
            expect(f({ ...s })).toBe(v)
          }
        }),
      )
    })

    it('gives the full lateral limit to driving and braking when not cornering', () => {
      fc.assert(
        fc.property(stateArb, (s) => {
          const straight = { ...s, lateralAccel: 0 }
          expect(model.driveLimit(straight)).toBeCloseTo(model.lateralLimit(straight), 9)
          expect(model.brakeLimit(straight)).toBeCloseTo((s.car.brakeGrip ?? 1) * model.lateralLimit(straight), 9)
        }),
      )
    })

    it('leaves less for the pedals the harder the car corners, the same either way', () => {
      fc.assert(
        fc.property(stateArb, fc.double({ min: 0, max: 10, noNaN: true }), (s, extra) => {
          const harder = { ...s, lateralAccel: Math.abs(s.lateralAccel) + extra }
          expect(model.driveLimit(harder)).toBeLessThanOrEqual(model.driveLimit(s) + 1e-9)
          expect(model.brakeLimit(harder)).toBeLessThanOrEqual(model.brakeLimit(s) + 1e-9)
          expect(model.driveLimit({ ...s, lateralAccel: -s.lateralAccel })).toBeCloseTo(model.driveLimit(s), 9)
        }),
      )
    })

    it('grips more with more load, a grippier surface or more speed (downforce)', () => {
      fc.assert(
        fc.property(stateArb, fc.double({ min: 0, max: 5, noNaN: true }), (s, more) => {
          const base = model.lateralLimit(s)
          expect(model.lateralLimit({ ...s, loadAccel: s.loadAccel + more })).toBeGreaterThanOrEqual(base - 1e-9)
          expect(model.lateralLimit({ ...s, gripFactor: s.gripFactor + more / 10 })).toBeGreaterThanOrEqual(base - 1e-9)
          expect(model.lateralLimit({ ...s, speed: s.speed + more })).toBeGreaterThanOrEqual(base - 1e-9)
        }),
      )
    })
  })
}
