// Every attribute slider takes a typed value (Matt, Dec 14): plain sliders, the width slider and the corner radius.
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { CornerSpec } from '@core/geometry'
import { insideRadiusM, radiusEntry, tightnessForRadius } from './corner-radius'
import { CornerFields } from './ShapeFields'
import { SliderControl } from './SliderControl'

/** A medium 90° right-hander, 8 m wide. */
const CORNER: CornerSpec = { id: 'c1', kind: 'corner', widthM: 8, direction: 'right', tightness: 0.5, turnDeg: 90, radiusChange: 0, widthChange: 0, apexType: 'single' }

/**
 * Types a value into a readout found by its label.
 *
 * @param name - The readout button's accessible name pattern.
 * @param text - What to type.
 */
function typeInto(name: RegExp, text: string) {
  // Tap the readout, type, then press Enter.
  fireEvent.click(screen.getByRole('button', { name }))
  const field = screen.getByRole('textbox')
  fireEvent.change(field, { target: { value: text } })
  fireEvent.keyDown(field, { key: 'Enter' })
}

describe('typed attribute sliders', () => {
  it('makes every slider typeable unless it opts out', () => {
    const onChange = vi.fn<(value: number) => void>()
    render(<SliderControl label="Opacity" value={60} onChange={onChange} min={10} max={100} step={5} unit="%" />)
    typeInto(/Opacity: 60 %/, '62.5')
    expect(onChange).toHaveBeenCalledWith(62.5)
  })

  it('sends a typed value to onType when the slider snaps what it is dragged to', () => {
    const onChange = vi.fn<(value: number) => void>()
    const onType = vi.fn<(value: number) => void>()
    render(<SliderControl label="Width" value={8} onChange={onChange} onType={onType} min={4} max={14} step={0.5} decimals={1} unit="m" />)
    typeInto(/Width: 8.0 m/, '7.3')
    expect(onType).toHaveBeenCalledWith(7.3)
    expect(onChange).not.toHaveBeenCalled()
  })

  it('keeps a plain readout when typing is turned off', () => {
    render(<SliderControl label="Speed" value={3} onChange={() => {}} min={0} max={10} step={1} unit="x" typeable={false} />)
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.getByText('3 x')).toBeInTheDocument()
  })

  it('finds the slider position for a typed corner radius', () => {
    const want = 20
    const tightness = tightnessForRadius(CORNER, want)
    expect(insideRadiusM({ ...CORNER, tightness })).toBeCloseTo(want, 3)
    // Out of reach clamps to the ends.
    expect(tightnessForRadius(CORNER, 1000)).toBeCloseTo(0, 6)
    expect(tightnessForRadius(CORNER, 0)).toBeCloseTo(1, 6)
  })

  it('has no radius to type on a 0° corner', () => {
    expect(radiusEntry({ ...CORNER, turnDeg: 0 }, 'metric', () => {})).toBeUndefined()
  })

  it('moves the Radius slider to a typed radius in the corner window', () => {
    const onPatch = vi.fn<(patch: Partial<CornerSpec>) => void>()
    render(<CornerFields spec={CORNER} units="metric" onPatch={onPatch} widthField={null} />)
    typeInto(/^Radius: /, '18.5')
    const tightness = onPatch.mock.calls[0]![0].tightness!
    expect(insideRadiusM({ ...CORNER, tightness })).toBeCloseTo(18.5, 3)
  })
})
