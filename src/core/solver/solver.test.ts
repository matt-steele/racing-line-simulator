// Quasi-steady-state solver: contract suite and known-answer physics tests (SIM-1, SIM-2, T-026, T-027, T-028).
import { describe, expect, it } from 'vitest'
import { pieceInput, pieceLine, testCar } from '@test/line-builders'
import { AIR_DENSITY, GRAVITY } from './constants'
import { quasiSteadySolver } from './qss-solver'
import { describeSolverContract } from './solver-contract.suite'
import { arcIntegratorGeometry, type TrackSpec } from '@core/geometry'
import { frictionCircleGrip } from '@core/grip'
import { widestArcLine } from '@core/line'
import { getVehiclePreset } from '@core/vehicle'
import { dragAccel, topSpeed } from './vehicle-model'

describeSolverContract(quasiSteadySolver)

const solve = (line: ReturnType<typeof pieceLine>, car = testCar()) => quasiSteadySolver.compute(pieceInput(line, car))

/** The sample nearest a distance along the line. */
const at = (result: ReturnType<typeof solve>, s: number) =>
  result.samples.reduce((best, p) => (Math.abs(p.s - s) < Math.abs(best.s - s) ? p : best))

describe('known answers (SIM-1)', () => {
  it("holds v = sqrt(mu g R) on a constant radius with no aero (no drag or downforce), within 0.5%", () => {
    for (const radius of [5, 15, 40]) {
      const car = testCar({ downforceClA: 0, dragCdA: 0, rollingResistance: 0, corneringDrag: 0 })
      const result = solve(pieceLine([{ lengthM: 3 * radius, curvature: 1 / radius }]), car)
      const mid = at(result, 1.5 * radius)
      expect(Math.abs(mid.speed / Math.sqrt(car.gripMu * GRAVITY * radius) - 1)).toBeLessThan(0.005)
      // At the limit all the grip goes to cornering: lateral g equals mu.
      expect(mid.latG).toBeCloseTo(car.gripMu, 2)
    }
  })

  it('corners faster with downforce, matching v² = mu g / (1/R - mu c)', () => {
    const car = testCar({ downforceClA: 3, massKg: 650, rollingResistance: 0, corneringDrag: 0 })
    const radius = 30
    const c = (0.5 * AIR_DENSITY * car.downforceClA) / car.massKg
    const expected = Math.sqrt((car.gripMu * GRAVITY) / (1 / radius - car.gripMu * c))
    const mid = at(solve(pieceLine([{ lengthM: 90, curvature: 1 / radius }]), car), 45)
    expect(Math.abs(mid.speed / expected - 1)).toBeLessThan(0.005)
    expect(mid.speed).toBeGreaterThan(Math.sqrt(car.gripMu * GRAVITY * radius))
  })

  it('reaches the straight-line top speed where power balances drag and rolling resistance, within 1%', () => {
    const car = testCar()
    const vTop = topSpeed(car)
    expect(car.powerW).toBeCloseTo((0.5 * AIR_DENSITY * car.dragCdA * vTop ** 2 + car.massKg * GRAVITY * car.rollingResistance!) * vTop, 6)
    // Out of a slow hairpin and down a very long straight.
    const result = solve(pieceLine([{ lengthM: 15, curvature: 1 / 5 }, { lengthM: 3000, curvature: 0 }]), car)
    const end = result.samples[result.samples.length - 1]!
    expect(Math.abs(end.speed / vTop - 1)).toBeLessThan(0.01)
    expect(Math.max(...result.samples.map((p) => p.speed))).toBeLessThanOrEqual(vTop * (1 + 1e-9))
  })

  it('brakes over v² / 2a on a straight with no drag, within 1%', () => {
    const car = testCar({ dragCdA: 0, rollingResistance: 0, corneringDrag: 0, downforceClA: 0, powerW: 1e9 })
    const radius = 10
    const result = solve(pieceLine([{ lengthM: 200, curvature: 0 }, { lengthM: 40, curvature: 1 / radius }]), car)
    // The whole straight is braking zone: the car arrives as fast as it can still make the bend.
    const vArc = Math.sqrt(car.gripMu * GRAVITY * radius)
    // The kart brakes harder than it turns (brakeGrip).
    const brakeMu = car.gripMu * (car.brakeGrip ?? 1)
    const expectedStart = Math.sqrt(vArc ** 2 + 2 * brakeMu * GRAVITY * 200)
    expect(Math.abs(result.samples[0]!.speed / expectedStart - 1)).toBeLessThan(0.01)
    const braking = at(result, 100)
    expect(braking.brake).toBeCloseTo(1, 6)
    expect(braking.longG).toBeCloseTo(-brakeMu, 2)
  })

  it('starts on a flying lap at top speed when the first bend is far away', () => {
    const car = testCar()
    const result = solve(pieceLine([{ lengthM: 500, curvature: 0 }, { lengthM: 20, curvature: 1 / 20 }]), car)
    expect(result.samples[0]!.speed).toBeCloseTo(topSpeed(car), 6)
  })

  it('runs flat out through a gentle bend when downforce outgrows the curvature', () => {
    const car = testCar({ downforceClA: 8, massKg: 100, dragCdA: 1, rollingResistance: 0, corneringDrag: 0 })
    const result = solve(pieceLine([{ lengthM: 400, curvature: 0.001 }]), car)
    expect(Math.min(...result.samples.map((p) => p.speed))).toBeCloseTo(topSpeed(car), 6)
  })
})

describe('channels (SIM-2)', () => {
  it('times a constant-speed arc as length over speed', () => {
    const car = testCar({ downforceClA: 0, dragCdA: 0, rollingResistance: 0, corneringDrag: 0 })
    const result = solve(pieceLine([{ lengthM: 60, curvature: 1 / 20 }]), car)
    expect(result.totalTimeS).toBeCloseTo(60 / Math.sqrt(car.gripMu * GRAVITY * 20), 6)
    expect(result.lengthM).toBeCloseTo(60, 9)
  })

  it('steers by atan(wheelbase / R) times the steering ratio, signed by direction', () => {
    const car = testCar()
    const left = at(solve(pieceLine([{ lengthM: 40, curvature: 1 / 10 }]), car), 20)
    const right = at(solve(pieceLine([{ lengthM: 40, curvature: -1 / 10 }]), car), 20)
    expect(left.steeringRad).toBeCloseTo(Math.atan(car.wheelbaseM / 10) * car.steeringRatio, 9)
    expect(right.steeringRad).toBeCloseTo(-left.steeringRad, 9)
    expect(right.latG).toBeLessThan(0)
  })

  it('uses full throttle when power-limited out of a bend', () => {
    const result = solve(pieceLine([{ lengthM: 15, curvature: 1 / 5 }, { lengthM: 300, curvature: 0 }]))
    const accelerating = at(result, 100)
    expect(accelerating.throttle).toBeCloseTo(1, 6)
    expect(accelerating.brake).toBe(0)
    expect(accelerating.longG).toBeGreaterThan(0)
  })

  it('handles a line with a single segment', () => {
    const result = solve(pieceLine([{ lengthM: 0.05, curvature: 0 }]))
    expect(result.samples).toHaveLength(2)
  })
})

describe('steady cornering shares grip with drag (SIM-1)', () => {
  it('never asks the tyres for more than the friction circle in a bend taken at top speed', () => {
    // The track CI's property test found: a wide open chicane taken flat out, where holding top
    // speed needs a push against drag on top of all the sideways grip.
    const spec = {
      elements: [
        { id: 'e0', kind: 'chicane', widthM: 6.603119040908138, direction: 'left-right', restriction: 0 },
        { id: 'e1', kind: 'straight', widthM: 5, lengthM: 10 },
        { id: 'e2', kind: 'straight', widthM: 5, lengthM: 53.04645369644006 },
        { id: 'e3', kind: 'chicane', widthM: 5.09885543399404, direction: 'right-left', restriction: 0 },
        { id: 'e4', kind: 'corner', widthM: 5, direction: 'left', tightness: 0, turnDeg: 0, radiusChange: 0, widthChange: 0, apexType: 'single' },
      ],
    } as const satisfies TrackSpec
    const car = getVehiclePreset('kart')
    const geometry = arcIntegratorGeometry.compute(spec)
    const line = widestArcLine.compute({ geometry, edgeMarginM: 0.8 })
    const result = quasiSteadySolver.compute({ line, track: geometry, vehicle: car, boundary: 'flyingStartFreeFinish' })
    for (const p of result.samples) {
      const used = Math.hypot(p.latG * GRAVITY, p.longG * GRAVITY + dragAccel(car, p.speed))
      const circle = frictionCircleGrip.lateralLimit({ car, speed: p.speed, loadAccel: GRAVITY, gripFactor: 1, lateralAccel: 0 })
      expect(used).toBeLessThanOrEqual(circle * 1.01)
    }
  })
})
