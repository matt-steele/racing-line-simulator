/**
 * The card for a selected info marker (SCORE-1; Matt, Dec 13): a Position slider scrubs it along
 * the whole resolved line, and the card reads out the run's elapsed time, speed and lateral load there.
 * It changes nothing about the run.
 *
 * @module ui/InfoEditor
 */
import { fromDisplayLength, lengthUnit, speedUnit, toDisplayLength, toDisplaySpeed } from '@render'
import { useScenarioStore, type InfoMarker } from '@state'
import { useCardDrag } from './card-drag'
import { SliderControl } from './SliderControl'
import { lateralText, type Telemetry } from './telemetry'

/** Props for the info editor. */
export interface InfoEditorProps {
  /** The marker. */
  readonly marker: InfoMarker
  /** The run's telemetry at the marker. */
  readonly telemetry: Telemetry
  /** The resolved line's length, metres: the slider's full travel. */
  readonly lengthM: number
  /** The marker's name, for the card's title. */
  readonly title: string
  /** Closes the card. */
  readonly onClose: () => void
}

/**
 * The selected info marker's card.
 *
 * @param props - See {@link InfoEditorProps}.
 * @param props.marker - The marker.
 * @param props.telemetry - The telemetry there.
 * @param props.lengthM - The line's length.
 * @param props.title - Its name.
 * @param props.onClose - Closes the card.
 * @returns A small card with the position slider and three readouts.
 */
export function InfoEditor({ marker, telemetry, lengthM, title, onClose }: InfoEditorProps) {
  // Step 1: units and the store actions.
  const units = useScenarioStore((s) => s.units)
  const moveInfo = useScenarioStore((s) => s.moveInfo)
  const removeInfo = useScenarioStore((s) => s.removeInfo)
  const step = units === 'imperial' ? 1 : 0.5
  const max = Math.floor(toDisplayLength(lengthM, units) / step) * step
  // Step 2: the card, which the user can drag by its header to anywhere on the map.
  const card = useCardDrag()
  return (
    <div className="point-editor info-editor" role="group" aria-label={`${title} telemetry`} ref={card.ref} style={card.style}>
      <div className="point-editor-head" {...card.handle}>
        <span className="point-editor-grip" aria-hidden="true">⠿</span>
        <span className="point-editor-title">{title}</span>
        <button type="button" className="point-editor-remove" onClick={() => (removeInfo(marker.id), onClose())}>
          Remove
        </button>
        <button type="button" className="point-editor-close" aria-label="Close marker" onClick={onClose}>
          ×
        </button>
      </div>
      <SliderControl label="Position" value={Math.min(max, toDisplayLength(telemetry.s, units))} onChange={(v) => moveInfo(marker.id, fromDisplayLength(v, units))} min={0} max={max} step={step} decimals={1} unit={lengthUnit(units)} />
      <dl className="info-readouts" data-testid="info-readouts">
        <div>
          <dt>Elapsed</dt>
          <dd data-testid="info-time">{telemetry.t.toFixed(2)} s</dd>
        </div>
        <div>
          <dt>Speed</dt>
          <dd data-testid="info-speed">{toDisplaySpeed(telemetry.speed, units).toFixed(0)} {speedUnit(units)}</dd>
        </div>
        <div>
          <dt>Lateral</dt>
          <dd data-testid="info-lateral">{lateralText(telemetry.latG)}</dd>
        </div>
      </dl>
    </div>
  )
}
