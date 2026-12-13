// The driver's pedal plan: the default plan matches the fastest run, a late brake overcooks
// and costs time, and no plan beats the fastest run (INP-1 to INP-4, T-037).
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { pieceInput, pieceLine } from '@test/line-builders'
import { corner, straight, trackArb } from '@test/track-arbitraries'
import type { BrakeZone, DriverPlan, SolverInput } from './contract'
import { fastestPlan } from './default-plan'
import { quasiSteadySolver } from './qss-solver'
import { inputFor } from './solver-contract.suite'

/** A straight into a 10 m radius 90° bend and out onto a straight. */
const LINE = pieceLine([
  { lengthM: 60, curvature: 0 },
  { lengthM: (Math.PI / 2) * 10, curvature: 1 / 10 },
  { lengthM: 60, curvature: 0 },
])

/**
 * Solves with an optional plan.
 *
 * @param plan - The driver's plan, or none for the fastest run.
 * @param input - The solver input to add it to.
 * @returns The solver result.
 */
const solve = (plan?: DriverPlan, input: SolverInput = pieceInput(LINE)) => quasiSteadySolver.compute(plan ? { ...input, plan } : input)

/**
 * The fastest run's plan with its first zone changed.
 *
 * @param change - Fields to change on the first zone.
 * @returns The changed plan.
 */
function withFirstZone(change: (zone: BrakeZone) => Partial<BrakeZone>): DriverPlan {
  // Copy the plan, changing only the first zone.
  const plan = fastestPlan(solve())
  const [first, ...rest] = plan.zones
  return { zones: [{ ...first!, ...change(first!) }, ...rest] }
}

describe('default plan (INP-5, early)', () => {
  it('finds one zone for one bend, braking before it and back on the throttle after', () => {
    const plan = fastestPlan(solve())
    expect(plan.zones).toHaveLength(1)
    const zone = plan.zones[0]!
    expect(zone.brakeS).toBeLessThan(60)
    expect(zone.turnInS).toBeGreaterThan(zone.brakeS)
    expect(zone.throttleS).toBeGreaterThanOrEqual(zone.turnInS)
  })

  it('reproduces the fastest run within 1.5% and never overcooks, on every reference shape', () => {
    const specs = [
      { elements: [straight('a'), corner('b'), straight('c')] },
      { elements: [straight('a', { lengthM: 60 }), corner('b', { direction: 'right' as const, tightness: 1, turnDeg: 180 }), straight('c', { lengthM: 60 })] },
      { elements: [straight('a'), corner('b', { turnDeg: 60 }), corner('c', { direction: 'right' as const, turnDeg: 60 }), straight('d')] },
    ]
    for (const spec of specs) {
      const input = inputFor(spec)
      const fastest = solve(undefined, input)
      const followed = solve(fastestPlan(fastest), input)
      expect(followed.events).toEqual([])
      expect(followed.totalTimeS / fastest.totalTimeS - 1).toBeLessThan(0.015)
      expect(followed.totalTimeS).toBeGreaterThanOrEqual(fastest.totalTimeS - 1e-9)
    }
  })
})

describe('default plan on random tracks', () => {
  it('keeps zones in driving order and in order inside, and never overcooks', () => {
    fc.assert(
      fc.property(trackArb, (spec) => {
        const input = inputFor(spec)
        const plan = fastestPlan(solve(undefined, input))
        for (const z of plan.zones) {
          expect(z.brakeS).toBeLessThanOrEqual(z.turnInS)
          expect(z.turnInS).toBeLessThanOrEqual(z.throttleS)
        }
        plan.zones.slice(1).forEach((z, n) => expect(plan.zones[n]!.throttleS).toBeLessThanOrEqual(z.brakeS))
        expect(solve(plan, input).events).toEqual([])
      }),
      { numRuns: 15 },
    )
  }, 30_000)
})

describe('following the plan (INP-1 to INP-3)', () => {
  it('is slower when the driver brakes earlier, without overcooking', () => {
    const early = solve(withFirstZone((z) => ({ brakeS: z.brakeS - 10 })))
    expect(early.events).toEqual([])
    expect(early.totalTimeS).toBeGreaterThan(solve().totalTimeS)
  })

  it('tapers brake pressure through a trail-brake stretch', () => {
    const trail = solve(withFirstZone((z) => ({ brakeS: z.brakeS - 6, trailStartS: z.turnInS - 6, trailEndS: z.turnInS })))
    const plain = solve(withFirstZone((z) => ({ brakeS: z.brakeS - 6 })))
    // The taper brakes less hard late on, so the car arrives a little faster than braking flat out early.
    expect(trail.totalTimeS).toBeLessThanOrEqual(plain.totalTimeS)
  })
})

describe('overcooking (INP-4)', () => {
  it('records an event with its cost when the driver brakes too late, and over-slows', () => {
    const fastest = solve()
    const late = solve(withFirstZone((z) => ({ brakeS: z.brakeS + 8 })))
    expect(late.events).toHaveLength(1)
    const event = late.events![0]!
    expect(event.zoneId).toBe('b0')
    expect(event.excessSpeed).toBeGreaterThan(0)
    expect(event.timeLostS).toBeGreaterThan(0)
    expect(late.totalTimeS).toBeGreaterThan(fastest.totalTimeS)
    // Over-slowing: the slowest speed is below the fastest run's slowest.
    const slowest = (r: typeof fastest) => Math.min(...r.samples.map((p) => p.speed))
    expect(slowest(late)).toBeLessThan(slowest(fastest) * 0.97)
  })

  it('records an event when the throttle comes back too early', () => {
    const eager = solve(withFirstZone((z) => ({ throttleS: z.turnInS - 2 })))
    expect(eager.events!.length).toBeGreaterThan(0)
  })

  it('never beats the fastest run, whatever the plan', () => {
    const fastest = solve().totalTimeS
    fc.assert(
      fc.property(fc.float({ min: 0, max: 80, noNaN: true }), fc.float({ min: 0, max: 40, noNaN: true }), fc.float({ min: 0, max: 40, noNaN: true }), (brakeS, turnIn, throttle) => {
        const zone = { id: 'b0', brakeS, turnInS: brakeS + turnIn, throttleS: brakeS + turnIn + throttle }
        expect(solve({ zones: [zone] }).totalTimeS).toBeGreaterThanOrEqual(fastest - 1e-9)
      }),
      { numRuns: 60 },
    )
  })
})
