/**
 * The outcome dashboard: one compact strip over the map that doubles as the
 * speed colour legend (SCORE-1, VIZ-5).
 *
 * Open, it shows the total time, the slowest and fastest speed at the ends of the
 * colour bar, and the average speed. A tap collapses it to the total time alone,
 * so it never crowds a phone screen.
 *
 * @module ui/OutcomesStrip
 */
import type { RunSummary } from '@core/scoring'
import { SPEED_GRADIENT, speedUnit, toDisplaySpeed, type DisplayUnits } from '@render'

/** Props for the outcomes strip. */
export interface OutcomesStripProps {
  /** The run's numbers, in SI units. */
  readonly summary: RunSummary
  /** Display units for the speeds. */
  readonly units: DisplayUnits
  /** True to show every number; false shows the total time only. */
  readonly open: boolean
  /** Called with the new open state when the user taps the strip. */
  readonly onOpenChange: (open: boolean) => void
}

/**
 * A speed as a whole number in display units.
 *
 * @param speed - Speed in m/s.
 * @param units - Display units.
 * @returns For example "81".
 */
const whole = (speed: number, units: DisplayUnits): string => toDisplaySpeed(speed, units).toFixed(0)

/**
 * The outcomes strip.
 *
 * @param props - See {@link OutcomesStripProps}.
 * @param props.summary - The run's numbers.
 * @param props.units - Display units.
 * @param props.open - Whether every number is shown.
 * @param props.onOpenChange - Called when the user taps the strip.
 * @returns A single tappable strip.
 */
export function OutcomesStrip({ summary, units, open, onOpenChange }: OutcomesStripProps) {
  // Step 1: the numbers in display units, and one sentence for screen readers.
  const unit = speedUnit(units)
  const [min, avg, max] = [summary.minSpeed, summary.averageSpeed, summary.maxSpeed].map((v) => whole(v, units))
  const time = summary.totalTimeS.toFixed(2)
  const spoken = `Time ${time} seconds, average ${avg}, slowest ${min}, fastest ${max} ${unit}. Tap to ${open ? 'collapse' : 'show speeds'}.`
  // Step 2: the strip; the speed part only while open.
  return (
    <button type="button" className={open ? 'outcomes' : 'outcomes outcomes-closed'} aria-expanded={open} aria-label={spoken} data-testid="outcomes" onClick={() => onOpenChange(!open)}>
      <span className="outcomes-time">
        <span className="outcomes-value" data-testid="outcome-time">{time}</span>
        <span className="outcomes-unit">s</span>
      </span>
      {open && (
        <span className="outcomes-speeds">
          <span className="outcomes-legend">
            <span data-testid="outcome-min">{min}</span>
            <span className="outcomes-bar" style={{ background: SPEED_GRADIENT }} />
            <span data-testid="outcome-max">{max}</span>
          </span>
          <span className="outcomes-avg">
            avg <strong data-testid="outcome-avg">{avg}</strong> {unit}
          </span>
        </span>
      )}
    </button>
  )
}
