/**
 * Info markers on the map (SCORE-1; Matt, Dec 13): read-only markers on the resolved line, added
 * from the Inputs tool's chooser. A tap opens a card that scrubs the marker along the line and reads
 * out the run's telemetry there. They sit on the path the car actually drives, the ghost's once inputs are changed.
 *
 * @module ui/InfoMarkers
 */
import type { SolverResult } from '@core/solver'
import type { Projection } from '@render'
import { useScenarioStore, useUiStore } from '@state'
import { InfoEditor } from './InfoEditor'
import { telemetryAt } from './telemetry'

/** Props for the info markers. */
export interface InfoMarkersProps {
  /** The run shown on the map, whose telemetry the markers read. */
  readonly run: SolverResult
  /** The view's projection. */
  readonly projection: Projection
}

/**
 * The info markers and the selected one's card.
 *
 * @param props - See {@link InfoMarkersProps}.
 * @param props.run - The run shown.
 * @param props.projection - The view's projection.
 * @returns One button per marker, and the card.
 */
export function InfoMarkers({ run, projection }: InfoMarkersProps) {
  // Step 1: the markers, the selected one, and the run's length.
  const markers = useScenarioStore((s) => s.infoMarkers)
  const selected = useUiStore((s) => s.selectedInfo)
  const setSelected = useUiStore((s) => s.setSelectedInfo)
  const setInputSpot = useUiStore((s) => s.setInputSpot)
  const lengthM = run.samples.at(-1)?.s ?? 0
  // Step 2: each marker at the run's place for it; the selected one also gets its card.
  return (
    <>
      {markers.map((m, i) => {
        const tel = telemetryAt(run.samples, m.s)
        if (!tel) return null
        const at = projection.toScreen(tel)
        const isSel = m.id === selected
        const title = `Info marker ${i + 1}`
        return [
          <button key={m.id} type="button" className={isSel ? 'info-marker info-marker-selected' : 'info-marker'} data-testid={`info-${m.id}`} aria-label={title} aria-pressed={isSel} style={{ left: `${at.x}px`, top: `${at.y}px` }}
            onClick={() => (setInputSpot(null), setSelected(isSel ? null : m.id))}>
            <span aria-hidden="true">i</span>
          </button>,
          isSel && <InfoEditor key={`${m.id}-card`} marker={m} telemetry={tel} lengthM={lengthM} title={title} onClose={() => setSelected(null)} />,
        ]
      })}
    </>
  )
}
