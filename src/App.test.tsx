// App shell component tests: builder panel drives the store and the units toggle changes displayed values (TRK-1, PREF-1).
import { fireEvent, render, screen } from '@testing-library/react'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { INITIAL_STATE, INITIAL_UI, useScenarioStore, useUiStore } from '@state'
import App from './App'

beforeAll(() => {
  // jsdom has no ResizeObserver; the track view only needs it to exist.
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
})

beforeEach(() => {
  useScenarioStore.setState(INITIAL_STATE)
  useUiStore.setState(INITIAL_UI)
})

describe('App', () => {
  it('renders the title, track and sequence', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: 'Racing Line Simulator' })).toBeInTheDocument()
    expect(screen.getByTestId('track-surface')).toBeInTheDocument()
    expect(screen.getByTestId('sequence').querySelectorAll('li')).toHaveLength(3)
  })

  it('adds an element from the add buttons', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: '+ Straight' }))
    expect(screen.getByTestId('sequence').querySelectorAll('li')).toHaveLength(4)
  })

  it('switches every length readout to feet', () => {
    render(<App />)
    // The element's own width shows in its attributes; units live behind the map's gear (TRK-2).
    const readout = () => screen.getByText('Width', { exact: true }).parentElement!.querySelector('output')!
    expect(readout()).toHaveTextContent('8.0 m')
    fireEvent.click(screen.getByRole('button', { name: 'Track settings' }))
    fireEvent.click(screen.getByRole('radio', { name: 'ft · mph' }))
    expect(readout()).toHaveTextContent('26 ft')
    expect(screen.queryAllByText(/\d m$/)).toHaveLength(0)
  })

  it('sets every element at once from a width preset behind the gear (TRK-2)', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Track settings' }))
    const card = screen.getByRole('region', { name: 'Track settings' })
    // One flat list, each title saying auto or kart.
    expect(card.querySelectorAll('.chip')).toHaveLength(5)
    expect(card).toHaveTextContent('FIA Grade 1 (auto)')
    fireEvent.click(screen.getByRole('button', { name: /Indoor circuit \(kart\)/ }))
    expect(useScenarioStore.getState().track.elements.map((e) => e.widthM)).toEqual([5, 5, 5])
  })

  it('lists corner attributes in the fixed order (PREF-7)', () => {
    render(<App />)
    const labels = [...screen.getByRole('region', { name: 'Edit element 2' }).querySelectorAll('.control-label > span:first-child, .control-label:not(.control-label-row)')].map((el) => el.textContent?.trim())
    const order = ['Direction', 'Apex', 'Degrees', 'Speed', 'Radius', 'Width', 'Width Change']
    expect(labels.filter((l) => order.includes(l ?? ''))).toEqual(order)
  })

  it('removes an element with the red X on its card, down to two (PREF-6)', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Remove element 3' }))
    expect(screen.getByTestId('sequence').querySelectorAll('li')).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'Remove element 1' })).toBeDisabled()
  })

  it('turns track editor mode off for a full-screen track, and back on (PREF-5)', () => {
    render(<App />)
    expect(screen.getByRole('complementary', { name: 'Track editor' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }))
    fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Track editor' }))
    // Off: no pane, no gear and no selection on the map.
    expect(useUiStore.getState().editorOn).toBe(false)
    expect(screen.queryByRole('complementary', { name: 'Track editor' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Track settings' })).not.toBeInTheDocument()
    expect(screen.queryByTestId('selected-element')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Track editor' }))
    expect(screen.getByRole('button', { name: 'Track settings' })).toBeInTheDocument()
  })

  it('moves the selected element from the attributes pane (TRK-1)', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /Move earlier/ }))
    expect(useScenarioStore.getState().track.elements.map((e) => e.kind)).toEqual(['corner', 'straight', 'straight'])
  })

  it('shows a hint when nothing is selected', () => {
    useScenarioStore.setState({ selectedId: null })
    render(<App />)
    expect(screen.getByText(/Tap a piece of track/)).toBeInTheDocument()
  })
})
