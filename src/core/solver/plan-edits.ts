/**
 * The driver's moves of the pedal markers, applied to the plan the fastest run drives
 * (INP-1 to INP-3). Moves are stored as shifts from the default markers, so they keep
 * their meaning when the line changes and the default markers move with it.
 *
 * @module core/solver/plan-edits
 */
import type { BrakeZone, DriverPlan } from './contract'

/** The pedal markers of a brake zone that the driver can move. */
export type PlanMarker = 'brake' | 'turnIn' | 'throttle'

/** The shifts of one zone's markers from their default places, metres along the line; absent is unmoved. */
export type PlanEdit = Partial<Record<PlanMarker, number>>

/** Distance field of each marker in a {@link BrakeZone}. */
const FIELD = { brake: 'brakeS', turnIn: 'turnInS', throttle: 'throttleS' } as const

/**
 * One zone with its markers shifted and kept in order (brake ≤ turn-in ≤ throttle), between
 * the previous zone's throttle point and the next zone's brake point.
 *
 * @param zone - The default zone.
 * @param edit - Its shifts, if any.
 * @param bounds - Where the zone may sit: from the previous zone's throttle point to the next zone's brake point, metres.
 * @param bounds.from - Earliest distance, metres.
 * @param bounds.to - Latest distance, metres.
 * @returns The moved zone.
 */
function editZone(zone: BrakeZone, edit: PlanEdit | undefined, bounds: { from: number; to: number }): BrakeZone {
  // Step 1: shift each marker and keep it inside the zone's room.
  const at = (m: PlanMarker) => Math.min(bounds.to, Math.max(bounds.from, zone[FIELD[m]] + (edit?.[m] ?? 0)))
  // Step 2: keep the markers in driving order; the throttle can never sit before the brake point (INP-2).
  const brakeS = at('brake')
  const turnInS = Math.max(brakeS, at('turnIn'))
  const throttleS = Math.max(turnInS, at('throttle'))
  return { ...zone, brakeS, turnInS, throttleS }
}

/**
 * The plan with the driver's marker moves applied.
 *
 * @param plan - The default plan, from the fastest run.
 * @param edits - Marker shifts by zone id.
 * @returns The plan to drive.
 */
export function applyPlanEdits(plan: DriverPlan, edits: Readonly<Record<string, PlanEdit>>): DriverPlan {
  // Each zone may use the room between its default neighbours, so zones never overlap.
  const zones = plan.zones.map((zone, n) => {
    const from = plan.zones[n - 1]?.throttleS ?? 0
    const to = plan.zones[n + 1]?.brakeS ?? Infinity
    return editZone(zone, edits[zone.id], { from, to })
  })
  return { zones }
}
