// App files (TRK-19) and built-in presets (TRK-6): export, import and one-tap presets from the app.
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { INITIAL_STATE, INITIAL_UI, startPersistence, useScenarioStore, useUiStore } from '@state'
import { BUILT_IN_PRESETS, createKeyValueStorage, encodeAppFile, memoryBackend } from '@storage'
import App from './App'

beforeAll(() => {
  // jsdom has no ResizeObserver; the track view only needs it to exist.
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
})

beforeEach(async () => {
  useScenarioStore.setState(INITIAL_STATE)
  useUiStore.setState(INITIAL_UI)
  const stop = await startPersistence(createKeyValueStorage(memoryBackend(), { id: 'storage/memory' }))
  stop()
})

afterEach(() => vi.restoreAllMocks())

/** Picks a file in the first Import file picker, as the user would. */
function pick(text: string, name = 'x.rlsim') {
  const input = screen.getAllByLabelText('Import file')[0] as HTMLInputElement
  fireEvent.change(input, { target: { files: [new File([text], name)] } })
}

describe('app files (TRK-19)', () => {
  it('exports the scenario as a named .rlsim download', async () => {
    // jsdom has no blob URLs; capture the blob and the link's file name instead.
    let blob: Blob | undefined
    URL.createObjectURL = vi.fn<(b: Blob) => string>((b) => ((blob = b), 'blob:x'))
    URL.revokeObjectURL = vi.fn<(url: string) => void>()
    const clicked = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      expect(this.download).toBe('Scenario.rlsim')
    })
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Export scenario' }))
    expect(clicked).toHaveBeenCalledOnce()
    const file = JSON.parse(await blob!.text())
    expect(file).toMatchObject({ format: 'rls-file', kind: 'scenario', scenario: { track: { elements: [{ id: 'e1' }, { id: 'e2' }, { id: 'e3' }] } } })
    expect(screen.getByText('Exported scenario “Scenario”')).toBeInTheDocument()
  })

  it('imports a track file, keeping the car, as one undo step', async () => {
    act(() => useScenarioStore.getState().setCarType('coupe'))
    const track = { elements: [{ id: 'e1', kind: 'straight', widthM: 12 }, { id: 'e2', kind: 'straight', widthM: 12 }] } as const
    render(<App />)
    pick(JSON.stringify(encodeAppFile({ kind: 'track', name: 'Two straights', track })))
    expect(await screen.findByText('Opened “Two straights”')).toBeInTheDocument()
    expect(useScenarioStore.getState().track).toEqual(track)
    expect(useScenarioStore.getState().car.type).toBe('coupe')
    act(() => useScenarioStore.getState().undo())
    expect(useScenarioStore.getState().track.elements).toHaveLength(3)
  })

  it('says so when a file cannot be opened', async () => {
    render(<App />)
    pick('{"nope":1}', 'notes.json')
    expect(await screen.findByText('notes.json is not a file this app can open.')).toBeInTheDocument()
  })
})

describe('built-in presets (TRK-6)', () => {
  it('lists the presets in the menu and opens one in one tap', async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }))
    fireEvent.click(screen.getByRole('menuitem', { name: /Presets/ }))
    const first = BUILT_IN_PRESETS[0]!
    fireEvent.click(screen.getByRole('menuitem', { name: new RegExp(first.contents.name) }))
    await waitFor(() => expect(useScenarioStore.getState().track).toEqual(first.contents.kind === 'scenario' && first.contents.scenario.track))
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })
})
