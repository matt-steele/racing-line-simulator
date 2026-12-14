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
  /** True while the Vehicle editor is open (CAR-1, CAR-2). Not kept on reload. */
  readonly carOpen: boolean
  /** True while the Settings panel is open (PREF-1). Not kept on reload. */
  readonly settingsOpen: boolean
  /** The map tool with track editor mode off: line points or the driver's inputs (PREF-5). */
  readonly tool: MapTool
  /** How far the user dragged the marker and point cards from their usual place, pixels (LINE-3, INP-1). */
  readonly cardOffset: CardOffset
  /** The input circle whose card is open, or null (INP-1, INP-2). Not kept on reload. */
  readonly selectedRibbon: RibbonSelection | null
  /** Where the user tapped the line with the Inputs tool, while the Brake / Throttle chooser is open, or null. Not kept on reload. */
  readonly inputSpot: InputSpot | null
  /** Where the replay is, seconds since the start of the run (SCORE-1; Matt, Dec 13). Not kept on reload. */
  readonly playheadT: number
  /** True while the replay plays. Not kept on reload. */
  readonly playing: boolean
  /** The line point whose card is open, by id, or null (LINE-3). Not kept on reload. */
  readonly selectedPoint: string | null
  /** Where the user tapped the track with the Line tool, while the Entry / Apex / Exit chooser is open, or null (Matt, Dec 13). Not kept on reload. */
  readonly lineSpot: LineSpot | null
}

/** A tap on the track with the Line tool: where on the track, and where on the map. */
export interface LineSpot {
  /** Centreline distance, metres. */
  readonly trackS: number
  /** Offset from the centreline, metres; positive is left. */
  readonly offsetM: number
  /** Where on the map, pixels from its left. */
  readonly x: number
  /** Where on the map, pixels from its top. */
  readonly y: number
}

/** A tap on the line with the Inputs tool. */
export interface InputSpot {
  /** Distance along the line, metres. */
  readonly s: number
  /** Where on the map, pixels from its left. */
  readonly x: number
  /** Where on the map, pixels from its top. */
  readonly y: number
}

/** An input circle: its ribbon's id and which end. */
export interface RibbonSelection {
  /** The ribbon's id. */
  readonly id: string
  /** Which end. */
  readonly end: 'start' | 'end'
}

/** A card's shift from its usual place, pixels: right and down are positive. */
export interface CardOffset {
  /** Rightwards. */
  readonly x: number
  /** Downwards. */
  readonly y: number
}

/** The map tools with track editor mode off; only the chosen tool's markers show. */
export type MapTool = 'line' | 'inputs'

/** The layout actions. */
export interface UiActions {
  /** Turns track editor mode on or off. */
  setEditorOn(on: boolean): void
  /** Opens or collapses the outcomes strip. */
  setOutcomesOpen(open: boolean): void
  /** Opens or closes the Vehicle editor; opening it closes Settings, as both use the same sheet. */
  setCarOpen(open: boolean): void
  /** Opens or closes the Settings panel; opening it closes the Vehicle editor. */
  setSettingsOpen(open: boolean): void
  /** Switches the map tool. */
  setTool(tool: MapTool): void
  /** Moves the marker and point cards. */
  setCardOffset(offset: CardOffset): void
  /** Opens an input circle's card, or closes it with null. */
  setSelectedRibbon(selection: RibbonSelection | null): void
  /** Opens the Brake / Throttle chooser at a tap, or closes it with null. */
  setInputSpot(spot: InputSpot | null): void
  /** Moves the replay to a time, seconds since the start. */
  setPlayheadT(t: number): void
  /** Plays or pauses the replay. */
  setPlaying(playing: boolean): void
  /** Opens a line point's card, or closes it with null; closes the Entry / Apex / Exit chooser. */
  setSelectedPoint(id: string | null): void
  /** Opens the Entry / Apex / Exit chooser at a tap, or closes it with null; opening it closes any point's card. */
  setLineSpot(spot: LineSpot | null): void
}

/** Starting layout: editor mode on, so a new user can build a track straight away, and the outcomes strip open. */
export const INITIAL_UI: UiState = { editorOn: true, outcomesOpen: true, carOpen: false, settingsOpen: false, tool: 'line', cardOffset: { x: 0, y: 0 }, selectedRibbon: null, inputSpot: null, playheadT: 0, playing: false, selectedPoint: null, lineSpot: null }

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

/**
 * Merges a saved layout into the current one, keeping only a tool that still exists
 * ("pedals" was renamed "inputs" on Matt's request, Dec 13).
 *
 * @param saved - The saved layout, already migrated.
 * @param current - The current state.
 * @returns The merged state.
 */
function merge(saved: unknown, current: UiState & UiActions): UiState & UiActions {
  // Unknown tools fall back to the line.
  const s = (saved ?? {}) as Omit<Partial<UiState>, 'tool'> & { tool?: string }
  const tool: MapTool = s.tool === 'inputs' || s.tool === 'pedals' ? 'inputs' : 'line'
  // A card shift that is not two numbers puts the card back in its usual place.
  const o = s.cardOffset
  const cardOffset = o && Number.isFinite(o.x) && Number.isFinite(o.y) ? o : INITIAL_UI.cardOffset
  return { ...current, ...s, tool, cardOffset }
}

/** The layout store hook. */
export const useUiStore = create<UiState & UiActions>()(
  persist(
    (set) => ({
      ...INITIAL_UI,
      setEditorOn: (editorOn) => set({ editorOn }),
      setOutcomesOpen: (outcomesOpen) => set({ outcomesOpen }),
      setCarOpen: (carOpen) => set(carOpen ? { carOpen, settingsOpen: false } : { carOpen }),
      setSettingsOpen: (settingsOpen) => set(settingsOpen ? { settingsOpen, carOpen: false } : { settingsOpen }),
      setTool: (tool) => set({ tool, selectedRibbon: null, inputSpot: null, selectedPoint: null, lineSpot: null }),
      setCardOffset: (cardOffset) => set({ cardOffset }),
      setSelectedRibbon: (selectedRibbon) => set({ selectedRibbon }),
      setInputSpot: (inputSpot) => set({ inputSpot }),
      setPlayheadT: (playheadT) => set({ playheadT }),
      setPlaying: (playing) => set({ playing }),
      setSelectedPoint: (selectedPoint) => set({ selectedPoint, lineSpot: null }),
      setLineSpot: (lineSpot) => set(lineSpot ? { lineSpot, selectedPoint: null } : { lineSpot }),
    }),
    {
      name: STORAGE_KEY,
      version: STORAGE_VERSION,
      migrate,
      merge,
      storage: createJSONStorage(() => localStorage),
      // Only the data is saved, never the actions.
      partialize: (s) => ({ editorOn: s.editorOn, outcomesOpen: s.outcomesOpen, tool: s.tool, cardOffset: s.cardOffset }),
    },
  ),
)
