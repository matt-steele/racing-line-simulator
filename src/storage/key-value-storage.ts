/**
 * Named scenario saves on any key-value store with the Web Storage methods (PREF-2, PREF-8).
 *
 * One key holds the list of saves; each save sits under its own key as a
 * versioned save file (TRK-9). Listing never parses the saves themselves, so
 * it stays quick with many saves.
 *
 * @module storage/key-value-storage
 */
import { StorageError, type SavedScenario, type SaveSummary, type ScenarioData, type ScenarioStorage, type WorkingCopy } from './contract'
import { decodeScenario, encodeScenario } from './format'

/** The Web Storage methods this module needs; `localStorage` has them. */
export type KeyValueBackend = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

/** Options for {@link createKeyValueStorage}. */
export interface KeyValueStorageOptions {
  /** Id reported by the storage, such as `storage/local`. */
  readonly id: string
  /** Start of every key this storage writes, so it never clashes with other app data. */
  readonly prefix?: string
  /** Clock in milliseconds since 1970; tests pass a fake one. */
  readonly now?: () => number
}

/** Longest name kept, in characters. */
export const MAX_NAME_LENGTH = 60

/** Name used when the user leaves it blank. */
export const DEFAULT_NAME = 'Untitled'

/**
 * Tidies a save name: trimmed, never blank and not too long.
 *
 * @param name - The name as typed.
 * @returns The name to store.
 */
export function cleanName(name: string): string {
  // Collapse inner runs of spaces, trim, then cap the length.
  const tidy = name.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME_LENGTH)
  return tidy || DEFAULT_NAME
}

/**
 * Makes a new save id. Uses `crypto.randomUUID` where the browser offers it (it needs a secure page) and a random string otherwise.
 *
 * @returns A new id.
 */
function newId(): string {
  // Plain http pages, such as a phone on the dev server, have no randomUUID.
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

/**
 * Checks that a value read from the list key is a save summary.
 *
 * @param s - One entry of the parsed list.
 * @returns True if it has a string id and name and a numeric time.
 */
function isSummary(s: unknown): s is SaveSummary {
  // A damaged entry is dropped rather than breaking the whole list.
  const e = s as Partial<SaveSummary> | null
  return typeof e?.id === 'string' && typeof e.name === 'string' && typeof e.savedAt === 'number'
}

/**
 * Builds a scenario storage on a key-value backend.
 *
 * @param backend - Where to keep the data, such as `localStorage`.
 * @param options - Id, key prefix and clock.
 * @returns The storage.
 */
export function createKeyValueStorage(backend: KeyValueBackend, options: KeyValueStorageOptions): ScenarioStorage {
  // Step 1: key names and the clock.
  const prefix = options.prefix ?? 'rls-saves'
  const now = options.now ?? Date.now
  const indexKey = `${prefix}:index`
  const keyOf = (id: string) => `${prefix}:${id}`

  // Step 2: the list of saves, read defensively and written with a readable error.
  const readIndex = (): SaveSummary[] => {
    try {
      const parsed: unknown = JSON.parse(backend.getItem(indexKey) ?? '[]')
      return Array.isArray(parsed) ? parsed.filter(isSummary) : []
    } catch {
      return []
    }
  }
  const write = (key: string, value: unknown) => {
    try {
      backend.setItem(key, JSON.stringify(value))
    } catch {
      throw new StorageError('This device has no room for the save. Delete an old save and try again.')
    }
  }
  const writeIndex = (index: readonly SaveSummary[]) => write(indexKey, [...index].sort((a, b) => b.savedAt - a.savedAt))

  // Step 3: the operations. Each is async so a cloud storage can share the interface.
  return {
    id: options.id,
    list: async () => readIndex().sort((a, b) => b.savedAt - a.savedAt),
    load: async (id) => loadOne(backend, readIndex(), id, keyOf(id)),
    save: async (name: string, data: ScenarioData, id?: string) => {
      const summary: SaveSummary = { id: id ?? newId(), name: cleanName(name), savedAt: now() }
      write(keyOf(summary.id), encodeScenario(data))
      writeIndex([summary, ...readIndex().filter((s) => s.id !== summary.id)])
      return summary
    },
    rename: async (id, name) => {
      const index = readIndex()
      if (!index.some((s) => s.id === id)) return
      writeIndex(index.map((s) => (s.id === id ? { ...s, name: cleanName(name), savedAt: now() } : s)))
    },
    remove: async (id) => {
      backend.removeItem(keyOf(id))
      writeIndex(readIndex().filter((s) => s.id !== id))
    },
    saveWorking: async (copy: WorkingCopy) => write(`${prefix}-working`, { openId: copy.openId, file: encodeScenario(copy.data) }),
    loadWorking: async () => loadWorking(backend, `${prefix}-working`),
  }
}

/**
 * Reads the autosaved working copy (PREF-2).
 *
 * @param backend - The key-value store.
 * @param key - The key it sits under.
 * @returns The working copy, or null if there is none or it cannot be read.
 */
function loadWorking(backend: KeyValueBackend, key: string): WorkingCopy | null {
  // Damaged JSON or an unreadable file reads as no working copy, so the app starts fresh.
  try {
    const raw = JSON.parse(backend.getItem(key) ?? 'null') as { openId?: unknown; file?: unknown } | null
    const data = decodeScenario(raw?.file)
    return data ? { data, openId: typeof raw?.openId === 'string' ? raw.openId : null } : null
  } catch {
    return null
  }
}

/**
 * Loads one save: its summary from the list and its contents from its own key.
 *
 * @param backend - The key-value store.
 * @param index - The current list of saves.
 * @param id - Id of the save to load.
 * @param key - The key its contents sit under.
 * @returns The save, or null if it is missing or cannot be read.
 */
function loadOne(backend: KeyValueBackend, index: readonly SaveSummary[], id: string, key: string): SavedScenario | null {
  // Step 1: it must be listed.
  const summary = index.find((s) => s.id === id)
  if (!summary) return null
  // Step 2: parse and upgrade its file; damaged JSON reads as missing.
  try {
    const data = decodeScenario(JSON.parse(backend.getItem(key) ?? 'null'))
    return data ? { ...summary, data } : null
  } catch {
    return null
  }
}

/**
 * A key-value backend held in memory, for tests and for browsers that block storage.
 *
 * @returns An empty backend.
 */
export function memoryBackend(): KeyValueBackend {
  // A Map gives the three methods directly.
  const map = new Map<string, string>()
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, String(value)),
    removeItem: (key) => void map.delete(key),
  }
}
