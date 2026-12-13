// Car saves: save a car by name in the Vehicle editor and open it again; only the car changes (PREF-2).
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { INITIAL_STATE, INITIAL_UI, startPersistence, useScenarioStore, useUiStore } from '@state'
import { createKeyValueStorage, memoryBackend } from '@storage'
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
  useUiStore.setState({ ...INITIAL_UI, editorOn: false, carOpen: true })
  const stop = await startPersistence(createKeyValueStorage(memoryBackend(), { id: 'storage/memory' }))
  stop()
})

/**
 * The car saves section of the open Vehicle editor.
 *
 * @returns Queries scoped to it.
 */
const carSaves = () => within(screen.getByRole('region', { name: 'Car saves' }))

describe('car saves (PREF-2)', () => {
  it('saves a car, then opens it after the car changed, leaving the track alone', async () => {
    render(<App />)
    const saves = carSaves()
    expect(await saves.findByText(/No saves yet/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('radio', { name: 'Coupe' }))
    fireEvent.change(saves.getByRole('textbox', { name: 'Save name' }), { target: { value: 'Club coupe' } })
    fireEvent.click(saves.getByRole('button', { name: 'Save' }))
    expect(await saves.findByRole('button', { name: 'Open Club coupe' })).toBeInTheDocument()
    // A name already listed updates that car.
    expect(saves.getByRole('button', { name: 'Update' })).toBeInTheDocument()
    // Change the car and the track, then open the save: the car returns and the track stays.
    act(() => {
      useScenarioStore.getState().setCarType('openWheel')
      useScenarioStore.getState().setAllWidths(15)
    })
    fireEvent.click(saves.getByRole('button', { name: 'Open Club coupe' }))
    await waitFor(() => expect(useScenarioStore.getState().car.type).toBe('coupe'))
    expect(useScenarioStore.getState().track.elements[0]?.widthM).toBe(15)
    // Opening a car is one undo step.
    act(() => useScenarioStore.getState().undo())
    expect(useScenarioStore.getState().car.type).toBe('openWheel')
  })

  it('renames and deletes a car', async () => {
    render(<App />)
    const saves = carSaves()
    fireEvent.change(saves.getByRole('textbox', { name: 'Save name' }), { target: { value: 'Old' } })
    fireEvent.click(saves.getByRole('button', { name: 'Save' }))
    fireEvent.click(await saves.findByRole('button', { name: 'Rename Old' }))
    const field = saves.getByRole('textbox', { name: 'New name for Old' })
    fireEvent.change(field, { target: { value: 'New' } })
    fireEvent.blur(field)
    fireEvent.click(await saves.findByRole('button', { name: 'Delete New' }))
    fireEvent.click(saves.getByRole('button', { name: 'Confirm delete New' }))
    expect(await saves.findByText(/No saves yet/)).toBeInTheDocument()
  })
})
