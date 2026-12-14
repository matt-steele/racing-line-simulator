/**
 * Plays the replay in real time (SCORE-1; Matt, Dec 13): while playing, the playhead moves
 * forward with the clock, frame by frame, and loops back to the start at the finish.
 *
 * @module ui/use-playback
 */
import { useEffect } from 'react'
import { useUiStore } from '@state'

/**
 * Runs the replay clock while the replay plays.
 *
 * @param endT - The run's length in time, seconds: where play wraps to the start.
 */
export function usePlayback(endT: number): void {
  // Step 1: only while playing.
  const playing = useUiStore((s) => s.playing)
  useEffect(() => {
    if (!playing) return
    // Step 2: each frame moves the playhead by the time since the last one; past the finish it wraps round (Matt, Dec 13).
    let frame = 0
    let last = performance.now()
    const tick = (now: number) => {
      const ui = useUiStore.getState()
      const t = ui.playheadT + (now - last) / 1000
      last = now
      ui.setPlayheadT(endT > 0 ? t % endT : 0)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing, endT])
}
