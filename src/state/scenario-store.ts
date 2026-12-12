/**
 * The single scenario store: the track being built, the selected element and preferences.
 *
 * Everything in it is plain, serializable data, so undo, share links and saved
 * attempts can be added later without changing its shape.
 *
 * @module state/scenario-store
 */
import { create } from 'zustand'
import { exitWidthM, type TrackElementKind, type TrackElementSpec, type TrackSpec } from '@core/geometry'
import { createElement } from './element-factory'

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
}

/** The store's actions. */
export interface ScenarioActions {
  /** Appends a new element after the selected one (or at the end) and selects it. */
  addElement(kind: TrackElementKind): void
  /** Removes an element, unless the track would drop below the minimum. */
  removeElement(id: string): void
  /** Moves an element one place earlier (-1) or later (+1). */
  moveElement(id: string, step: -1 | 1): void
  /** Sets every element to the same width (TRK-2). */
  setAllWidths(widthM: number): void
  /** Changes some fields of an element. The kind cannot change. */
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
}

/**
 * Returns a copy of a list with one item moved.
 *
 * @param list - The list.
 * @param from - Index of the item to move.
 * @param to - Index it should end up at.
 * @returns The new list.
 */
function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  // Take the item out, then put it back at its new place.
  const copy = [...list]
  const [item] = copy.splice(from, 1)
  copy.splice(to, 0, item as T)
  return copy
}

/** The scenario store hook. */
export const useScenarioStore = create<ScenarioState & ScenarioActions>()((set) => ({
  ...INITIAL_STATE,
  addElement: (kind) =>
    set((state) => {
      // Insert after the selection, starting at the width the element before it ends at (TRK-8).
      const elements = state.track.elements
      const at = state.selectedId ? elements.findIndex((e) => e.id === state.selectedId) + 1 : elements.length
      const before = elements[at - 1]
      const widthM = before ? exitWidthM(before) : 8
      const id = `e${state.nextId}`
      const next = [...elements.slice(0, at), createElement(kind, id, widthM), ...elements.slice(at)]
      return { track: { elements: next }, selectedId: id, nextId: state.nextId + 1 }
    }),
  removeElement: (id) =>
    set((state) => {
      // Enforce the minimum, then clear the selection if it was the removed element.
      if (state.track.elements.length <= MIN_ELEMENTS) return state
      const elements = state.track.elements.filter((e) => e.id !== id)
      return { track: { elements }, selectedId: state.selectedId === id ? null : state.selectedId }
    }),
  moveElement: (id, step) =>
    set((state) => {
      // Ignore moves past either end.
      const elements = state.track.elements
      const from = elements.findIndex((e) => e.id === id)
      const to = from + step
      if (from < 0 || to < 0 || to >= elements.length) return state
      return { track: { elements: moveItem(elements, from, to) } }
    }),
  updateElement: (id, patch) =>
    set((state) => ({
      // Merge the patch, but never let it change the id or kind.
      track: {
        elements: state.track.elements.map((e) => (e.id === id ? ({ ...e, ...patch, id: e.id, kind: e.kind } as TrackElementSpec) : e)),
      },
    })),
  setAllWidths: (widthM) => set((state) => ({ track: { elements: state.track.elements.map((e) => ({ ...e, widthM })) } })),
  select: (id) => set({ selectedId: id }),
  setUnits: (units) => set({ units }),
}))
