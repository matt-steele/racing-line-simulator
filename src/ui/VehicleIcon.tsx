/**
 * Small car and kart icons for the width presets, so it is clear which kind of
 * circuit a preset is for (TRK-2).
 *
 * @module ui/VehicleIcon
 */

/** SVG paths for each vehicle, top-down in a 24×24 box. */
const PATHS: Readonly<Record<'car' | 'kart', string>> = {
  // A saloon seen from the side: body, cabin and two wheels.
  car: 'M3 15v-3l3-1 3-4h6l3 4 3 1v3h-2M7 15h8M5 15a2 2 0 1 0 4 0a2 2 0 1 0-4 0M15 15a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
  // A kart seen from the side: low chassis, seat, steering wheel and two wheels.
  kart: 'M3 16h18M8 16v-4h4l2-3M14 9l3 1M5 16a2 2 0 1 0 4 0a2 2 0 1 0-4 0M15 16a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
}

/**
 * A vehicle icon.
 *
 * @param props - Which vehicle.
 * @param props.vehicle - Car or kart.
 * @returns A 24×24 SVG icon with an accessible title.
 */
export function VehicleIcon({ vehicle }: { vehicle: 'car' | 'kart' }) {
  // The title gives screen readers the group name that the old headings carried.
  return (
    <svg className="vehicle-icon" viewBox="0 0 24 24" role="img" aria-label={vehicle === 'car' ? 'Car circuit' : 'Kart circuit'}>
      <path d={PATHS[vehicle]} />
    </svg>
  )
}
