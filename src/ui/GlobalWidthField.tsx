/**
 * Track-wide width: one slider and one-tap presets that set every element at
 * once (TRK-2). Each preset shows a car or kart icon.
 *
 * @module ui/GlobalWidthField
 */
import { WIDTH_LIMITS, WIDTH_PRESET_GROUPS } from '@core/geometry'
import { formatLength, fromDisplayLength, lengthUnit, toDisplayLength, type DisplayUnits } from '@render'
import { useScenarioStore } from '@state'
import { ChipGroup, type Chip } from './ChipGroup'
import { SliderControl } from './SliderControl'
import { VehicleIcon } from './VehicleIcon'

/**
 * Every width preset as a chip with its vehicle icon, labelled in the chosen units.
 *
 * @param units - Display units.
 * @returns The chips, car presets first.
 */
function presetChips(units: DisplayUnits): Chip[] {
  // Flatten the groups; the icon replaces the old group heading.
  return WIDTH_PRESET_GROUPS.flatMap((group) =>
    group.presets.map((p) => ({ id: p.id, label: p.label, value: p.widthM, detail: formatLength(p.widthM, units), icon: <VehicleIcon vehicle={group.vehicle} /> })),
  )
}

/**
 * The track-wide width field.
 *
 * @returns The slider and preset chips.
 */
export function GlobalWidthField() {
  // Step 1: show the shared width; when elements differ, show the first one's and say so.
  const elements = useScenarioStore((s) => s.track.elements)
  const units = useScenarioStore((s) => s.units)
  const setAllWidths = useScenarioStore((s) => s.setAllWidths)
  const first = elements[0]?.widthM ?? 8
  const mixed = elements.some((e) => e.widthM !== first)
  const imperial = units === 'imperial'
  // Step 2: the slider works in display units; the store always holds metres.
  return (
    <>
      <SliderControl
        label={mixed ? 'Track width (mixed)' : 'Track width'}
        value={toDisplayLength(first, units)}
        onChange={(v) => setAllWidths(fromDisplayLength(v, units))}
        min={toDisplayLength(WIDTH_LIMITS.min, units)}
        max={toDisplayLength(WIDTH_LIMITS.max, units)}
        step={imperial ? 1 : 0.5}
        decimals={imperial ? 0 : 1}
        unit={lengthUnit(units)}
      />
      <ChipGroup label="Width presets" value={mixed ? Number.NaN : first} onChange={setAllWidths} chips={presetChips(units)} />
    </>
  )
}
