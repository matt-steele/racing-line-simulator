/**
 * The car panel (CAR-1 to CAR-3): pick Kart, Coupe or Open-wheel and its engine and driven wheels,
 * then tune aero, power, grip and mass. Opened from the header menu; a bottom sheet on a phone, like the saves panel.
 *
 * @module ui/CarPanel
 */
import { buildVehicle, DRIVE_OPTIONS, DRIVELINE_LABELS, drivelineOf, getVehiclePreset, POWER_OPTIONS, TUNE_KEYS, TUNE_RANGE, tuneValue, VEHICLE_TYPES, type DriveLayout, type PowerSource, type TuneKey, type VehicleParams, type VehicleType } from '@core/vehicle'
import { useScenarioStore, useUiStore, type UnitSystem } from '@state'
import { SegmentedControl } from './SegmentedControl'
import { SliderControl } from './SliderControl'

/** Horsepower per kilowatt. */
const HP_PER_KW = 1.341

/** Pounds per kilogram. */
const LB_PER_KG = 2.2046

/** Each slider's name. */
const NAMES: Readonly<Record<TuneKey, string>> = { aero: 'Downforce', power: 'Power', grip: 'Grip', mass: 'Mass' }

/**
 * What a slider works out to on this car, shown after its percent.
 *
 * @param key - The slider.
 * @param car - The car as built.
 * @param units - Display units.
 * @returns The real value with its unit.
 */
function realValue(key: TuneKey, car: VehicleParams, units: UnitSystem): string {
  // Percent on the slider; the real number beside it, so the user sees what they changed.
  const imperial = units === 'imperial'
  switch (key) {
    case 'aero':
      return `${car.downforceClA.toFixed(1)} m² ClA`
    case 'power':
      return imperial ? `${Math.round((car.powerW / 1000) * HP_PER_KW)} hp` : `${Math.round(car.powerW / 1000)} kW`
    case 'grip':
      return `μ ${car.gripMu.toFixed(2)}`
    case 'mass':
      return imperial ? `${Math.round(car.massKg * LB_PER_KG)} lb` : `${Math.round(car.massKg)} kg`
  }
}

/**
 * The car panel.
 *
 * @returns A card with the car type, its driveline, four sliders and a reset button.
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
    <section className="saves-panel car-panel" role="dialog" aria-label="Car" onKeyDown={(e) => e.key === 'Escape' && close()}>
      <header className="saves-head">
        <h2>Car</h2>
        <button type="button" className="save-icon" aria-label="Close car" onClick={close}>✕</button>
      </header>
      <SegmentedControl<VehicleType> label="Type" value={choice.type} onChange={setCarType} options={options} />
      <div className="car-driveline">
        <SegmentedControl<PowerSource> label="Engine" value={line.power} onChange={(power) => setDriveline({ power })} options={named(POWER_OPTIONS[choice.type])} />
        {DRIVE_OPTIONS[choice.type].length > 0 && <SegmentedControl<DriveLayout> label="Drive" value={line.drive} onChange={(drive) => setDriveline({ drive })} options={named(DRIVE_OPTIONS[choice.type])} />}
      </div>
      {TUNE_KEYS.map((key) => (
        <SliderControl key={key} label={NAMES[key]} value={tuneValue(choice, key)} onChange={(v) => tuneCar(key, v)} min={TUNE_RANGE[key].min} max={TUNE_RANGE[key].max} step={TUNE_RANGE[key].step} unit={`% · ${realValue(key, car, units)}`} />
      ))}
      <div className="car-foot">
        {car.status === 'placeholder' && <small>Baselines are placeholders for now.</small>}
        <button type="button" className="saves-save" disabled={Object.keys(choice.tune).length === 0} onClick={resetTune}>
          Reset sliders
        </button>
      </div>
    </section>
  )
}
