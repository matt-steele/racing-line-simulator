/**
 * The app's own file format (TRK-6, TRK-19): a `.rlsim` file holding a whole
 * scenario, a track on its own, or a car, ready to export from a session,
 * import on another device, or ship with the app as a built-in preset.
 *
 * The file is plain JSON. It wraps the same versioned save files the device
 * storage uses (TRK-9), so every upgrade step for saves also upgrades files,
 * and adds a name, a description and any images the scenario refers to.
 * Share links (TRK-7) and cloud saves (v2) carry the same object, without
 * its `assets`, which they keep by reference instead.
 *
 * @module storage/app-file
 */
import type { TrackSpec } from '@core/geometry'
import type { CarChoice } from '@core/vehicle'
import { decodeCar, encodeCar, type CarFile } from './car-format'
import type { SavedBackground, ScenarioData } from './contract'
import { decodeScenario, encodeScenario, type SaveFile } from './format'
import { cleanName } from './named-store'

/** Name written into every app file, so other JSON is never mistaken for one. */
export const APP_FILE_FORMAT = 'rls-file'

/** Current app file version. Raise it, and add an upgrade step, whenever the envelope changes. */
export const APP_FILE_VERSION = 1

/** File name extension for app files. */
export const APP_FILE_EXTENSION = '.rlsim'

/** Media type written on exported files. JSON underneath, so any text editor can open one. */
export const APP_FILE_MIME = 'application/json'

/** What an app file holds: a scenario (track, line, inputs and car), a track only, or a car only. */
export type AppFileKind = 'scenario' | 'track' | 'car'

/** An image a scenario refers to by id, such as a background photo (TRK-13), embedded in the file. */
export interface AppFileAsset {
  /** The image as a data URL; its media type is in the prefix, for example `data:image/jpeg;base64,`. */
  readonly dataUrl: string
}

/** An app file as written. */
export interface AppFile {
  /** Always {@link APP_FILE_FORMAT}. */
  readonly format: typeof APP_FILE_FORMAT
  /** Envelope version the file was written in. */
  readonly version: number
  /** What the file holds. */
  readonly kind: AppFileKind
  /** Name shown in the presets list and offered when saving it. */
  readonly name: string
  /** Optional words on what the scenario teaches, shown under the preset's name. */
  readonly description?: string
  /** When it was exported, as an ISO 8601 time. */
  readonly createdAt: string
  /** The scenario or track, as a versioned save file. Present for `scenario` and `track`. */
  readonly scenario?: SaveFile
  /** The car, as a versioned car file. Present for `car`. */
  readonly car?: CarFile
  /** Images the scenario refers to, by asset id. Left out of share links and cloud saves. */
  readonly assets?: Readonly<Record<string, AppFileAsset>>
}

/** Fields every read file has, whatever it holds. */
interface ContentsBase {
  /** Its name, cleaned. */
  readonly name: string
  /** Its description, or empty. */
  readonly description: string
  /** Embedded images by asset id; empty when there are none. */
  readonly assets: Readonly<Record<string, AppFileAsset>>
}

/** What an app file holds once read and upgraded to the current shapes. */
export type AppFileContents =
  | (ContentsBase & { readonly kind: 'scenario'; readonly scenario: ScenarioData })
  | (ContentsBase & { readonly kind: 'track'; readonly track: TrackSpec; readonly background?: SavedBackground })
  | (ContentsBase & { readonly kind: 'car'; readonly car: CarChoice })

/** What to write into a file: the contents, without the bookkeeping the encoder adds. */
export type AppFileInput =
  | { readonly kind: 'scenario'; readonly name: string; readonly description?: string; readonly scenario: ScenarioData; readonly assets?: Readonly<Record<string, AppFileAsset>> }
  | { readonly kind: 'track'; readonly name: string; readonly description?: string; readonly track: TrackSpec; readonly background?: SavedBackground; readonly assets?: Readonly<Record<string, AppFileAsset>> }
  | { readonly kind: 'car'; readonly name: string; readonly description?: string; readonly car: CarChoice }

/**
 * Upgrade steps by the envelope version they upgrade from: step n turns a version n
 * file into version n + 1. Empty while version 1 is the only one. The scenario and
 * car inside upgrade through their own formats.
 */
const UPGRADES: Readonly<Record<number, (old: Record<string, unknown>) => Record<string, unknown>>> = {}

/**
 * Writes contents as an app file, ready for `JSON.stringify`.
 *
 * @param input - What to write.
 * @param createdAt - The export time; tests pass a fixed one.
 * @returns The file.
 */
export function encodeAppFile(input: AppFileInput, createdAt: Date = new Date()): AppFile {
  // Step 1: the envelope.
  const head = { format: APP_FILE_FORMAT, version: APP_FILE_VERSION, kind: input.kind, name: cleanName(input.name), ...(input.description ? { description: input.description } : {}), createdAt: createdAt.toISOString() } as const
  // Step 2: the body through the existing save formats; a track file is a scenario with only its track and the photo it was traced over.
  if (input.kind === 'car') return { ...head, car: encodeCar(input.car) }
  const scenario = input.kind === 'scenario' ? encodeScenario(input.scenario) : encodeScenario({ track: input.track, ...(input.background ? { background: input.background } : {}) })
  const assets = input.assets && Object.keys(input.assets).length > 0 ? { assets: input.assets } : {}
  return { ...head, scenario, ...assets }
}

/**
 * The same file without its embedded images, as a share link or cloud save carries it.
 *
 * @param file - The full file.
 * @returns The file with no `assets`; its scenario still names the images by id.
 */
export function withoutAssets(file: AppFile): AppFile {
  // Everything else is kept as it is.
  const { assets: _assets, ...rest } = file
  return rest
}

/**
 * Keeps only well-formed images: a data URL of an image type.
 *
 * @param raw - Whatever the file holds under `assets`.
 * @returns The images to use, by id.
 */
function assetsOf(raw: unknown): Readonly<Record<string, AppFileAsset>> {
  // A damaged image is dropped; the scenario still opens without it.
  if (!raw || typeof raw !== 'object') return {}
  const ok = Object.entries(raw as Record<string, { dataUrl?: unknown } | null>).filter(([, a]) => typeof a?.dataUrl === 'string' && a.dataUrl.startsWith('data:image/'))
  return Object.fromEntries(ok.map(([id, a]) => [id, { dataUrl: a!.dataUrl as string }]))
}

/**
 * Runs the envelope's upgrade steps up to the current version.
 *
 * @param raw - The parsed file at its own version.
 * @param version - Its version, 1 or more and not above the current one.
 * @returns The file at the current version, or null if a step is missing.
 */
function upgrade(raw: Record<string, unknown>, version: number): Record<string, unknown> | null {
  // Apply each step in order; a gap means a file this app cannot read.
  let current = raw
  for (let v = version; v < APP_FILE_VERSION; v++) {
    const step = UPGRADES[v]
    if (!step) return null
    current = step(current)
  }
  return current
}

/**
 * Reads the body of an upgraded envelope.
 *
 * @param file - The envelope at the current version.
 * @param base - Its name, description and images.
 * @returns The contents, or null if the body is missing or damaged.
 */
function bodyOf(file: Record<string, unknown>, base: ContentsBase): AppFileContents | null {
  // Step 1: a car file holds a car file.
  if (file.kind === 'car') {
    const car = decodeCar(file.car)
    return car ? { ...base, kind: 'car', car } : null
  }
  // Step 2: a scenario or track file holds a scenario save; a track file keeps only its track and background.
  const scenario = decodeScenario(file.scenario)
  if (!scenario) return null
  if (file.kind === 'scenario') return { ...base, kind: 'scenario', scenario }
  return { ...base, kind: 'track', track: scenario.track, ...(scenario.background ? { background: scenario.background } : {}) }
}

/**
 * Reads a bare save file, as the device storage writes it, so those open too.
 *
 * @param raw - Parsed JSON.
 * @returns The contents, or null if it is not a scenario or car save.
 */
function bareSaveOf(raw: unknown): AppFileContents | null {
  // Each decoder checks its own format name, so at most one matches.
  const base: ContentsBase = { name: '', description: '', assets: {} }
  const scenario = decodeScenario(raw)
  if (scenario) return { ...base, kind: 'scenario', scenario }
  const car = decodeCar(raw)
  return car ? { ...base, kind: 'car', car } : null
}

/**
 * Reads an app file of any released version (TRK-9). A bare scenario or car save opens too.
 *
 * @param raw - Parsed JSON.
 * @returns The contents, or null if it is not an app file, is from a newer app, or is damaged.
 */
export function decodeAppFile(raw: unknown): AppFileContents | null {
  // Step 1: it must carry our format name and a version this app knows.
  const file = raw as { format?: unknown; version?: unknown } | null
  if (file?.format !== APP_FILE_FORMAT) return bareSaveOf(raw)
  if (!Number.isInteger(file.version) || (file.version as number) < 1 || (file.version as number) > APP_FILE_VERSION) return null
  // Step 2: bring the envelope up to date and check its kind.
  const current = upgrade(raw as Record<string, unknown>, file.version as number)
  if (!current || !['scenario', 'track', 'car'].includes(String(current.kind))) return null
  // Step 3: name, description and images, then the body.
  const name = typeof current.name === 'string' ? cleanName(current.name) : ''
  const description = typeof current.description === 'string' ? current.description.trim() : ''
  return bodyOf(current, { name, description, assets: assetsOf(current.assets) })
}

/**
 * Reads an app file from its text.
 *
 * @param text - The file's contents.
 * @returns The contents, or null if the text is not JSON or not a readable file.
 */
export function parseAppFile(text: string): AppFileContents | null {
  // Text that is not JSON reads as not a file.
  try {
    return decodeAppFile(JSON.parse(text))
  } catch {
    return null
  }
}

/**
 * A file name for an export: the name, with characters file systems refuse taken out, and the extension.
 *
 * @param name - The scenario, track or car name.
 * @param kind - What the file holds, used when the name is empty.
 * @returns The file name, such as `Kart hairpin.rlsim`.
 */
export function appFileName(name: string, kind: AppFileKind): string {
  // Keep letters, digits, spaces and simple punctuation; fall back to the kind.
  const printable = [...name].filter((c) => c >= ' ').join('')
  const safe = printable.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim()
  return `${safe || kind}${APP_FILE_EXTENSION}`
}
