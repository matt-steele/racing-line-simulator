/**
 * Car saves' data and actions (PREF-2): named cars saved, opened, renamed and
 * deleted through the active storage (PREF-8). Opening a car changes only the car, and undo puts it back.
 *
 * @module ui/use-car-saves
 */
import { activeStorage, useScenarioStore } from '@state'
import { cleanName } from '@storage'
import { useSaveList, type Runner, type Saves } from './use-saves'

/**
 * The car store of the active storage, read at call time so a storage picked at startup is used.
 *
 * @returns The named car store.
 */
const carStore = () => activeStorage().cars

/**
 * Reads and changes the named car saves.
 *
 * @returns The list, a status note and the actions.
 */
export function useCarSaves(): Saves {
  // The shared list machinery, on the car store.
  const { list, status, run } = useSaveList(carStore)
  return { list, status, ...carActions(run, list) }
}

/**
 * The save, load, rename and delete actions for cars.
 *
 * @param run - Runs an action, shows its note and refreshes the list.
 * @param list - The saves as last read, to find one with the same name.
 * @returns The four actions.
 */
function carActions(run: Runner, list: Saves['list']): Pick<Saves, 'save' | 'load' | 'rename' | 'remove'> {
  // Saving under a name that is already listed updates that save, so the list never holds two cars of one name.
  const store = useScenarioStore
  return {
    save: (name) =>
      run(async () => {
        const same = list?.find((s) => s.name === cleanName(name))
        const saved = await carStore().save(name, store.getState().car, same?.id)
        return `Saved “${saved.name}”`
      }),
    load: (id) =>
      run(async () => {
        const saved = await carStore().load(id)
        if (!saved) return 'That car could not be opened.'
        store.getState().loadCar(saved.data)
        return `Opened “${saved.name}”`
      }),
    rename: (id, name) =>
      run(async () => {
        await carStore().rename(id, name)
        return `Renamed to “${cleanName(name)}”`
      }),
    remove: (id) =>
      run(async () => {
        await carStore().remove(id)
        return 'Deleted'
      }),
  }
}
