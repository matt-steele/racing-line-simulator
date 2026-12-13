/**
 * The time delta (SCORE-1, INP-4; Matt, Dec 13): while the driver's inputs differ from the optimal
 * inputs, a big readout under the outcomes strip shows what they cost, red with a plus for time
 * added and green with a minus for time saved.
 *
 * @module ui/TimeDelta
 */

/** Props for the time delta. */
export interface TimeDeltaProps {
  /** Seconds the user's inputs add against the optimal inputs; negative when they save time. */
  readonly deltaS: number
}

/** The smallest change worth showing, seconds (it rounds to 0.01). */
const DELTA_SHOWN_S = 0.005

/**
 * The time delta readout, or nothing while the change rounds to zero.
 *
 * @param props - See {@link TimeDeltaProps}.
 * @param props.deltaS - Seconds added, or saved when negative.
 * @returns A coloured readout, or null.
 */
export function TimeDelta({ deltaS }: TimeDeltaProps) {
  // Step 1: hide a change that rounds to nothing.
  if (Math.abs(deltaS) < DELTA_SHOWN_S) return null
  // Step 2: a real minus sign for saved time, so it lines up with the plus.
  const added = deltaS > 0
  const text = `${added ? '+' : '−'}${Math.abs(deltaS).toFixed(2)}`
  const spoken = `${Math.abs(deltaS).toFixed(2)} seconds ${added ? 'slower' : 'faster'} than the optimal inputs`
  return (
    <div className={added ? 'time-delta time-delta-added' : 'time-delta time-delta-saved'} role="status" aria-label={spoken} data-testid="time-delta">
      <span className="time-delta-value">{text}</span>
      <span className="time-delta-unit">s</span>
    </div>
  )
}
