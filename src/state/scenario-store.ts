/**
 * The single scenario store: the track being built, the selected element and preferences.
 *
 * Everything in it is plain, serializable data, so undo, share links and saved
 * attempts can be added later without changing its shape.
 *
 * @module state/scenario-store
 */
import { create } from 'zustand'
import { exitWidthM, startBefore, TRACK_ORIGIN, type TrackElementKind, type TrackElementSpec, type TrackSpec } from '@core/geometry'
import { createElement, switchKind, type KindMemory } from './element-factory'

/** Display units (PREF-1). The simulation is always SI. */
export type UnitSystem = 'metric' | 'imperial'

/** Fewest elements a track may have (TRK-1). */
export const MIN_ELEMENTS = 2

/** The store's data. */
export interface ScenarioState {
  /** The track being built. */
  readonly track: TrackSpec
  /** Id of the element open in the editor, or null. */
  readonly selectedId: string | null
  /** Display units. */
  readonly units: UnitSystem
  /** Counter used to make unique element ids. */
  readonly nextId: number
  /** Per element id, the last settings of each type it has been, so a type change can be undone by changing back (TRK-1). */
  readonly kindMemory: Readonly<Record<string, KindMemory>>
}

/** The store's actions. */
export interface ScenarioActions {
  /** Appends a new element at the open end of the track and selects it. */
  addElement(kind: TrackElementKind): void
  /** Adds a new element in front of the first one, building backwards without moving the rest, and selects it (PREF-6). */
  prependElement(kind: TrackElementKind): void
  /** Removes an element, unless the track would drop below the minimum. */
  removeElement(id: string): void
  /** Changes an element's type in place, restoring that type's last settings if it had any (TRK-1). */
  changeKind(id: string, kind: TrackElementKind): void
  /** Sets every element to the same width (TRK-2). */
  setAllWidths(widthM: number): void
  /** Changes some fields of an element. The kind cannot change here; use changeKind. */
  updateElement(id: string, patch: Partial<TrackElementSpec>): void
  /** Opens an element in the editor, or closes the editor with null. */
  select(id: string | null): void
  /** Switches display units. */
  setUnits(units: UnitSystem): void
}

/** The starting track: a straight into a 90° right-hander and out onto another straight. */
export const INITIAL_STATE: ScenarioState = {
  track: {
    elements: [createElement('straight', 'e1', 8), createElement('corner', 'e2', 8), createElement('straight', 'e3', 8)],
  },
  selectedId: 'e2',
  units: 'metric',
  nextId: 4,
  kindMemory: {},
}

/** The scenario store hook. */
export const useScenarioStore = create<ScenarioState & ScenarioActions>()((set) => ({
  ...INITIAL_STATE,
  addElement: (kind) =>
    set((state) => {
      // Add at the open end of the track (the map's + button), starting at the width the last element ends at (TRK-8).
      const elements = state.track.elements
      const before = elements.at(-1)
      const widthM = before ? exitWidthM(before) : 8
      const id = `e${state.nextId}`
      const next = [...elements, createElement(kind, id, widthM)]
      return { track: { ...state.track, elements: next }, selectedId: id, nextId: state.nextId + 1 }
    }),
  prependElement: (kind) =>
    set((state) => {
      // Step 1: the new element takes the first element's width, so the join matches.
      const first = state.track.elements[0]
      const id = `e${state.nextId}`
      const element = createElement(kind, id, first?.widthM ?? 8)
      // Step 2: move the track's start back so the new element ends where the track used to begin.
      const start = startBefore(element, state.track.start ?? TRACK_ORIGIN)
      return { track: { elements: [element, ...state.track.elements], start }, selectedId: id, nextId: state.nextId + 1 }
    }),
  removeElement: (id) =>
    set((state) => {
      // Enforce the minimum, then clear the selection if it was the removed element.
      if (state.track.elements.length <= MIN_ELEMENTS) return state
      const elements = state.track.elements.filter((e) => e.id !== id)
      const { [id]: _forgotten, ...kindMemory } = state.kindMemory
      return { track: { ...state.track, elements }, selectedId: state.selectedId === id ? null : state.selectedId, kindMemory }
    }),
  changeKind: (id, kind) =>
    set((state) => {
      // Step 1: nothing to do for a missing element or the same type.
      const current = state.track.elements.find((e) => e.id === id)
      if (!current || current.kind === kind) return state
      // Step 2: swap it in place, remembering the old type's settings.
      const { element, memory } = switchKind(current, kind, state.kindMemory[id])
      const elements = state.track.elements.map((e) => (e.id === id ? element : e))
      return { track: { ...state.track, elements }, kindMemory: { ...state.kindMemory, [id]: memory } }
    }),
  updateElement: (id, patch) =>
    set((state) => ({
      // Merge the patch, but never let it change the id or kind.
      track: {
        ...state.track,
        elements: state.track.elements.map((e) => (e.id === id ? ({ ...e, ...patch, id: e.id, kind: e.kind } as TrackElementSpec) : e)),
      },
    })),
  setAllWidths: (widthM) => set((state) => ({ track: { ...state.track, elements: state.track.elements.map((e) => ({ ...e, widthM })) } })),
  select: (id) => set({ selectedId: id }),
  setUnits: (units) => set({ units }),
}))
