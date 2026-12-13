// Where a tap with the Inputs tool adds a brake or throttle ribbon (INP-1, INP-2; Matt, Dec 13).
import { describe, expect, it } from 'vitest'
import type { InputPlan, InputRibbon } from '@core/solver'
import { newRibbonAt } from './input-tap'

/**
 * A throttle ribbon for a test.
 *
 * @param id - Its id.
 * @param startS - Start, metres.
 * @param endS - End, metres.
 * @returns The ribbon.
 */
const throttle = (id: string, startS: number, endS: number): InputRibbon => ({ id, kind: 'throttle', startS, endS, startPct: 0, endPct: 100 })

/** Throttle ribbons from 10 to 20 m and 50 to 60 m on a 100 m line. */
const PLAN: InputPlan = { brakes: [{ ...throttle('b0', 30, 35), kind: 'brake' }], throttles: [throttle('t0', 10, 20), throttle('t1', 50, 60)] }

describe('a new ribbon', () => {
  it('is a light lift 10 m long where there is room', () => {
    expect(newRibbonAt(PLAN, { kind: 'throttle', s: 30 }, 100)).toEqual({ kind: 'throttle', startS: 30, endS: 40, startPct: 100, endPct: 70 })
  })

  it('stops short of the next throttle ribbon and the end of the line', () => {
    expect(newRibbonAt(PLAN, { kind: 'throttle', s: 45 }, 100)?.endS).toBe(50)
    expect(newRibbonAt(PLAN, { kind: 'throttle', s: 95 }, 100)?.endS).toBe(100)
  })

  it('is not added inside another throttle ribbon or without room', () => {
    expect(newRibbonAt(PLAN, { kind: 'throttle', s: 15 }, 100)).toBeNull()
    expect(newRibbonAt(PLAN, { kind: 'throttle', s: 49 }, 100)).toBeNull()
  })

  it('makes a brake ribbon a light dab, kept clear of the other brake ribbons', () => {
    expect(newRibbonAt(PLAN, { kind: 'brake', s: 15 }, 100)).toEqual({ kind: 'brake', startS: 15, endS: 25, startPct: 50, endPct: 0 })
    expect(newRibbonAt(PLAN, { kind: 'brake', s: 25 }, 100)?.endS).toBe(30)
    expect(newRibbonAt(PLAN, { kind: 'brake', s: 32 }, 100)).toBeNull()
  })
})
