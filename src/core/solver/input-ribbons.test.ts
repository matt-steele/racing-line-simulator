// Pedal levels along the ribbons, and the user's ribbon changes kept in their room (INP-1, INP-2).
import { describe, expect, it } from 'vitest'
import type { InputPlan, InputRibbon } from './contract'
import { applyInputEdits, withAddedRibbons } from './input-edits'
import { pedalLevels } from './pedal-levels'

/**
 * A ribbon for a test.
 *
 * @param id - Its id; a leading b makes a brake ribbon.
 * @param startS - Start, metres.
 * @param endS - End, metres.
 * @param pct - Start and end values.
 * @returns The ribbon.
 */
const ribbon = (id: string, startS: number, endS: number, pct: readonly [number, number]): InputRibbon => ({ id, kind: id.startsWith('b') ? 'brake' : 'throttle', startS, endS, startPct: pct[0], endPct: pct[1] })

/** Brake 10 to 20 m easing 100 to 40, throttle 15 to 25 m rising 0 to 100, a second brake 40 to 45 m. */
const PLAN: InputPlan = {
  brakes: [ribbon('b0', 10, 20, [100, 40]), ribbon('b1', 40, 45, [80, 80])],
  throttles: [ribbon('t0', 15, 25, [0, 100])],
}

/** Sample distances every 5 m from 0 to 50. */
const S = Float64Array.from({ length: 11 }, (_, i) => i * 5)

describe('pedal levels', () => {
  it('varies brake pressure linearly along each brake ribbon and is off elsewhere', () => {
    const { brake } = pedalLevels(PLAN, S)
    expect(Array.from(brake).map((v) => +v.toFixed(2))).toEqual([0, 0, 1, 0.7, 0.4, 0, 0, 0, 0.8, 0.8, 0])
  })

  it('is flat out before the first brake, follows a throttle ribbon, holds its end and lifts at the next brake', () => {
    const { throttle } = pedalLevels(PLAN, S)
    expect(Array.from(throttle).map((v) => +v.toFixed(2))).toEqual([1, 1, 0, 0, 0.5, 1, 1, 1, 0, 0, 0])
  })

  it('lets brake and throttle overlap', () => {
    const at = Float64Array.of(17.5)
    const { brake, throttle } = pedalLevels(PLAN, at)
    expect(brake[0]).toBeCloseTo(0.55, 9)
    expect(throttle[0]).toBeCloseTo(0.25, 9)
  })
})

describe('ribbon changes', () => {
  it('moves the ends, sets the values, and keeps each within 0 to 100', () => {
    const edited = applyInputEdits(PLAN, { b0: { startShiftM: 2, endPct: 130 }, t0: { startPct: -5 } })
    expect(edited.brakes[0]).toMatchObject({ startS: 12, endS: 20, startPct: 100, endPct: 100 })
    expect(edited.throttles[0]).toMatchObject({ startPct: 0, endPct: 100 })
    expect(edited.brakes[1]).toBe(PLAN.brakes[1])
  })

  it('pushes the end along when the start slides past it, and the next ribbon of its kind too', () => {
    const edited = applyInputEdits(PLAN, { b0: { startShiftM: 15 } })
    expect(edited.brakes[0]).toMatchObject({ startS: 25, endS: 25 })
    const far = applyInputEdits(PLAN, { b0: { startShiftM: 32, endShiftM: 30 } })
    expect(far.brakes.map((r) => [r.startS, r.endS])).toEqual([[42, 50], [50, 50]])
  })

  it('removes a ribbon and gives its room to its neighbours (Matt, Dec 13)', () => {
    const edited = applyInputEdits(PLAN, { b0: { removed: true }, b1: { startShiftM: -100 } })
    expect(edited.brakes.map((r) => r.id)).toEqual(['b1'])
    expect(edited.brakes[0]).toMatchObject({ startS: 0 })
  })

  it('bounds each point by where its neighbours are driven, not where they start (Matt, Dec 13)', () => {
    const closer = applyInputEdits(PLAN, { b0: { endShiftM: -5 }, b1: { startShiftM: -22 } })
    expect(closer.brakes.map((r) => [r.startS, r.endS])).toEqual([[10, 15], [18, 45]])
    const apart = applyInputEdits(PLAN, { b0: { endShiftM: 15 }, b1: { startShiftM: 10 } })
    expect(apart.brakes.map((r) => [r.startS, r.endS])).toEqual([[10, 35], [50, 50]])
  })

  it('puts an added ribbon among its kind in driving order, and shifts it like a default (Matt, Dec 13)', () => {
    const added = { kind: 'throttle', startS: 30, endS: 38, startPct: 100, endPct: 70 } as const
    const base = withAddedRibbons(PLAN, { x1: { added } })
    expect(base.throttles.map((r) => r.id)).toEqual(['t0', 'x1'])
    expect(base.brakes).toEqual(PLAN.brakes)
    const edited = applyInputEdits(PLAN, { x1: { added, startShiftM: -5, endPct: 50 } })
    expect(edited.throttles[1]).toMatchObject({ id: 'x1', kind: 'throttle', startS: 25, endS: 38, startPct: 100, endPct: 50 })
    expect(edited.throttles[0]).toMatchObject({ startS: 15, endS: 25 })
    expect(applyInputEdits(PLAN, { x1: { added, removed: true } }).throttles).toHaveLength(1)
    expect(withAddedRibbons(PLAN, {})).toBe(PLAN)
  })
})
