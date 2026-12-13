// App shell component tests: builder panel drives the store and the units toggle changes displayed values (TRK-1, PREF-1).
import { act, fireEvent, render, screen, within } from '@testing-library/react'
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
  const count = () => useScenarioStore.getState().track.elements.length

  it('renders the title, track and selected element', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: 'Racing Line Simulator' })).toBeInTheDocument()
    expect(screen.getByTestId('track-surface')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Edit element 2' })).toBeInTheDocument()
  })

  it('adds an element from the + on the map (PREF-6)', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Add element' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Chicane' }))
    expect(count()).toBe(4)
    expect(screen.getByRole('region', { name: 'Edit element 4' })).toBeInTheDocument()
    expect(screen.queryByRole('menu', { name: 'Add element' })).not.toBeInTheDocument()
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
    const order = ['Direction', 'Apex', 'Degrees', 'Radius', 'Radius Change', 'Width', 'Width Change']
    expect(labels.filter((l) => order.includes(l ?? ''))).toEqual(order)
  })

  it('shows the corner Radius as just the inside radius, with no speed words (TRK-4)', () => {
    render(<App />)
    const pane = screen.getByRole('region', { name: 'Edit element 2' })
    const texts = screen.getAllByRole('slider').map((el) => el.getAttribute('aria-valuetext') ?? '')
    expect(texts.some((t) => /^\d+(\.\d)? (m|ft)$/.test(t))).toBe(true)
    expect(pane).not.toHaveTextContent(/Hairpin|Fast|Speed/)
  })

  it('has no Length on corners, which follow radius and degrees, but keeps it on straights (TRK-3)', () => {
    render(<App />)
    expect(screen.queryByRole('slider', { name: /^Length/ })).not.toBeInTheDocument()
    act(() => useScenarioStore.getState().select('e1'))
    expect(screen.getByRole('slider', { name: /^Length/ })).toBeInTheDocument()
  })

  it('deletes the selected element with the red X on the map, down to two (PREF-6)', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Delete element 2' }))
    expect(useScenarioStore.getState().track.elements.map((e) => e.kind)).toEqual(['straight', 'straight'])
    // Nothing is selected now, and at the minimum the X never shows.
    useScenarioStore.getState().select('e1')
    expect(screen.queryByRole('button', { name: /Delete element/ })).not.toBeInTheDocument()
  })

  it('turns track editor mode off for a full-screen track, and back on (PREF-5)', () => {
    render(<App />)
    expect(screen.getByRole('complementary', { name: 'Track editor' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }))
    fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Track editor' }))
    // Off: no pane, no track settings and no selection on the map.
    expect(useUiStore.getState().editorOn).toBe(false)
    expect(screen.queryByRole('complementary', { name: 'Track editor' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Track settings' })).not.toBeInTheDocument()
    expect(screen.queryByTestId('selected-element')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Track editor' }))
    expect(screen.getByRole('button', { name: 'Track settings' })).toBeInTheDocument()
  })

  it('keeps a units-only gear with track editor mode off (PREF-1, PREF-5)', () => {
    act(() => useUiStore.getState().setEditorOn(false))
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Units' }))
    const card = screen.getByRole('region', { name: 'Units' })
    // Units only: no width slider or presets.
    expect(card.querySelector('input[type="range"]')).toBeNull()
    fireEvent.click(within(card).getByRole('radio', { name: /ft · mph/ }))
    expect(useScenarioStore.getState().units).toBe('imperial')
  })

  it('changes the selected element\'s type from the attributes pane, with no move buttons (TRK-1)', () => {
    render(<App />)
    expect(screen.queryByRole('button', { name: /Move earlier|Move later/ })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('radio', { name: 'Chicane' }))
    expect(useScenarioStore.getState().track.elements.map((e) => e.kind)).toEqual(['straight', 'chicane', 'straight'])
    expect(screen.getByText('Restriction')).toBeInTheDocument()
  })

  it('builds backwards from the + at the start of the track (PREF-6)', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Add before start' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Chicane' }))
    expect(useScenarioStore.getState().track.elements.map((e) => e.kind)).toEqual(['chicane', 'straight', 'corner', 'straight'])
    expect(screen.getByRole('region', { name: 'Edit element 1' })).toHaveTextContent('Chicane')
  })

  it('sets chicane restriction with a slider from open to tight, starting at medium (TRK-5)', () => {
    act(() => useScenarioStore.getState().addElement('chicane'))
    render(<App />)
    const slider = screen.getAllByRole('slider').find((el) => el.closest('.control')?.textContent?.startsWith('Restriction'))!
    expect(slider).toHaveAttribute('aria-valuetext', 'Medium')
    fireEvent.change(slider, { target: { value: '1' } })
    expect(useScenarioStore.getState().track.elements.at(-1)).toMatchObject({ kind: 'chicane', restriction: 1 })
  })

  it('shows a hint when nothing is selected', () => {
    useScenarioStore.setState({ selectedId: null })
    render(<App />)
    expect(screen.getByText(/Tap a piece of track/)).toBeInTheDocument()
  })
})

describe('track rotation (TRK-18)', () => {
  it('shows the rotate handle only in track editor mode', () => {
    render(<App />)
    expect(screen.getByRole('button', { name: /Rotate track, now 0°/ })).toBeInTheDocument()
    act(() => useUiStore.getState().setEditorOn(false))
    expect(screen.queryByRole('button', { name: /Rotate track/ })).not.toBeInTheDocument()
  })
})

describe('seam + buttons (TRK-1, PREF-6)', () => {
  it('inserts the chosen element between two elements', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Insert between elements 1 and 2' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Corner' }))
    expect(useScenarioStore.getState().track.elements.map((e) => e.kind)).toEqual(['straight', 'corner', 'corner', 'straight'])
    expect(screen.getByRole('region', { name: 'Edit element 2' })).toBeInTheDocument()
  })
})
