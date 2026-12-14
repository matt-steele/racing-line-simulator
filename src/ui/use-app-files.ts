/**
 * Exporting and importing app files (TRK-19), and opening built-in presets (TRK-6).
 *
 * Export writes the current scenario, track or car as a `.rlsim` file and hands
 * it to the browser as a download. Import reads one back, whatever it holds,
 * and puts it in place of the matching part of the session as one undo step.
 * A background photo travels inside the file (see `file-assets`).
 *
 * @module ui/use-app-files
 */
import { useCallback, useState } from 'react'
import { importBackground, withBackgroundAsset } from './file-assets'
import { getVehiclePreset } from '@core/vehicle'
import { scenarioOf, useScenarioStore } from '@state'
import { APP_FILE_MIME, appFileName, encodeAppFile, parseAppFile, type AppFileContents, type AppFileInput, type AppFileKind } from '@storage'

/** What the file buttons need. */
export interface AppFiles {
  /** A short note on the last export or import, or an error. */
  readonly status: string
  /** Downloads the current scenario, track or car as a file. */
  exportAs(kind: AppFileKind): Promise<void>
  /** Reads a file the user picked and opens what it holds. */
  importFile(file: File): Promise<void>
}

/**
 * What to write for an export of the current session.
 *
 * @param kind - Scenario, track or car.
 * @returns The file input.
 */
export function exportInput(kind: AppFileKind): AppFileInput {
  // The scenario and track are named after the open save; a car after its type.
  const state = useScenarioStore.getState()
  const name = state.openSave?.name ?? 'Scenario'
  if (kind === 'car') return { kind, name: getVehiclePreset(state.car.type).label, car: state.car }
  if (kind === 'track') return { kind, name, track: state.track, ...(state.background ? { background: state.background } : {}) }
  return { kind, name, scenario: scenarioOf(state) }
}

/**
 * Hands a file to the browser as a download.
 *
 * @param text - The file's contents.
 * @param fileName - The name to save it under.
 */
export function download(text: string, fileName: string): void {
  // A temporary link to a blob is the one way that works in every browser, including iOS Safari.
  const url = URL.createObjectURL(new Blob([text], { type: APP_FILE_MIME }))
  const link = Object.assign(document.createElement('a'), { href: url, download: fileName })
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/**
 * Opens file contents in the session as one undo step. An embedded background photo is stored on this device first.
 *
 * @param contents - What the file holds.
 * @returns The note to show.
 */
export async function openContents(contents: AppFileContents): Promise<string> {
  // Step 1: a car changes only the car.
  const label = contents.name ? `“${contents.name}”` : 'the file'
  if (contents.kind === 'car') {
    useScenarioStore.getState().loadCar(contents.car)
    return `Opened car ${label}`
  }
  // Step 2: store the photo, if the file brings one, under the id it gets here.
  const { background: given, ...rest } = contents.kind === 'track' ? { track: contents.track, background: contents.background } : contents.scenario
  const background = await importBackground(given, contents.assets)
  // Step 3: a track, or a scenario with no car, keeps the current car; the line and inputs start fresh for a track.
  const store = useScenarioStore.getState()
  store.loadScenario({ ...rest, car: rest.car ?? store.car, ...(background ? { background } : {}) }, null)
  return `Opened ${label}`
}

/**
 * Export, import and preset actions with a status note.
 *
 * @returns The status and the actions.
 */
export function useAppFiles(): AppFiles {
  // Step 1: the status line.
  const [status, setStatus] = useState('')
  // Step 2: export writes the file, with the background photo embedded, and says so.
  const exportAs = useCallback(async (kind: AppFileKind) => {
    const file = encodeAppFile(await withBackgroundAsset(exportInput(kind)))
    download(JSON.stringify(file, null, 2), appFileName(file.name, kind))
    setStatus(`Exported ${kind} “${file.name}”`)
  }, [])
  // Step 3: import reads the text; anything unreadable gets a plain note.
  const importFile = useCallback(async (file: File) => {
    const contents = parseAppFile(await file.text())
    setStatus(contents ? await openContents(contents) : `${file.name} is not a file this app can open.`)
  }, [])
  return { status, exportAs, importFile }
}
