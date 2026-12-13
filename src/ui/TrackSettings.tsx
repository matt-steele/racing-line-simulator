/**
 * The gear button on the track map. In track editor mode it opens the track-wide
 * settings: width presets, track width and units (TRK-2, PREF-1). With editor mode
 * off it stays on the map with the units switch only (PREF-5).
 *
 * @module ui/TrackSettings
 */
import { useState } from 'react'
import { GlobalWidthField } from './GlobalWidthField'
import { UnitsToggle } from './UnitsToggle'

/** Props for {@link TrackSettings}. */
export interface TrackSettingsProps {
  /** True shows only the units switch, for when track editor mode is off. */
  readonly unitsOnly?: boolean
}

/**
 * The gear button and its settings card.
 *
 * @param props - See {@link TrackSettingsProps}.
 * @param props.unitsOnly - True shows only the units switch.
 * @returns The button, and the card while it is open.
 */
export function TrackSettings({ unitsOnly = false }: TrackSettingsProps) {
  // The card stays open until the gear is tapped again or focus leaves it.
  const [open, setOpen] = useState(false)
  return (
    <div className="track-settings" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <button type="button" className="map-button" aria-label={unitsOnly ? 'Units' : 'Track settings'} aria-expanded={open} aria-controls="track-settings-card" onClick={() => setOpen(!open)}>
        <span aria-hidden="true">⚙</span>
      </button>
      {open && (
        // tabIndex lets taps on the card's background keep focus inside it.
        <section id="track-settings-card" className="track-settings-card" aria-label={unitsOnly ? 'Units' : 'Track settings'} tabIndex={-1}>
          {/* Units first, so they stay in view above the longer preset list on a phone. */}
          <UnitsToggle />
          {!unitsOnly && <GlobalWidthField />}
        </section>
      )}
    </div>
  )
}
