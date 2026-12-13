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
}

/** The layout actions. */
export interface UiActions {
  /** Turns track editor mode on or off. */
  setEditorOn(on: boolean): void
  /** Opens or collapses the outcomes strip. */
  setOutcomesOpen(open: boolean): void
}

/** Starting layout: editor mode on, so a new user can build a track straight away, and the outcomes strip open. */
export const INITIAL_UI: UiState = { editorOn: true, outcomesOpen: true }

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
    }),
    {
      name: STORAGE_KEY,
      version: STORAGE_VERSION,
      migrate,
      storage: createJSONStorage(() => localStorage),
      // Only the data is saved, never the actions.
      partialize: (s): UiState => ({ editorOn: s.editorOn, outcomesOpen: s.outcomesOpen }),
    },
  ),
)
