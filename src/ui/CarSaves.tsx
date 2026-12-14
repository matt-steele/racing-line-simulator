/**
 * Car saves in the Vehicle editor (PREF-2): name and save the car's type, sliders and
 * driveline, open, rename or delete saved cars, and export or import a car file (TRK-19). Opening one changes only the car.
 *
 * @module ui/CarSaves
 */
import { cleanName } from '@storage'
import { FileButtons } from './FileButtons'
import { NamedSaves } from './NamedSaves'
import { useCarSaves } from './use-car-saves'

/**
 * The car saves section.
 *
 * @returns A section with the save form, a status line and the list of saved cars.
 */
export function CarSaves() {
  // A name already in the list updates that car.
  const saves = useCarSaves()
  return (
    <section className="saves-inline car-saves" aria-label="Car saves">
      <h2 className="editor-title">Car saves</h2>
      <NamedSaves noun="car" saves={saves} updates={(name) => saves.list?.some((s) => s.name === cleanName(name)) ?? false} />
      <FileButtons kinds={['car']} />
    </section>
  )
}
