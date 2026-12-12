/**
 * Width (with one-tap presets) and length sliders for any element (TRK-2, TRK-3).
 *
 * @module ui/DimensionFields
 */
import { defaultLengthM, effectiveLengthM, lengthRangeM, WIDTH_LIMITS, WIDTH_PRESET_GROUPS, type TrackElementSpec } from '@core/geometry'
import { formatLength, fromDisplayLength, lengthUnit, toDisplayLength, type DisplayUnits } from '@render'
import { ChipGroup, type ChipSection } from './ChipGroup'
import { SliderControl } from './SliderControl'

/** Props shared by the dimension fields. */
export interface DimensionFieldProps {
  /** The element being edited. */
  readonly spec: TrackElementSpec
  /** Display units. */
  readonly units: DisplayUnits
  /** Applies a change to the element. */
  readonly onPatch: (patch: Partial<TrackElementSpec>) => void
}

/**
 * The width presets as chip sections, labelled in the chosen units.
 *
 * @param units - Display units.
 * @returns Chip sections for the car and kart groups.
 */
function widthChips(units: DisplayUnits): ChipSection[] {
  // One section per preset group, with each width shown in the chosen units.
  return WIDTH_PRESET_GROUPS.map((group) => ({
    label: group.label,
    chips: group.presets.map((p) => ({ id: p.id, label: p.label, value: p.widthM, detail: formatLength(p.widthM, units) })),
  }))
}

/**
 * Width slider and presets (TRK-2).
 *
 * @param props - See {@link DimensionFieldProps}.
 * @param props.spec - The element being edited.
 * @param props.units - Display units.
 * @param props.onPatch - Applies a change to the element.
 * @returns The width controls.
 */
export function WidthField({ spec, units, onPatch }: DimensionFieldProps) {
  // The slider works in display units; the store always holds metres.
  const imperial = units === 'imperial'
  return (
    <>
      <SliderControl
        label="Track width"
        value={toDisplayLength(spec.widthM, units)}
        onChange={(v) => onPatch({ widthM: fromDisplayLength(v, units) })}
        min={toDisplayLength(WIDTH_LIMITS.min, units)}
        max={toDisplayLength(WIDTH_LIMITS.max, units)}
        step={imperial ? 1 : 0.5}
        decimals={imperial ? 0 : 1}
        unit={lengthUnit(units)}
      />
      <ChipGroup label="Width presets" value={spec.widthM} onChange={(widthM) => onPatch({ widthM })} sections={widthChips(units)} />
    </>
  )
}

/**
 * Length slider with an "Auto" button that returns to the dynamic default (TRK-3).
 *
 * @param props - See {@link DimensionFieldProps}.
 * @param props.spec - The element being edited.
 * @param props.units - Display units.
 * @param props.onPatch - Applies a change to the element.
 * @returns The length controls.
 */
export function LengthField({ spec, units, onPatch }: DimensionFieldProps) {
  // Step 1: the slider range comes from the geometry rules, converted to display units.
  const range = lengthRangeM(spec)
  const auto = spec.lengthM === undefined
  // Step 2: slider plus a toggle back to the automatic length.
  return (
    <div className="length-field">
      <SliderControl
        label={auto ? 'Length (auto)' : 'Length'}
        value={toDisplayLength(effectiveLengthM(spec), units)}
        onChange={(v) => onPatch({ lengthM: fromDisplayLength(v, units) })}
        min={Math.floor(toDisplayLength(range.min, units))}
        max={Math.ceil(toDisplayLength(range.max, units))}
        step={1}
        unit={lengthUnit(units)}
      />
      <button type="button" className="text-button" disabled={auto} onClick={() => onPatch({ lengthM: undefined })}>
        Auto ({formatLength(defaultLengthM(spec), units, 0)})
      </button>
    </div>
  )
}
