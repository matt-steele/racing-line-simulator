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
    const readout = () => screen.getByText('Track width').parentElement!.querySelector('output')!
    expect(readout()).toHaveTextContent('8.0 m')
    // Units live in the Track sub-menu (PREF-5).
    fireEvent.click(screen.getByRole('tab', { name: 'Track' }))
    fireEvent.click(screen.getByRole('radio', { name: 'ft · mph' }))
    fireEvent.click(screen.getByRole('tab', { name: 'Elements' }))
    expect(readout()).toHaveTextContent('26 ft')
    expect(screen.queryAllByText(/\d m$/)).toHaveLength(0)
  })

  it('edits the width with a preset chip', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /Indoor kart circuit/ }))
    expect(useScenarioStore.getState().track.elements[1]!.widthM).toBe(5)
  })

  it('removes an element with the red X on its card, down to two (PREF-6)', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Remove element 3' }))
    expect(screen.getByTestId('sequence').querySelectorAll('li')).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'Remove element 1' })).toBeDisabled()
  })

  it('shows one sub-menu at a time and closes the pane (PREF-5)', () => {
    render(<App />)
    expect(screen.getByTestId('sequence')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('tab', { name: 'Track' }))
    expect(screen.queryByTestId('sequence')).not.toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'ft · mph' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Close pane' }))
    expect(screen.queryByRole('tabpanel')).not.toBeInTheDocument()
    expect(useUiStore.getState().paneOpen).toBe(false)
    // Tapping a tab reopens the pane on that tab.
    fireEvent.click(screen.getByRole('tab', { name: 'Elements' }))
    expect(screen.getByTestId('sequence')).toBeInTheDocument()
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
