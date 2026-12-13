/**
 * A tap on the line with the Inputs tool adds a throttle ribbon there and opens its card
 * (INP-2; Matt, Dec 13): by default it eases from full throttle to 70%, a light lift.
 *
 * @module ui/input-tap
 */
import type { RacingLine } from '@core/line'
import type { AddedRibbon, InputPlan } from '@core/solver'
import type { Projection } from '@render'
import { useScenarioStore, useUiStore } from '@state'
import { LINE_TAP_PX } from './line-tap'

/** A new throttle ribbon's length, metres, if it has the room. */
const NEW_RIBBON_M = 10

/** The shortest throttle ribbon worth adding, metres. */
const MIN_RIBBON_M = 2

/** A new ribbon's values: full throttle easing to a light lift. */
const LIFT = { startPct: 100, endPct: 70 } as const

/**
 * A new throttle ribbon starting at a distance along the line, in the gap between the throttle ribbons there.
 *
 * @param plan - The ribbons driven now.
 * @param s - Where it starts, metres along the line.
 * @param lineLength - The line's length, metres.
 * @returns The ribbon, or null inside another throttle ribbon or where there is no room.
 */
export function newThrottleAt(plan: InputPlan, s: number, lineLength: number): AddedRibbon | null {
  // Step 1: no ribbon may start inside another of its kind.
  if (plan.throttles.some((r) => r.startS <= s && s <= r.endS)) return null
  // Step 2: it runs up to the next throttle ribbon at most.
  const next = plan.throttles.find((r) => r.startS > s)?.startS ?? lineLength
  const endS = Math.min(s + NEW_RIBBON_M, next)
  return endS - s >= MIN_RIBBON_M ? { kind: 'throttle', startS: s, endS, ...LIFT } : null
}

/**
 * Where a tap lands on the line, metres along it, when it is on the line.
 *
 * @param line - The racing line.
 * @param projection - The view's projection.
 * @param tap - The tap, pixels from the map's top-left corner.
 * @returns The distance along the line, or null off the line.
 */
function lineSAtTap(line: RacingLine, projection: Projection, tap: { x: number; y: number }): number | null {
  // The nearest drawn line point on screen, if it is close enough.
  let best: number | null = null
  let bestPx = LINE_TAP_PX
  for (const p of line.points) {
    const at = projection.toScreen(p)
    const d = Math.hypot(at.x - tap.x, at.y - tap.y)
    if (d <= bestPx) [best, bestPx] = [p.s, d]
  }
  return best
}

/**
 * A map-tap handler that adds a throttle ribbon where the tap lands on the line, and opens its card.
 *
 * @param line - The racing line.
 * @param plan - The ribbons driven now, or null to ignore taps (another tool, or editor mode).
 * @returns The handler for the track view's taps.
 */
export function useInputTap(line: RacingLine, plan: InputPlan | null) {
  // Add, then open the new ribbon's start so its values can be set straight away.
  const addRibbon = useScenarioStore((s) => s.addRibbon)
  const setSelectedRibbon = useUiStore((s) => s.setSelectedRibbon)
  return (screen: { x: number; y: number }, projection: Projection) => {
    const s = plan ? lineSAtTap(line, projection, screen) : null
    const ribbon = plan && s !== null ? newThrottleAt(plan, s, line.lengthM) : null
    if (ribbon) setSelectedRibbon({ id: addRibbon(ribbon), end: 'start' })
  }
}
