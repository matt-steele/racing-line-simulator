/**
 * The saves panel's data and actions (PREF-2): the list of named saves, and
 * save, load, rename and delete through the active storage (PREF-8).
 *
 * @module ui/use-saves
 */
import { useCallback, useEffect, useState } from 'react'
import { activeStorage, scenarioOf, useScenarioStore } from '@state'
import { cleanName, StorageError, type SaveSummary } from '@storage'

/** Runs one action and shows the note it returns, or its error. */
type Runner = (action: () => Promise<string>) => Promise<void>

/** What the saves panel needs. */
export interface Saves {
  /** Every save, newest first; null while the first read is under way. */
  readonly list: readonly SaveSummary[] | null
  /** A short note on the last action, such as "Saved Kart hairpin", or an error. */
  readonly status: string
  /** Saves the current scenario: over the open save when the name matches it, otherwise as a new save. */
  save(name: string): Promise<void>
  /** Opens a save in place of the current scenario (undoable). */
  load(id: string): Promise<void>
  /** Renames a save. */
  rename(id: string, name: string): Promise<void>
  /** Deletes a save. */
  remove(id: string): Promise<void>
}

/**
 * Turns a failed action into words for the status line.
 *
 * @param error - What was thrown.
 * @returns The message to show.
 */
function messageOf(error: unknown): string {
  // Storage errors are already written for the user; anything else gets a general note.
  return error instanceof StorageError ? error.message : 'Something went wrong. Try again.'
}

/**
 * Reads and changes the named saves.
 *
 * @returns The list, a status note and the actions.
 */
export function useSaves(): Saves {
  // Step 1: the list and the status line, refreshed after every action.
  const [list, setList] = useState<readonly SaveSummary[] | null>(null)
  const [status, setStatus] = useState('')
  const refresh = useCallback(async () => setList(await activeStorage().list()), [])
  useEffect(() => {
    // The first read; ignored if the panel closes before it finishes.
    let live = true
    void activeStorage()
      .list()
      .then((saves) => live && setList(saves))
    return () => {
      live = false
    }
  }, [])

  // Step 2: run an action, then refresh; a failure shows in the status line instead.
  const run = useCallback(
    async (action: () => Promise<string>) => {
      try {
        setStatus(await action())
      } catch (error) {
        setStatus(messageOf(error))
      }
      await refresh()
    },
    [refresh],
  )

  // Step 3: the four actions.
  return { list, status, ...actionsFor(run) }
}

/**
 * The save, load, rename and delete actions.
 *
 * @param run - Runs an action, shows its note and refreshes the list.
 * @returns The four actions.
 */
function actionsFor(run: Runner): Pick<Saves, 'save' | 'load' | 'rename' | 'remove'> {
  // Each action keeps the store's open save in step with storage and returns its status note.
  const store = useScenarioStore
  return {
    save: (name) =>
      run(async () => {
        const state = store.getState()
        const sameName = state.openSave && cleanName(name) === state.openSave.name
        const saved = await activeStorage().save(name, scenarioOf(state), sameName ? state.openSave!.id : undefined)
        store.getState().setOpenSave({ id: saved.id, name: saved.name })
        return `Saved “${saved.name}”`
      }),
    load: (id) =>
      run(async () => {
        const saved = await activeStorage().load(id)
        if (!saved) return 'That save could not be opened.'
        store.getState().loadScenario(saved.data, { id: saved.id, name: saved.name })
        return `Opened “${saved.name}”`
      }),
    rename: (id, name) =>
      run(async () => {
        await activeStorage().rename(id, name)
        const open = store.getState().openSave
        if (open?.id === id) store.getState().setOpenSave({ id, name: cleanName(name) })
        return `Renamed to “${cleanName(name)}”`
      }),
    remove: (id) =>
      run(async () => {
        await activeStorage().remove(id)
        if (store.getState().openSave?.id === id) store.getState().setOpenSave(null)
        return 'Deleted'
      }),
  }
}
