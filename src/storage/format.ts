/**
 * The versioned save format (TRK-9).
 *
 * Every saved scenario is wrapped in a small envelope that names the format
 * and its version. Loading an older version runs each upgrade step in turn,
 * filling new fields with neutral defaults, so a save made today still opens
 * after the format changes.
 *
 * @module storage/format
 */
import { DEFAULT_INPUTS_VERSION } from '@core/solver'
import { parseCarChoice } from '@core/vehicle'
import type { ScenarioData } from './contract'

/** Name written into every save, so other JSON is never mistaken for one. */
export const SAVE_FORMAT = 'rls-scenario'

/** Current format version. Raise it, and add an upgrade step, whenever the saved shape changes. */
export const SAVE_FORMAT_VERSION = 1

/** A save as written: the envelope plus the scenario fields. */
export interface SaveFile extends ScenarioData {
  /** Always {@link SAVE_FORMAT}. */
  readonly format: typeof SAVE_FORMAT
  /** Format version the save was written in. */
  readonly version: number
  /** Which default ribbons the saved ribbon changes were made on ({@link DEFAULT_INPUTS_VERSION}); written with them. */
  readonly inputDefaults?: number
}

/**
 * Upgrade steps by the version they upgrade from: step n turns a version n save
 * into version n + 1. Empty while version 1 is the only one.
 */
const UPGRADES: Readonly<Record<number, (old: Record<string, unknown>) => Record<string, unknown>>> = {}

/** Element kinds a saved track may hold. */
const KINDS = new Set(['straight', 'corner', 'chicane'])

/**
 * Wraps a scenario in the current format, ready to store as JSON.
 *
 * @param data - The scenario.
 * @returns The save file.
 */
export function encodeScenario(data: ScenarioData): SaveFile {
  // Only known fields are written, so nothing stray from the app state leaks in.
  const file: SaveFile = { format: SAVE_FORMAT, version: SAVE_FORMAT_VERSION, track: data.track }
  const edits = data.lineEdits && Object.keys(data.lineEdits).length > 0 ? { lineEdits: data.lineEdits } : {}
  const added = data.addedPoints && data.addedPoints.length > 0 ? { addedPoints: data.addedPoints } : {}
  const plan = data.inputEdits && Object.keys(data.inputEdits).length > 0 ? { inputEdits: data.inputEdits, inputDefaults: DEFAULT_INPUTS_VERSION } : {}
  const car = data.car && (data.car.type !== 'kart' || Object.keys(data.car.tune).length > 0 || data.car.driveline) ? { car: data.car } : {}
  const background = data.background ? { background: data.background } : {}
  return { ...file, ...edits, ...added, ...plan, ...car, ...background }
}

/**
 * Checks that a value looks like a saved track: at least two elements, each with an id, a known kind and a width.
 *
 * @param track - Whatever the save holds under `track`.
 * @returns True if it can be handed to the track builder.
 */
function isTrack(track: unknown): track is ScenarioData['track'] {
  // Step 1: it needs an element list of at least two (TRK-1).
  const elements = (track as { elements?: unknown } | null)?.elements
  if (!Array.isArray(elements) || elements.length < 2) return false
  // Step 2: every element needs the fields every kind shares.
  return elements.every((e: { id?: unknown; kind?: unknown; widthM?: unknown } | null) => typeof e?.id === 'string' && KINDS.has(String(e.kind)) && typeof e.widthM === 'number' && Number.isFinite(e.widthM))
}

/**
 * Checks that a saved added point has an id and a finite position.
 *
 * @param p - One entry of the saved list.
 * @returns True if the line can use it.
 */
function isAddedPoint(p: unknown): p is NonNullable<ScenarioData['addedPoints']>[number] {
  // A damaged entry, or one of an unknown kind, is dropped rather than failing the whole save.
  const e = p as { id?: unknown; trackS?: unknown; offsetM?: unknown; kind?: unknown } | null
  const kindOk = e?.kind === undefined || e.kind === 'entry' || e.kind === 'apex' || e.kind === 'exit'
  return typeof e?.id === 'string' && Number.isFinite(e.trackS) && Number.isFinite(e.offsetM) && kindOk
}

/**
 * Checks one saved ribbon change: finite numbers, a true `removed`, and a well-formed `added` ribbon.
 *
 * @param e - One entry of the saved changes.
 * @returns True if the ribbons can use it.
 */
function isRibbonEdit(e: unknown): boolean {
  // Step 1: an added ribbon needs a kind and four finite numbers.
  if (!e || typeof e !== 'object') return false
  const { removed, added, ...numbers } = e as { removed?: unknown; added?: { kind?: unknown } & Record<string, unknown> }
  const addedOk = added === undefined || ((added.kind === 'brake' || added.kind === 'throttle') && ['startS', 'endS', 'startPct', 'endPct'].every((k) => Number.isFinite(added[k])))
  // Step 2: everything else is a finite number.
  return (removed === undefined || removed === true) && addedOk && Object.values(numbers).every((v) => Number.isFinite(v))
}

/**
 * The well-formed ribbon changes of a save (see {@link isRibbonEdit}). Changes made on older
 * default ribbons are dropped: their ribbon ids now name other ribbons, often at other corners.
 *
 * @param raw - Whatever the save holds under `inputEdits`.
 * @param madeOn - Whatever the save holds under `inputDefaults`.
 * @returns The changes to use, or nothing when there are none.
 */
function inputEditsOf(raw: unknown, madeOn: unknown): Pick<ScenarioData, 'inputEdits'> {
  // Damaged entries are dropped rather than failing the whole save; so are changes to other defaults.
  if (!raw || typeof raw !== 'object' || madeOn !== DEFAULT_INPUTS_VERSION) return {}
  const ok = Object.entries(raw).filter(([, e]) => isRibbonEdit(e))
  return ok.length > 0 ? { inputEdits: Object.fromEntries(ok) } : {}
}

/**
 * The background image of a save, checked field by field (TRK-13).
 *
 * @param raw - Whatever the save holds under `background`.
 * @returns The background, or nothing when there is none or it is damaged.
 */
function backgroundOf(raw: unknown): Pick<ScenarioData, 'background'> {
  // Step 1: it needs an asset id and finite numbers, with a positive size.
  const b = raw as Record<string, unknown> | null
  if (!b || typeof b !== 'object' || typeof b.assetId !== 'string') return {}
  const numbers = ['centreX', 'centreY', 'rotationRad', 'widthM', 'aspect', 'opacity'].map((k) => b[k])
  if (!numbers.every((v) => typeof v === 'number' && Number.isFinite(v))) return {}
  const [centreX, centreY, rotationRad, widthM, aspect, opacity] = numbers as number[]
  if (widthM! <= 0 || aspect! <= 0) return {}
  // Step 2: opacity is held to 0 to 1; missing flags read as unlocked and shown.
  const background = { assetId: b.assetId, centreX: centreX!, centreY: centreY!, rotationRad: rotationRad!, widthM: widthM!, aspect: aspect!, opacity: Math.min(1, Math.max(0, opacity!)), locked: b.locked === true, hidden: b.hidden === true }
  return { background }
}

/**
 * Runs the upgrade steps from a save's version up to the current one.
 *
 * @param raw - The parsed save, at its own version.
 * @param version - Its version, 1 or more and not above the current one.
 * @returns The save at the current version, or null if a step is missing.
 */
function upgrade(raw: Record<string, unknown>, version: number): Record<string, unknown> | null {
  // Apply each step in order; a gap means a save this app cannot read.
  let current = raw
  for (let v = version; v < SAVE_FORMAT_VERSION; v++) {
    const step = UPGRADES[v]
    if (!step) return null
    current = step(current)
  }
  return current
}

/**
 * Reads a save file of any released version into the current scenario shape (TRK-9).
 *
 * @param raw - Parsed JSON from storage.
 * @returns The scenario, or null if it is not a save, is from a newer app, or is damaged.
 */
export function decodeScenario(raw: unknown): ScenarioData | null {
  // Step 1: it must carry our format name and a version this app knows.
  const file = raw as { format?: unknown; version?: unknown } | null
  if (file?.format !== SAVE_FORMAT || !Number.isInteger(file.version)) return null
  const version = file.version as number
  if (version < 1 || version > SAVE_FORMAT_VERSION) return null
  // Step 2: bring it up to date, then check the fields the app relies on.
  const current = upgrade(raw as Record<string, unknown>, version)
  if (!current || !isTrack(current.track)) return null
  // Step 3: hand back only the scenario fields; optional ones only when present and well formed.
  const edits = current.lineEdits
  const lineEdits = edits && typeof edits === 'object' ? { lineEdits: edits as ScenarioData['lineEdits'] } : {}
  const addedPoints = Array.isArray(current.addedPoints) ? { addedPoints: current.addedPoints.filter(isAddedPoint) } : {}
  const car = parseCarChoice(current.car)
  return { track: current.track, ...lineEdits, ...addedPoints, ...inputEditsOf(current.inputEdits, current.inputDefaults), ...(car ? { car } : {}), ...backgroundOf(current.background) }
}
