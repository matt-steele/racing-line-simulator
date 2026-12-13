/**
 * The time delta (SCORE-1, INP-4; Matt, Dec 13): while the user is adjusting anything, a big readout
 * under the outcomes strip fades in with what that adjustment has done to the lap time, red with a
 * plus for time added and green with a minus for time saved, then fades out once they stop.
 *
 * @module ui/TimeDelta
 */

/** Props for the time delta. */
export interface TimeDeltaProps {
  /** Seconds the adjustment added; negative when it saved time. */
  readonly deltaS: number
  /** False while fading out. */
  readonly shown?: boolean
}

/** The smallest change worth a colour, seconds (it rounds to 0.01). */
const DELTA_SHOWN_S = 0.005

/**
 * The time delta readout. A change that rounds to nothing shows a grey 0.00, so the user can see the
 * adjustment made no difference.
 *
 * @param props - See {@link TimeDeltaProps}.
 * @param props.deltaS - Seconds added, or saved when negative.
 * @param props.shown - False while fading out.
 * @returns A coloured readout.
 */
export function TimeDelta({ deltaS, shown = true }: TimeDeltaProps) {
  // Step 1: which way it went, with a real minus sign so it lines up with the plus.
  const even = Math.abs(deltaS) < DELTA_SHOWN_S
  const added = deltaS > 0
  const size = Math.abs(deltaS).toFixed(2)
  const text = even ? '0.00' : `${added ? '+' : '−'}${size}`
  const spoken = even ? 'This change makes no difference to the lap time' : `This change makes the lap ${size} seconds ${added ? 'slower' : 'faster'}`
  const tone = even ? 'time-delta-even' : added ? 'time-delta-added' : 'time-delta-saved'
  // Step 2: the readout; it fades in on mount and out while not shown.
  return (
    <div className={`time-delta ${tone}${shown ? '' : ' time-delta-fading'}`} role="status" aria-label={spoken} data-testid="time-delta">
      <span className="time-delta-value">{text}</span>
      <span className="time-delta-unit">s</span>
    </div>
  )
}
