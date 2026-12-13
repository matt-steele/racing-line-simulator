/**
 * Layout state: whether track editor mode is on (PREF-5). Kept on the device
 * so it survives a reload.
 *
 * This is separate from the scenario store because it is about the screen,
 * not the track: it never goes into a saved scenario or share link.
 *
 * @module state/ui-store
 */
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

/** The layout state. */
export interface UiState {
  /** True while track editor mode is on; false shows the track full screen. */
  readonly editorOn: boolean
  /** True while the outcomes strip shows every number; false shows the total time only (SCORE-1). */
  readonly outcomesOpen: boolean
  /** True while the saves panel is open (PREF-2). Not kept on reload. */
  readonly savesOpen: boolean
  /** The map tool with track editor mode off: line points or pedal markers (PREF-5, T-100). */
  readonly tool: MapTool
}

/** The map tools with track editor mode off; only the chosen tool's markers show. */
export type MapTool = 'line' | 'pedals'

/** The layout actions. */
export interface UiActions {
  /** Turns track editor mode on or off. */
  setEditorOn(on: boolean): void
  /** Opens or collapses the outcomes strip. */
  setOutcomesOpen(open: boolean): void
  /** Opens or closes the saves panel. */
  setSavesOpen(open: boolean): void
  /** Switches the map tool. */
  setTool(tool: MapTool): void
}

/** Starting layout: editor mode on, so a new user can build a track straight away, and the outcomes strip open. */
export const INITIAL_UI: UiState = { editorOn: true, outcomesOpen: true, savesOpen: false, tool: 'line' }

/** Key used in local storage. */
const STORAGE_KEY = 'rls-ui'

/** Version of the saved layout. Version 0 held the old menu, tab and pane state. */
const STORAGE_VERSION = 1

/**
 * Upgrades a layout saved by an older version of the app.
 *
 * @param saved - Whatever was in local storage.
 * @returns A current layout; an open pane in the old layout means editor mode on.
 */
function migrate(saved: unknown): UiState {
  // The old layout's closest match to editor mode is whether its pane was open.
  const old = saved as { paneOpen?: unknown } | null
  return { ...INITIAL_UI, editorOn: typeof old?.paneOpen === 'boolean' ? old.paneOpen : INITIAL_UI.editorOn }
}

/** The layout store hook. */
export const useUiStore = create<UiState & UiActions>()(
  persist(
    (set) => ({
      ...INITIAL_UI,
      setEditorOn: (editorOn) => set({ editorOn }),
      setOutcomesOpen: (outcomesOpen) => set({ outcomesOpen }),
      setSavesOpen: (savesOpen) => set({ savesOpen }),
      setTool: (tool) => set({ tool }),
    }),
    {
      name: STORAGE_KEY,
      version: STORAGE_VERSION,
      migrate,
      storage: createJSONStorage(() => localStorage),
      // Only the data is saved, never the actions.
      partialize: (s) => ({ editorOn: s.editorOn, outcomesOpen: s.outcomesOpen, tool: s.tool }),
    },
  ),
)
