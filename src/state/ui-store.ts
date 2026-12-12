/**
 * Layout state for the editor pane: which menu is open and whether the pane is
 * open at all (PREF-5). Kept on the device so it survives a reload.
 *
 * This is separate from the scenario store because it is about the screen,
 * not the track: it never goes into a saved scenario or share link.
 *
 * @module state/ui-store
 */
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

/** Master menus. Only track configuration exists today; Car and Prefs come later. */
export type MasterMenu = 'track-config'

/** Sub-menus of the track configuration menu. */
export type TrackConfigTab = 'track' | 'elements'

/** The layout state. */
export interface UiState {
  /** Which master menu is showing. */
  readonly master: MasterMenu
  /** Which sub-menu of track configuration is showing. */
  readonly tab: TrackConfigTab
  /** False when the pane is closed and the track view fills the screen. */
  readonly paneOpen: boolean
}

/** The layout actions. */
export interface UiActions {
  /** Shows a sub-menu, opening the pane if it was closed. */
  showTab(tab: TrackConfigTab): void
  /** Opens or closes the pane. */
  setPaneOpen(open: boolean): void
}

/** Starting layout: the Elements sub-menu, pane open. */
export const INITIAL_UI: UiState = { master: 'track-config', tab: 'elements', paneOpen: true }

/** Key used in local storage. */
const STORAGE_KEY = 'rls-ui'

/** The layout store hook. */
export const useUiStore = create<UiState & UiActions>()(
  persist(
    (set) => ({
      ...INITIAL_UI,
      showTab: (tab) => set({ tab, paneOpen: true }),
      setPaneOpen: (paneOpen) => set({ paneOpen }),
    }),
    {
      name: STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      // Only the data is saved, never the actions.
      partialize: (s): UiState => ({ master: s.master, tab: s.tab, paneOpen: s.paneOpen }),
    },
  ),
)
