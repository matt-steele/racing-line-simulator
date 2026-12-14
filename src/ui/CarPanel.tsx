/**
 * The Vehicle editor (CAR-1 to CAR-3): pick Kart, Coupe or Open-wheel and its engine and driven wheels,
 * then tune aero, power, grip and mass, and save cars by name (PREF-2). Opened from the header menu; a bottom sheet on a phone.
 *
 * @module ui/CarPanel
 */
import { buildVehicle, DRIVE_OPTIONS, DRIVELINE_LABELS, drivelineOf, getVehiclePreset, POWER_OPTIONS, TUNE_KEYS, TUNE_RANGE, tuneValue, VEHICLE_TYPES, type DriveLayout, type PowerSource, type TuneKey, type VehicleType } from '@core/vehicle'
import { useScenarioStore, useUiStore } from '@state'
import { CarSaves } from './CarSaves'
import { carValue } from './car-values'
import { ResetInputsButton } from './ResetInputsButton'
import { SegmentedControl } from './SegmentedControl'
import { SliderControl } from './SliderControl'

/** Each slider's name. */
const NAMES: Readonly<Record<TuneKey, string>> = { aero: 'Downforce', power: 'Power', grip: 'Grip', mass: 'Mass' }

/**
 * The car panel.
 *
 * @returns A card with the car type, its driveline, four sliders, a reset button, a reset-inputs button and the car saves.
 */
export function CarPanel() {
  // Step 1: the car as chosen and as built, and the store actions.
  const choice = useScenarioStore((s) => s.car)
  const units = useScenarioStore((s) => s.units)
  const setCarType = useScenarioStore((s) => s.setCarType)
  const tuneCar = useScenarioStore((s) => s.tuneCar)
  const resetTune = useScenarioStore((s) => s.resetTune)
  const setDriveline = useScenarioStore((s) => s.setDriveline)
  const line = drivelineOf(choice.type, choice.driveline)
  const named = <V extends PowerSource | DriveLayout>(list: readonly V[]) => list.map((value) => ({ value, label: DRIVELINE_LABELS[value] }))
  const close = () => useUiStore.getState().setCarOpen(false)
  const car = buildVehicle(choice)
  const options = VEHICLE_TYPES.map((t) => ({ value: t, label: getVehiclePreset(t).label }))
  // Step 2: the type, then a slider per setting: 0 to 100% for downforce (none to high), percent of the baseline for the rest.
  return (
    <section className="saves-panel car-panel" role="dialog" aria-label="Vehicle editor" onKeyDown={(e) => e.key === 'Escape' && close()}>
      <header className="saves-head">
        <h2>Vehicle editor</h2>
        <button type="button" className="save-icon" aria-label="Close vehicle editor" onClick={close}>✕</button>
      </header>
      <SegmentedControl<VehicleType> label="Type" value={choice.type} onChange={setCarType} options={options} />
      <div className="car-driveline">
        <SegmentedControl<PowerSource> label="Engine" value={line.power} onChange={(power) => setDriveline({ power })} options={named(POWER_OPTIONS[choice.type])} />
        {DRIVE_OPTIONS[choice.type].length > 0 && <SegmentedControl<DriveLayout> label="Drive" value={line.drive} onChange={(drive) => setDriveline({ drive })} options={named(DRIVE_OPTIONS[choice.type])} />}
      </div>
      {TUNE_KEYS.map((key) => (
        <SliderControl key={key} label={NAMES[key]} value={tuneValue(choice, key)} onChange={(v) => tuneCar(key, v)} min={TUNE_RANGE[key].min} max={TUNE_RANGE[key].max} step={TUNE_RANGE[key].step} unit={`% · ${carValue(key, car, units)}`} />
      ))}
      <div className="car-foot">
        {car.status === 'placeholder' && <small>Baselines are placeholders for now.</small>}
        <button type="button" className="saves-save" disabled={Object.keys(choice.tune).length === 0} onClick={resetTune}>
          Reset sliders
        </button>
      </div>
      <ResetInputsButton />
      <CarSaves />
    </section>
  )
}
