/**
 * A labelled slider with a large thumb and a live value readout (UI contract: ControlProps).
 *
 * @module ui/SliderControl
 */
import { useId } from 'react'
import type { ControlProps } from './contract'

/** Extra props for the slider. */
export interface SliderExtra {
  /** Smallest value. */
  readonly min: number
  /** Largest value. */
  readonly max: number
  /** Step between values. */
  readonly step: number
  /** Unit text shown after the value, for example "m" or "°". */
  readonly unit: string
  /** Decimal places in the readout. */
  readonly decimals?: number
}

/**
 * Slider control. Values are in the units it shows.
 *
 * @param props - Control props plus range and unit.
 * @param props.value - Current value.
 * @param props.onChange - Called with the new value while dragging.
 * @param props.label - Visible label.
 * @param props.min - Smallest value.
 * @param props.max - Largest value.
 * @param props.step - Step between values.
 * @param props.unit - Unit text.
 * @param props.decimals - Decimal places in the readout.
 * @param props.disabled - Disables the slider.
 * @returns The labelled range input with its readout.
 */
export function SliderControl({ value, onChange, label, min, max, step, unit, decimals = 0, disabled }: ControlProps<number> & SliderExtra) {
  // Show the value next to the label so it is readable while a thumb covers the track.
  const id = useId()
  const shown = Math.min(max, Math.max(min, value))
  return (
    <div className="control">
      <label htmlFor={id} className="control-label control-label-row">
        <span>{label}</span>
        <output htmlFor={id} className="control-value">
          {shown.toFixed(decimals)} {unit}
        </output>
      </label>
      <input
        id={id}
        type="range"
        className="slider"
        min={min}
        max={max}
        step={step}
        value={shown}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.currentTarget.value))}
      />
    </div>
  )
}
