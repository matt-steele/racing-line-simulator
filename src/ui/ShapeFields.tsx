/**
 * Corner attributes (TRK-4) and chicane attributes (TRK-5).
 *
 * @module ui/ShapeFields
 */
import type { ChicaneSpec, CornerSpec } from '@core/geometry'
import { SegmentedControl } from './SegmentedControl'
import { SliderControl } from './SliderControl'

/**
 * Corner fields: direction, speed class, degrees, radius progression, width profile and apex type.
 *
 * @param props - The corner and a patch function.
 * @param props.spec - The corner being edited.
 * @param props.onPatch - Applies a change.
 * @returns The corner controls.
 */
export function CornerFields({ spec, onPatch }: { spec: CornerSpec; onPatch: (patch: Partial<CornerSpec>) => void }) {
  // One control per TRK-4 attribute; each change redraws the track immediately.
  return (
    <>
      <SegmentedControl label="Direction" value={spec.direction} onChange={(direction) => onPatch({ direction })} options={[{ value: 'left', label: 'Left' }, { value: 'right', label: 'Right' }]} />
      <SliderControl label="Degrees of turn" value={spec.turnDeg} onChange={(turnDeg) => onPatch({ turnDeg })} min={0} max={180} step={5} unit="°" />
      <SegmentedControl label="Speed" value={spec.speedClass} onChange={(speedClass) => onPatch({ speedClass })} options={[{ value: 'hairpin', label: 'Hairpin' }, { value: 'medium', label: 'Medium' }, { value: 'fast', label: 'Fast' }]} />
      <SegmentedControl
        label="Radius"
        value={spec.radiusProgression}
        onChange={(radiusProgression) => onPatch({ radiusProgression })}
        options={[{ value: 'decreasing', label: 'Tightens' }, { value: 'constant', label: 'Constant' }, { value: 'increasing', label: 'Opens' }]}
      />
      <SegmentedControl
        label="Width through corner"
        value={spec.widthProfile}
        onChange={(widthProfile) => onPatch({ widthProfile })}
        options={[{ value: 'narrowing', label: 'Narrows' }, { value: 'constant', label: 'Constant' }, { value: 'widening', label: 'Widens' }]}
      />
      <SegmentedControl label="Apex" value={spec.apexType} onChange={(apexType) => onPatch({ apexType })} options={[{ value: 'single', label: 'Single' }, { value: 'multi', label: 'Double' }]} />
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
  // Direction picks which way it kinks first; restriction how hard.
  return (
    <>
      <SegmentedControl label="Direction" value={spec.direction} onChange={(direction) => onPatch({ direction })} options={[{ value: 'left-right', label: 'Left-right' }, { value: 'right-left', label: 'Right-left' }]} />
      <SegmentedControl
        label="Restriction"
        value={spec.restriction}
        onChange={(restriction) => onPatch({ restriction })}
        options={[{ value: 'open', label: 'Open' }, { value: 'medium', label: 'Medium' }, { value: 'tight', label: 'Tight' }]}
      />
    </>
  )
}

