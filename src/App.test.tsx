// App shell component tests: builder panel drives the store and the units toggle changes displayed values (TRK-1, PREF-1).
import { fireEvent, render, screen } from '@testing-library/react'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { INITIAL_STATE, useScenarioStore } from '@state'
import App from './App'

beforeAll(() => {
  // jsdom has no ResizeObserver; the track view only needs it to exist.
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
})

beforeEach(() => useScenarioStore.setState(INITIAL_STATE))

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
    fireEvent.click(screen.getByRole('radio', { name: 'ft · mph' }))
    expect(readout()).toHaveTextContent('26 ft')
    expect(screen.queryAllByText(/\d m$/)).toHaveLength(0)
  })

  it('edits the width with a preset chip', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /Indoor kart circuit/ }))
    expect(useScenarioStore.getState().track.elements[1]!.widthM).toBe(5)
  })

  it('shows a hint when nothing is selected', () => {
    useScenarioStore.setState({ selectedId: null })
    render(<App />)
    expect(screen.getByText(/Tap a piece of track/)).toBeInTheDocument()
  })
})
