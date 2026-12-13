/**
 * The car line under the outcomes strip (SCORE-1): the car's type, engine and drive,
 * power, mass, grip and downforce. Read-only; the Vehicle editor changes them.
 *
 * @module ui/CarSummary
 */
import { buildVehicle, DRIVE_OPTIONS, DRIVELINE_LABELS, drivelineOf, getVehiclePreset } from '@core/vehicle'
import { useScenarioStore } from '@state'
import { carValue } from './car-values'

/**
 * The car line.
 *
 * @returns One small line of text, for example "Kart · 4-stroke · 15 kW · 165 kg · μ 1.50 · 0.0 m² ClA".
 */
export function CarSummary() {
  // Step 1: the car as chosen and as built.
  const choice = useScenarioStore((s) => s.car)
  const units = useScenarioStore((s) => s.units)
  const car = buildVehicle(choice)
  const line = drivelineOf(choice.type, choice.driveline)
  // Step 2: type, engine, drive (karts have none to choose), then the four settings in the editor's order.
  const parts = [
    getVehiclePreset(choice.type).label,
    DRIVELINE_LABELS[line.power],
    ...(DRIVE_OPTIONS[choice.type].length > 0 ? [DRIVELINE_LABELS[line.drive]] : []),
    carValue('power', car, units),
    carValue('mass', car, units),
    carValue('grip', car, units),
    carValue('aero', car, units),
  ]
  return (
    <p className="car-summary" data-testid="car-summary">
      {parts.join(' · ')}
    </p>
  )
}
