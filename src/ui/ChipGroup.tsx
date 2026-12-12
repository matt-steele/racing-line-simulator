/**
 * One-tap preset chips, grouped under small headings (UI contract: ControlProps).
 *
 * @module ui/ChipGroup
 */
import type { ControlProps } from './contract'

/** One chip. */
export interface Chip {
  /** Stable id. */
  readonly id: string
  /** Visible text. */
  readonly label: string
  /** Value the chip sets. */
  readonly value: number
  /** Small secondary text, for example the width in the chosen units. */
  readonly detail: string
}

/** A heading with its chips. */
export interface ChipSection {
  /** Heading text. */
  readonly label: string
  /** Chips under the heading. */
  readonly chips: readonly Chip[]
}

/** Extra props for the chip group. */
export interface ChipGroupExtra {
  /** Sections of chips. */
  readonly sections: readonly ChipSection[]
}

/**
 * Chip group. The chip whose value equals the current value is highlighted.
 *
 * @param props - Control props plus the chip sections.
 * @param props.value - Current value.
 * @param props.onChange - Called with a chip's value when tapped.
 * @param props.label - Accessible label for the whole group.
 * @param props.sections - Chip sections.
 * @returns The chips.
 */
export function ChipGroup({ value, onChange, label, sections }: ControlProps<number> & ChipGroupExtra) {
  // Each section is a small heading followed by a wrapping row of chips.
  return (
    <div className="chip-group" role="group" aria-label={label}>
      {sections.map((section) => (
        <div key={section.label} className="chip-section">
          <span className="chip-heading">{section.label}</span>
          <div className="chip-row">
            {section.chips.map((chip) => (
              <button
                key={chip.id}
                type="button"
                aria-pressed={Math.abs(chip.value - value) < 1e-9}
                className="chip"
                onClick={() => onChange(chip.value)}
              >
                {chip.label} <small>{chip.detail}</small>
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
