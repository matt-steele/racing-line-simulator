// Scenario store: add, remove (minimum of two), reorder and edit elements (TRK-1), units (PREF-1).
import { beforeEach, describe, expect, it } from 'vitest'
import { INITIAL_STATE, MIN_ELEMENTS, useScenarioStore } from './scenario-store'

const state = () => useScenarioStore.getState()
const kinds = () => state().track.elements.map((e) => e.kind)

beforeEach(() => useScenarioStore.setState(INITIAL_STATE))

describe('scenario store', () => {
  it('starts with straight, corner, straight and the corner selected', () => {
    expect(kinds()).toEqual(['straight', 'corner', 'straight'])
    expect(state().selectedId).toBe('e2')
  })

  it('adds after the selection, copies its width and selects the new element', () => {
    state().updateElement('e2', { widthM: 12 })
    state().addElement('chicane')
    expect(kinds()).toEqual(['straight', 'corner', 'chicane', 'straight'])
    expect(state().track.elements[2]!.widthM).toBe(12)
    expect(state().selectedId).toBe('e4')
  })

  it('starts a new element at the exit width of a narrowing or widening corner (TRK-8)', () => {
    state().updateElement('e2', { widthM: 10, widthChange: -1 })
    state().addElement('straight')
    expect(state().track.elements[2]!.widthM).toBeCloseTo(7, 9)
    state().updateElement('e2', { widthChange: 0.5 })
    state().select('e2')
    state().addElement('corner')
    expect(state().track.elements[2]!.widthM).toBeCloseTo(11.5, 9)
  })

  it('sets every element to one width (TRK-2)', () => {
    state().setAllWidths(12)
    expect(state().track.elements.map((e) => e.widthM)).toEqual([12, 12, 12])
  })

  it('adds at the end when nothing is selected', () => {
    state().select(null)
    state().addElement('corner')
    expect(kinds()).toEqual(['straight', 'corner', 'straight', 'corner'])
  })

  it('never drops below two elements', () => {
    state().removeElement('e1')
    expect(state().track.elements).toHaveLength(MIN_ELEMENTS)
    state().removeElement('e2')
    expect(state().track.elements).toHaveLength(MIN_ELEMENTS)
  })

  it('clears the selection when the selected element is removed', () => {
    state().removeElement('e2')
    expect(state().selectedId).toBeNull()
  })

  it('moves elements and ignores moves past the ends', () => {
    state().moveElement('e2', -1)
    expect(state().track.elements.map((e) => e.id)).toEqual(['e2', 'e1', 'e3'])
    state().moveElement('e2', -1)
    expect(state().track.elements.map((e) => e.id)).toEqual(['e2', 'e1', 'e3'])
    state().moveElement('missing', 1)
    expect(state().track.elements.map((e) => e.id)).toEqual(['e2', 'e1', 'e3'])
  })

  it('updates fields but never the id or kind', () => {
    state().updateElement('e2', { turnDeg: 45, kind: 'straight', id: 'zz' } as never)
    const e = state().track.elements[1]!
    expect(e).toMatchObject({ id: 'e2', kind: 'corner', turnDeg: 45 })
  })

  it('switches units', () => {
    state().setUnits('imperial')
    expect(state().units).toBe('imperial')
  })
})
