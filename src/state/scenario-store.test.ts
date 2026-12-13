// Scenario store: add, remove (minimum of two), change type and edit elements (TRK-1), units (PREF-1).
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

  it('adds at the end whatever is selected, copies the last width and selects the new element', () => {
    state().updateElement('e3', { widthM: 12 })
    state().select('e1')
    state().addElement('chicane')
    expect(kinds()).toEqual(['straight', 'corner', 'straight', 'chicane'])
    expect(state().track.elements[3]!.widthM).toBe(12)
    expect(state().selectedId).toBe('e4')
  })

  it('starts a new element at the exit width of a narrowing or widening corner (TRK-8)', () => {
    state().removeElement('e3')
    state().updateElement('e2', { widthM: 10, widthChange: -1 })
    state().addElement('straight')
    expect(state().track.elements[2]!.widthM).toBeCloseTo(7, 9)
    state().addElement('corner')
    state().updateElement('e5', { widthChange: 0.5 })
    state().addElement('straight')
    expect(state().track.elements[4]!.widthM).toBeCloseTo(7 * 1.15, 9)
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

  it('changes an element\'s type in place and restores its last settings when changed back (TRK-1)', () => {
    // Dial in the corner, then make it a chicane.
    state().updateElement('e2', { turnDeg: 45, direction: 'left', tightness: 0.9 })
    const dialled = state().track.elements[1]!
    state().changeKind('e2', 'chicane')
    const chicane = state().track.elements[1]!
    expect(chicane).toMatchObject({ id: 'e2', kind: 'chicane', restriction: 0.5, widthM: dialled.widthM })
    // Tune the chicane, go back to a corner: the corner settings return.
    state().updateElement('e2', { restriction: 1 })
    state().changeKind('e2', 'corner')
    expect(state().track.elements[1]).toEqual(dialled)
    // And the chicane settings are remembered too.
    state().changeKind('e2', 'chicane')
    expect(state().track.elements[1]).toMatchObject({ kind: 'chicane', restriction: 1 })
    expect(state().track.elements.map((e) => e.id)).toEqual(['e1', 'e2', 'e3'])
  })

  it('adds an element before the first one, at its width, moving the start back (PREF-6)', () => {
    state().setAllWidths(10)
    state().prependElement('corner')
    const { track, selectedId } = state()
    expect(track.elements.map((e) => e.kind)).toEqual(['corner', 'straight', 'corner', 'straight'])
    expect(track.elements[0]!.widthM).toBe(10)
    expect(selectedId).toBe(track.elements[0]!.id)
    expect(track.start).toBeDefined()
    // Later edits keep the start.
    state().updateElement('e2', { turnDeg: 30 })
    expect(state().track.start).toEqual(track.start)
  })

  it('keeps the current width when restoring a remembered type', () => {
    state().changeKind('e2', 'straight')
    state().setAllWidths(12)
    state().changeKind('e2', 'corner')
    expect(state().track.elements[1]!.widthM).toBe(12)
  })

  it('ignores a type change to the same type or for a missing element, and forgets removed elements', () => {
    const before = state().track
    state().changeKind('e2', 'corner')
    state().changeKind('missing', 'chicane')
    expect(state().track).toBe(before)
    state().changeKind('e1', 'corner')
    expect(state().kindMemory.e1).toBeDefined()
    state().removeElement('e1')
    expect(state().kindMemory.e1).toBeUndefined()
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

describe('inserting at a seam (TRK-1)', () => {
  it('inserts between two elements at the earlier one\'s exit width and selects it', () => {
    state().updateElement('e2', { widthM: 10, widthChange: -1 })
    state().insertElement('chicane', 2)
    expect(kinds()).toEqual(['straight', 'corner', 'chicane', 'straight'])
    expect(state().track.elements[2]!.widthM).toBeCloseTo(7, 9)
    expect(state().selectedId).toBe('e4')
  })

  it('ignores the ends, which have their own + buttons', () => {
    state().insertElement('straight', 0)
    state().insertElement('straight', 3)
    expect(kinds()).toEqual(['straight', 'corner', 'straight'])
  })

  it('is undoable (NFR-5)', () => {
    state().insertElement('corner', 1)
    state().undo()
    expect(kinds()).toEqual(['straight', 'corner', 'straight'])
  })
})

describe('undo and redo (LINE-5, NFR-5)', () => {
  it('undoes and redoes adding, editing and removing elements', () => {
    state().addElement('chicane')
    state().removeElement('e1')
    expect(kinds()).toEqual(['corner', 'straight', 'chicane'])
    state().undo()
    expect(kinds()).toEqual(['straight', 'corner', 'straight', 'chicane'])
    state().undo()
    expect(kinds()).toEqual(['straight', 'corner', 'straight'])
    state().redo()
    expect(kinds()).toEqual(['straight', 'corner', 'straight', 'chicane'])
  })

  it('makes one slider drag a single step', () => {
    for (const turnDeg of [100, 110, 130, 150]) state().updateElement('e2', { turnDeg })
    expect(state().history.past).toHaveLength(1)
    state().undo()
    expect(state().track.elements[1]).toEqual(INITIAL_STATE.track.elements[1])
  })

  it('clears the selection when undo removes the selected element', () => {
    state().addElement('straight')
    expect(state().selectedId).toBe('e4')
    state().undo()
    expect(state().selectedId).toBeNull()
  })

  it('does not record selection or units as edits', () => {
    state().select('e1')
    state().setUnits('imperial')
    expect(state().history.past).toHaveLength(0)
  })
})

describe('line handles (LINE-3, LINE-5)', () => {
  it('stores a handle move, merges one drag into one undo step, and resets the line', () => {
    state().moveHandle('c0-apex-0', { alongM: 1, offsetM: 0 })
    state().moveHandle('c0-apex-0', { alongM: 2, offsetM: 0.5 })
    expect(state().lineEdits).toEqual({ 'c0-apex-0': { alongM: 2, offsetM: 0.5 } })
    expect(state().history.past).toHaveLength(1)
    state().resetLine()
    expect(state().lineEdits).toEqual({})
    state().undo()
    expect(state().lineEdits).toEqual({ 'c0-apex-0': { alongM: 2, offsetM: 0.5 } })
  })

  it('does not record a reset when the line is already the default', () => {
    state().resetLine()
    expect(state().history.past).toHaveLength(0)
  })

  it('adds, drags and removes points, each as one undo step, and reset clears them', () => {
    state().addPoint(10, 0.5)
    state().addPoint(20, -0.5)
    expect(state().addedPoints.map((p) => p.id)).toEqual(['u1', 'u2'])
    state().movePoint({ id: 'u1', trackS: 11, offsetM: 1 })
    state().movePoint({ id: 'u1', trackS: 12, offsetM: 1 })
    expect(state().history.past).toHaveLength(3)
    state().removePoint('u2')
    expect(state().addedPoints).toEqual([{ id: 'u1', trackS: 12, offsetM: 1 }])
    state().resetLine()
    expect(state().addedPoints).toEqual([])
    state().undo()
    expect(state().addedPoints).toHaveLength(1)
  })
})

describe('line point kinds and removal (LINE-3; Matt, Dec 13)', () => {
  it('adds a point of a kind and hands back its id', () => {
    expect(state().addPoint(10, 0.5, 'apex')).toBe('u1')
    expect(state().addedPoints).toEqual([{ id: 'u1', trackS: 10, offsetM: 0.5, kind: 'apex' }])
  })

  it('removes a default point as one undo step, and reset brings it back', () => {
    state().removeHandle('c0-apex-0')
    expect(state().lineEdits['c0-apex-0']?.removed).toBe(true)
    expect(state().history.past).toHaveLength(1)
    state().resetLine()
    expect(state().lineEdits).toEqual({})
    state().undo()
    expect(state().lineEdits['c0-apex-0']?.removed).toBe(true)
  })
})

describe('input ribbons (INP-1, INP-2, LINE-5)', () => {
  it('stores ribbon changes, merges one slider drag into one undo step, and resets the inputs', () => {
    state().editRibbon('b0', { startShiftM: 2 })
    state().editRibbon('b0', { startShiftM: 5 })
    state().editRibbon('b0', { endPct: 40 })
    expect(state().inputEdits).toEqual({ b0: { startShiftM: 5, endPct: 40 } })
    expect(state().history.past).toHaveLength(2)
    state().resetInputs()
    expect(state().inputEdits).toEqual({})
    state().undo()
    expect(state().inputEdits).toEqual({ b0: { startShiftM: 5, endPct: 40 } })
  })

  it('adds and removes ribbons, each one undo step, and reset drops added ones and brings removed ones back (Matt, Dec 13)', () => {
    const lift = { kind: 'throttle', startS: 30, endS: 40, startPct: 100, endPct: 70 } as const
    expect(state().addRibbon(lift)).toBe('x1')
    expect(state().addRibbon(lift)).toBe('x2')
    state().removeRibbon('x1')
    state().removeRibbon('b0')
    expect(state().inputEdits).toEqual({ x2: { added: lift }, b0: { removed: true } })
    expect(state().history.past).toHaveLength(4)
    state().undo()
    expect(state().inputEdits).not.toHaveProperty('b0')
    state().resetInputs()
    expect(state().inputEdits).toEqual({})
  })

  it('does not record a reset when no ribbon has changed', () => {
    state().resetInputs()
    expect(state().history.past).toHaveLength(0)
  })
})

describe('rotating the whole track (TRK-18)', () => {
  it('turns about the pivot, keeps it fixed over several turns, and undoes in one step per drag', () => {
    const pivot = { x: 30, y: -10 }
    state().rotateTrack(0.4, pivot)
    state().rotateTrack(0.9, pivot)
    expect(state().track.rotationRad).toBe(0.9)
    expect(state().history.past).toHaveLength(1)
    state().undo()
    expect(state().track.rotationRad).toBeUndefined()
    expect(state().track.start).toBeUndefined()
  })

  it('keeps the rotation when building backwards', () => {
    state().rotateTrack(0.5, { x: 0, y: 0 })
    state().prependElement('straight')
    expect(state().track.rotationRad).toBe(0.5)
  })
})
