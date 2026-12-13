/**
 * A tap on the line with the Inputs tool offers to add a brake or a throttle ribbon there
 * (INP-1, INP-2; Matt, Dec 13). A new throttle ribbon eases from full throttle to 70%, a light
 * lift; a new brake ribbon eases from 50% to nothing, a light dab.
 *
 * @module ui/input-tap
 */
import type { RacingLine } from '@core/line'
import type { AddedRibbon, InputPlan, RibbonKind } from '@core/solver'
import type { Projection } from '@render'
import { useUiStore } from '@state'
import { LINE_TAP_PX } from './line-tap'

/** A new ribbon's length, metres, if it has the room. */
const NEW_RIBBON_M = 10

/** The shortest ribbon worth adding, metres. */
const MIN_RIBBON_M = 2

/** A new ribbon's values by kind: a light dab of brake, or full throttle easing to a light lift. */
const NEW_VALUES = { brake: { startPct: 50, endPct: 0 }, throttle: { startPct: 100, endPct: 70 } } as const

/**
 * A new ribbon of one kind starting at a distance along the line, in the gap between that kind's ribbons there.
 *
 * @param plan - The ribbons driven now.
 * @param spot - Which pedal, and where it starts, metres along the line.
 * @param spot.kind - Which pedal.
 * @param spot.s - Where it starts.
 * @param lineLength - The line's length, metres.
 * @returns The ribbon, or null inside another ribbon of its kind or where there is no room.
 */
export function newRibbonAt(plan: InputPlan, { kind, s }: { kind: RibbonKind; s: number }, lineLength: number): AddedRibbon | null {
  // Step 1: no ribbon may start inside another of its kind.
  const list = kind === 'brake' ? plan.brakes : plan.throttles
  if (list.some((r) => r.startS <= s && s <= r.endS)) return null
  // Step 2: it runs up to the next ribbon of its kind at most.
  const next = list.find((r) => r.startS > s)?.startS ?? lineLength
  const endS = Math.min(s + NEW_RIBBON_M, next)
  return endS - s >= MIN_RIBBON_M ? { kind, startS: s, endS, ...NEW_VALUES[kind] } : null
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
 * A map-tap handler that opens the Brake / Throttle chooser where the tap lands on the line,
 * when at least one of them has room there; a tap anywhere else closes it.
 *
 * @param line - The racing line.
 * @param plan - The ribbons driven now, or null to ignore taps (another tool, or editor mode).
 * @returns The handler for the track view's taps.
 */
export function useInputTap(line: RacingLine, plan: InputPlan | null) {
  // Remember the spot; the chooser adds the ribbon the user picks.
  const setInputSpot = useUiStore((s) => s.setInputSpot)
  return (screen: { x: number; y: number }, projection: Projection) => {
    const s = plan ? lineSAtTap(line, projection, screen) : null
    const fits = plan && s !== null && (['brake', 'throttle'] as const).some((kind) => newRibbonAt(plan, { kind, s }, line.lengthM))
    setInputSpot(fits ? { s: s!, x: screen.x, y: screen.y } : null)
  }
}
