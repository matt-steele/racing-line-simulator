/**
 * Editor for the selected element: its shape, width and length.
 *
 * @module ui/ElementEditor
 */
import type { TrackElementSpec } from '@core/geometry'
import { useScenarioStore } from '@state'
import { KIND_LABELS } from './describe'
import { LengthField, WidthField } from './DimensionFields'
import { ElementIcon } from './ElementIcon'
import { OrderField } from './OrderField'
import { ChicaneFields, CornerFields } from './ShapeFields'

/**
 * The element editor. Shows a hint when nothing is selected.
 *
 * @returns The editor panel.
 */
export function ElementEditor() {
  // Step 1: find the selected element and its position.
  const elements = useScenarioStore((s) => s.track.elements)
  const selectedId = useScenarioStore((s) => s.selectedId)
  const units = useScenarioStore((s) => s.units)
  const updateElement = useScenarioStore((s) => s.updateElement)
  const index = elements.findIndex((e) => e.id === selectedId)
  const spec = elements[index]
  if (!spec) return <p className="hint">Tap a piece of track, or swipe to a card above, to edit it.</p>
  // Step 2: every field patches this one element.
  const onPatch = (patch: Partial<TrackElementSpec>) => updateElement(spec.id, patch)
  return (
    <section className="panel-section editor" aria-label={`Edit element ${index + 1}`}>
      <h2 className="editor-title">
        <ElementIcon spec={spec} /> {KIND_LABELS[spec.kind]} <span className="editor-index">#{index + 1}</span>
      </h2>
      {spec.kind === 'corner' && <CornerFields spec={spec} units={units} onPatch={onPatch} />}
      {spec.kind === 'chicane' && <ChicaneFields spec={spec} onPatch={onPatch} />}
      <WidthField spec={spec} units={units} onPatch={onPatch} />
      <LengthField spec={spec} units={units} onPatch={onPatch} />
      <OrderField id={spec.id} index={index} count={elements.length} />
    </section>
  )
}
