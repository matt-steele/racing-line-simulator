/**
 * The adjustment delta (SCORE-1, INP-4; Matt, Dec 13): while the user is changing anything that moves
 * the lap time, the delta shows what this adjustment alone has done, measured from the lap time when
 * the adjustment began. It fades out a moment after the user stops, and the next adjustment starts
 * from zero again.
 *
 * @module ui/use-adjustment-delta
 */
import { useEffect, useRef, useState } from 'react'

/** How long the delta stays after the last change or the finger lifting, milliseconds. */
export const DELTA_HOLD_MS = 2000

/** How long the fade out takes before the adjustment is over, milliseconds; matches the CSS. */
export const DELTA_FADE_MS = 400

/** What the readout shows. */
export interface AdjustmentDelta {
  /** Seconds this adjustment added, or saved when negative. */
  readonly deltaS: number
  /** False while fading out. */
  readonly shown: boolean
}

/** One adjustment in progress. */
interface Adjustment {
  /** The lap time when it began, seconds. */
  readonly startS: number
  /** False once it is fading out. */
  readonly shown: boolean
}

/** Starts, holds and ends adjustments; one per hook, kept outside render. */
class AdjustmentClock {
  /** True between an adjustment's first change and the end of its fade. */
  private active = false
  /** True while a finger or mouse button is down. */
  private pressed = false
  /** The hold and fade timers. */
  private timers: number[] = []

  /** Sets the hook's adjustment state. */
  private readonly set: (next: (a: Adjustment | null) => Adjustment | null) => void

  /**
   * A clock for one hook.
   *
   * @param set - Sets the hook's adjustment state.
   */
  constructor(set: (next: (a: Adjustment | null) => Adjustment | null) => void) {
    this.set = set
  }

  /**
   * The lap time moved: begin an adjustment from where it was, or carry on the one in progress.
   *
   * @param fromS - The lap time before the change, seconds.
   */
  change(fromS: number): void {
    if (this.active) this.set((a) => a && { ...a, shown: true })
    else this.set(() => ({ startS: fromS, shown: true }))
    this.active = true
    this.hold()
  }

  /** Another tool or mode: end any adjustment without a fade. */
  reset(): void {
    this.clear()
    this.active = false
    this.set(() => null)
  }

  /** A pointer went down: keep the delta up until it lifts. */
  down(): void {
    this.pressed = true
    if (!this.active) return
    this.clear()
    this.set((a) => a && { ...a, shown: true })
  }

  /** The pointer lifted: start the hold. */
  up(): void {
    this.pressed = false
    this.hold()
  }

  /** Stops the timers. */
  clear(): void {
    this.timers.forEach((t) => window.clearTimeout(t))
    this.timers = []
  }

  /** The hold, then the fade, then the end of the adjustment; held off while a pointer is down. */
  private hold(): void {
    this.clear()
    if (!this.active || this.pressed) return
    this.timers.push(
      window.setTimeout(() => this.set((a) => a && { ...a, shown: false }), DELTA_HOLD_MS),
      window.setTimeout(() => {
        this.active = false
        this.set(() => null)
      }, DELTA_HOLD_MS + DELTA_FADE_MS),
    )
  }
}

/**
 * Follows the lap time and reports what the adjustment in progress has done to it.
 *
 * An adjustment begins with the first change to the lap time and lasts while changes keep coming or
 * a finger or mouse button is down (a slider held still mid-drag), then {@link DELTA_HOLD_MS} more.
 * A change of `context` (another tool or mode, which shows a different run) is not an adjustment:
 * it ends any adjustment and takes the new lap time as the starting point.
 *
 * @param lapTimeS - The lap time shown now, seconds.
 * @param context - What the lap time belongs to; a change here is not an adjustment.
 * @returns The delta to show, or null when no adjustment is in progress.
 */
export function useAdjustmentDelta(lapTimeS: number, context: string): AdjustmentDelta | null {
  // Step 1: the adjustment, its clock, and the last lap time and context seen.
  const [adjustment, setAdjustment] = useState<Adjustment | null>(null)
  const [clock] = useState(() => new AdjustmentClock(setAdjustment))
  const seen = useRef({ lapTimeS, context })

  // Step 2: a lap time change starts or extends an adjustment; a context change ends it quietly.
  useEffect(() => {
    const before = seen.current
    seen.current = { lapTimeS, context }
    if (before.context !== context) clock.reset()
    else if (before.lapTimeS !== lapTimeS) clock.change(before.lapTimeS)
  }, [clock, lapTimeS, context])

  // Step 3: a pointer held down keeps the delta up; lifting it starts the hold.
  useEffect(() => {
    const down = () => clock.down()
    const up = () => clock.up()
    window.addEventListener('pointerdown', down, true)
    window.addEventListener('pointerup', up, true)
    window.addEventListener('pointercancel', up, true)
    return () => {
      window.removeEventListener('pointerdown', down, true)
      window.removeEventListener('pointerup', up, true)
      window.removeEventListener('pointercancel', up, true)
      clock.clear()
    }
  }, [clock])

  return adjustment && { deltaS: lapTimeS - adjustment.startS, shown: adjustment.shown }
}
