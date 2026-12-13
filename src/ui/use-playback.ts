/**
 * Plays the replay in real time (SCORE-1; Matt, Dec 13): while playing, the playhead moves
 * forward with the clock, frame by frame, and stops at the finish.
 *
 * @module ui/use-playback
 */
import { useEffect } from 'react'
import { useUiStore } from '@state'

/**
 * Runs the replay clock while the replay plays.
 *
 * @param endT - The run's length in time, seconds: where play stops.
 */
export function usePlayback(endT: number): void {
  // Step 1: only while playing.
  const playing = useUiStore((s) => s.playing)
  useEffect(() => {
    if (!playing) return
    // Step 2: each frame moves the playhead by the time since the last one; the finish pauses.
    let frame = 0
    let last = performance.now()
    const tick = (now: number) => {
      const ui = useUiStore.getState()
      const t = Math.min(endT, ui.playheadT + (now - last) / 1000)
      last = now
      ui.setPlayheadT(t)
      if (t >= endT) ui.setPlaying(false)
      else frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing, endT])
}
