/**
 * The replay bar along the bottom of the map (SCORE-1; Matt, Dec 13): the elapsed time, speed and
 * lateral load at the vehicle icon in large type, then play/pause, step back, step forward and a
 * scrub bar over the whole lap. The replay changes nothing about the run.
 *
 * @module ui/ReplayBar
 */
import type { SolverResult } from '@core/solver'
import { speedUnit, toDisplaySpeed } from '@render'
import { useScenarioStore, useUiStore } from '@state'
import { lateralText, telemetryAtTime } from './telemetry'
import { usePlayback } from './use-playback'

/** How far one step moves the replay, seconds. */
const STEP_S = 0.1

/** Props for the replay bar. */
export interface ReplayBarProps {
  /** The run shown on the map. */
  readonly run: SolverResult
}

/**
 * The replay bar.
 *
 * @param props - See {@link ReplayBarProps}.
 * @param props.run - The run shown.
 * @returns The readouts and the player controls.
 */
export function ReplayBar({ run }: ReplayBarProps) {
  // Step 1: where the replay is, and the run's telemetry there.
  const units = useScenarioStore((s) => s.units)
  const playheadT = useUiStore((s) => s.playheadT)
  const playing = useUiStore((s) => s.playing)
  const setPlayheadT = useUiStore((s) => s.setPlayheadT)
  const setPlaying = useUiStore((s) => s.setPlaying)
  const endT = run.samples.at(-1)?.t ?? 0
  usePlayback(endT)
  const tel = telemetryAtTime(run.samples, playheadT)
  const t = Math.min(endT, playheadT)
  // Step 2: stepping pauses; play at the finish starts again from the start, and playing loops.
  const step = (dt: number) => (setPlaying(false), setPlayheadT(Math.min(endT, Math.max(0, t + dt))))
  const play = () => (playing ? setPlaying(false) : (t >= endT && setPlayheadT(0), setPlaying(true)))
  return (
    <section className="replay" aria-label="Replay">
      <dl className="replay-readouts">
        <div>
          <dt>Time</dt>
          <dd data-testid="replay-time">{t.toFixed(2)}<small> s</small></dd>
        </div>
        <div>
          <dt>Speed</dt>
          <dd data-testid="replay-speed">{toDisplaySpeed(tel?.speed ?? 0, units).toFixed(0)}<small> {speedUnit(units)}</small></dd>
        </div>
        <div>
          <dt>Lateral</dt>
          <dd data-testid="replay-lateral">{lateralText(tel?.latG ?? 0)}</dd>
        </div>
      </dl>
      <div className="replay-controls">
        <button type="button" className="replay-button" aria-label="Step back" onClick={() => step(-STEP_S)}>⏮</button>
        <button type="button" className="replay-button replay-play" aria-label={playing ? 'Pause' : 'Play'} onClick={play}>{playing ? '⏸' : '▶'}</button>
        <button type="button" className="replay-button" aria-label="Step forward" onClick={() => step(STEP_S)}>⏭</button>
        <input type="range" className="replay-scrub" aria-label="Replay position" min={0} max={endT} step={0.01} value={t} onChange={(e) => (setPlaying(false), setPlayheadT(Number(e.target.value)))} />
      </div>
    </section>
  )
}
