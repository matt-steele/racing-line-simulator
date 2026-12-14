/**
 * Corner attributes (TRK-4) and chicane attributes (TRK-5).
 *
 * @module ui/ShapeFields
 */
import { degToRad } from '@core/units'
import type { ReactNode } from 'react'
import { effectiveLengthM, MAX_TURN_DEG, type ChicaneSpec, type CornerSpec } from '@core/geometry'
import { formatLength, type DisplayUnits } from '@render'
import { changeLabel, restrictionLabel } from './describe'
import { SegmentedControl } from './SegmentedControl'
import { SliderControl } from './SliderControl'
import { SpectrumSlider } from './SpectrumSlider'

/** Words for the radius change slider. */
const RADIUS_WORDS = { down: 'Decreasing', middle: 'Constant', up: 'Increasing' } as const

/** Words for the width change slider. */
const WIDTH_WORDS = { down: 'Narrows', middle: 'Constant', up: 'Widens' } as const

/** Readout for a corner that does not turn, so has no radius to show. */
const NO_RADIUS = '—'

/**
 * Readout for the corner Radius slider: just the average inside (apex-side) edge
 * radius it gives, the figure drivers use for a corner (TRK-4).
 *
 * @param spec - The corner.
 * @param units - Display units.
 * @returns For example "21.0 m", or a dash for a 0° corner.
 */
function radiusReadout(spec: CornerSpec, units: DisplayUnits): string {
  // Average centreline radius is length over turn, less half the width for the inside edge; a 0° corner has no radius worth showing.
  const turn = degToRad(spec.turnDeg)
  if (turn <= 0) return NO_RADIUS
  return formatLength(effectiveLengthM(spec) / turn - spec.widthM / 2, units)
}

/** Props for the corner fields. */
export interface CornerFieldsProps {
  /** The corner being edited. */
  readonly spec: CornerSpec
  /** Display units, for the radius readout. */
  readonly units: DisplayUnits
  /** Applies a change. */
  readonly onPatch: (patch: Partial<CornerSpec>) => void
  /** The width field, placed between Radius Change and Width Change (PREF-7). */
  readonly widthField: ReactNode
}

/**
 * Corner fields in the fixed order (PREF-7): Left/Right, Apex, Degrees, Radius,
 * Radius Change, Width and Width Change.
 *
 * @param props - See {@link CornerFieldsProps}.
 * @param props.spec - The corner being edited.
 * @param props.units - Display units.
 * @param props.onPatch - Applies a change.
 * @param props.widthField - The width field to place before Width Change.
 * @returns The corner controls.
 */
export function CornerFields({ spec, units, onPatch, widthField }: CornerFieldsProps) {
  // One control per TRK-4 attribute; each change redraws the track immediately.
  // A corner's length always follows its radius and degrees, so the readout is always current (TRK-3).
  return (
    <>
      <SegmentedControl label="Direction" value={spec.direction} onChange={(direction) => onPatch({ direction })} options={[{ value: 'left', label: 'Left' }, { value: 'right', label: 'Right' }]} />
      <SegmentedControl label="Apex" value={spec.apexType} onChange={(apexType) => onPatch({ apexType })} options={[{ value: 'single', label: 'Single' }, { value: 'multi', label: 'Double' }]} />
      <SliderControl label="Degrees" value={spec.turnDeg} onChange={(turnDeg) => onPatch({ turnDeg })} min={0} max={MAX_TURN_DEG} step={1} unit="°" typeable />
      <SpectrumSlider
        label="Radius"
        value={spec.tightness}
        onChange={(tightness) => onPatch({ tightness })}
        min={0}
        max={1}
        readout={radiusReadout(spec, units)}
      />
      <SpectrumSlider
        label="Radius Change"
        value={spec.radiusChange}
        onChange={(radiusChange) => onPatch({ radiusChange })}
        min={-1}
        max={1}
        startLabel="Decreasing"
        middleLabel="Constant"
        endLabel="Increasing"
        readout={changeLabel(spec.radiusChange, RADIUS_WORDS)}
      />
      {widthField}
      <SpectrumSlider
        label="Width Change"
        value={spec.widthChange}
        onChange={(widthChange) => onPatch({ widthChange })}
        min={-1}
        max={1}
        startLabel="Narrows"
        middleLabel="Constant"
        endLabel="Widens"
        readout={changeLabel(spec.widthChange, WIDTH_WORDS)}
      />
    </>
  )
}

/**
 * Chicane fields: direction and restriction.
 *
 * @param props - The chicane and a patch function.
 * @param props.spec - The chicane being edited.
 * @param props.onPatch - Applies a change.
 * @returns The chicane controls.
 */
export function ChicaneFields({ spec, onPatch }: { spec: ChicaneSpec; onPatch: (patch: Partial<ChicaneSpec>) => void }) {
  // Direction picks which way it kinks first; the restriction slider how hard, from open to tight (TRK-5).
  return (
    <>
      <SegmentedControl label="Direction" value={spec.direction} onChange={(direction) => onPatch({ direction })} options={[{ value: 'left-right', label: 'Left-right' }, { value: 'right-left', label: 'Right-left' }]} />
      <SpectrumSlider
        label="Restriction"
        value={spec.restriction}
        onChange={(restriction) => onPatch({ restriction })}
        min={0}
        max={1}
        startLabel="Open"
        middleLabel="Medium"
        endLabel="Tight"
        readout={restrictionLabel(spec.restriction)}
      />
    </>
  )
}

