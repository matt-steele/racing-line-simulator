/**
 * Width slider for any element and length slider for straights and chicanes (TRK-2, TRK-3).
 *
 * @module ui/DimensionFields
 */
import { defaultLengthM, effectiveLengthM, lengthRangeM, WIDTH_LIMITS, type ChicaneSpec, type StraightSpec, type TrackElementSpec } from '@core/geometry'
import { formatLength, fromDisplayLength, lengthUnit, toDisplayLength, type DisplayUnits } from '@render'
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
 * Width slider for one element (TRK-2). Track-wide width and presets live in the Track menu.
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
    <SliderControl
        label="Width"
        value={toDisplayLength(spec.widthM, units)}
        onChange={(v) => onPatch({ widthM: fromDisplayLength(v, units) })}
        min={toDisplayLength(WIDTH_LIMITS.min, units)}
        max={toDisplayLength(WIDTH_LIMITS.max, units)}
        step={imperial ? 1 : 0.5}
        decimals={imperial ? 0 : 1}
        unit={lengthUnit(units)}
      />
  )
}

/** Props for the length field: only straights and chicanes have a settable length. */
export interface LengthFieldProps extends DimensionFieldProps {
  /** The straight or chicane being edited; a corner's length follows its radius and degrees (TRK-3). */
  readonly spec: StraightSpec | ChicaneSpec
}

/**
 * Length slider with an "Auto" button that returns to the dynamic default (TRK-3).
 * Straights and chicanes only.
 *
 * @param props - See {@link LengthFieldProps}.
 * @param props.spec - The element being edited.
 * @param props.units - Display units.
 * @param props.onPatch - Applies a change to the element.
 * @returns The length controls.
 */
export function LengthField({ spec, units, onPatch }: LengthFieldProps) {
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
