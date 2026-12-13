// Info markers in the scenario store: add, scrub and remove, each undoable (SCORE-1; Matt, Dec 13).
import { beforeEach, describe, expect, it } from 'vitest'
import { INITIAL_STATE, useScenarioStore } from './scenario-store'

const state = () => useScenarioStore.getState()

beforeEach(() => useScenarioStore.setState(INITIAL_STATE))

describe('info markers (SCORE-1; Matt, Dec 13)', () => {
  it('adds, scrubs as one undo step, and removes', () => {
    expect(state().addInfo(12)).toBe('i1')
    state().moveInfo('i1', 14)
    state().moveInfo('i1', 16)
    expect(state().infoMarkers).toEqual([{ id: 'i1', s: 16 }])
    expect(state().history.past).toHaveLength(2)
    state().removeInfo('i1')
    expect(state().infoMarkers).toEqual([])
    state().undo()
    expect(state().infoMarkers).toHaveLength(1)
  })
})
