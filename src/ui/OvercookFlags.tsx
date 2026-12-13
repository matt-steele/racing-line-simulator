/**
 * Flags on the line where the driver overcooked a corner (INP-4): the car arrived faster than
 * it could shed in time, ran wide and slowed to recover. Each flag shows the time it cost.
 *
 * @module ui/OvercookFlags
 */
import type { RacingLine } from '@core/line'
import type { OvercookEvent } from '@core/solver'
import type { Projection } from '@render'
import { pointAtS } from './line-position'

/** Props for the overcook flags. */
export interface OvercookFlagsProps {
  /** The racing line. */
  readonly line: RacingLine
  /** The run's overcook events. */
  readonly events: readonly OvercookEvent[]
  /** The view's projection (VIZ-9). */
  readonly projection: Projection
}

/**
 * The overcook flags, one per event, where the trouble started.
 *
 * @param props - See {@link OvercookFlagsProps}.
 * @param props.line - The racing line.
 * @param props.events - The run's overcook events.
 * @param props.projection - The view's projection.
 * @returns One badge per event; nothing when the driver made every corner.
 */
export function OvercookFlags({ line, events, projection }: OvercookFlagsProps) {
  // Each badge sits at the event's start and reads the time lost to the hundredth.
  return (
    <>
      {events.map((e) => {
        const at = projection.toScreen(pointAtS(line, e.startS))
        const lost = e.timeLostS.toFixed(2)
        return (
          <div key={`${e.zoneId ?? 'free'}-${e.startS}`} className="overcook-flag" data-testid="overcook-flag" role="img" aria-label={`Overcooked, ${lost} seconds lost`} style={{ left: `${at.x}px`, top: `${at.y}px` }}>
            ⚠ +{lost} s
          </div>
        )
      })}
    </>
  )
}
