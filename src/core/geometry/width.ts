/**
 * Track width limits and one-tap presets (TRK-2).
 *
 * @module core/geometry/width
 */
import type { Meters } from '@core/units'

/** Narrowest and widest track the builder allows, in metres. */
export const WIDTH_LIMITS = { min: 5, max: 20 } as const

/** A named one-tap width. */
export interface WidthPreset {
  /** Stable id. */
  readonly id: string
  /** Display name. */
  readonly label: string
  /** Width in metres. */
  readonly widthM: Meters
}

/** A group of width presets shown together. */
export interface WidthPresetGroup {
  /** Group heading, for example "Kart". */
  readonly label: string
  /** The presets in this group. */
  readonly presets: readonly WidthPreset[]
}

/** The width presets from TRK-2, in two groups. */
export const WIDTH_PRESET_GROUPS: readonly WidthPresetGroup[] = [
  {
    label: 'Car',
    presets: [
      { id: 'fia-grade-1', label: 'FIA Grade 1', widthM: 12 },
      { id: 'club-road', label: 'Club road', widthM: 10 },
    ],
  },
  {
    label: 'Kart',
    presets: [
      { id: 'cik-grade-1', label: 'CIK Grade 1', widthM: 8 },
      { id: 'outdoor-kart-club', label: 'Outdoor kart club', widthM: 6.5 },
      { id: 'indoor-kart', label: 'Indoor kart circuit', widthM: 5 },
    ],
  },
]

/**
 * Clamps a width into the allowed range.
 *
 * @param widthM - Requested width, in metres.
 * @returns The width limited to 5 to 20 m.
 */
export function clampWidth(widthM: Meters): Meters {
  // Keep the width inside the builder's limits.
  return Math.min(WIDTH_LIMITS.max, Math.max(WIDTH_LIMITS.min, widthM))
}
