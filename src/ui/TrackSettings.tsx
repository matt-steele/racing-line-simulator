/**
 * The gear button on the track map, shown in track editor mode. It opens the
 * track-wide settings: width presets, track width and units (TRK-2, PREF-1).
 *
 * @module ui/TrackSettings
 */
import { useState } from 'react'
import { GlobalWidthField } from './GlobalWidthField'
import { UnitsToggle } from './UnitsToggle'

/**
 * The gear button and its settings card.
 *
 * @returns The button, and the card while it is open.
 */
export function TrackSettings() {
  // The card stays open until the gear is tapped again or focus leaves it.
  const [open, setOpen] = useState(false)
  return (
    <div className="track-settings" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <button type="button" className="map-button" aria-label="Track settings" aria-expanded={open} aria-controls="track-settings-card" onClick={() => setOpen(!open)}>
        <span aria-hidden="true">⚙</span>
      </button>
      {open && (
        // tabIndex lets taps on the card's background keep focus inside it.
        <section id="track-settings-card" className="track-settings-card" aria-label="Track settings" tabIndex={-1}>
          {/* Units first, so they stay in view above the longer preset list on a phone. */}
          <UnitsToggle />
          <GlobalWidthField />
        </section>
      )}
    </div>
  )
}
