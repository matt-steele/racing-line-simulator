/**
 * The gear button on the track map. In track editor mode it opens the track-wide
 * settings: width presets, track width and units (TRK-2, PREF-1). With editor mode
 * off it stays on the map with the units switch only (PREF-5).
 *
 * @module ui/TrackSettings
 */
import { useState } from 'react'
import type { Bounds } from '@core/geometry'
import { useScenarioStore } from '@state'
import { BackgroundSettings } from './BackgroundSettings'
import { GlobalWidthField } from './GlobalWidthField'
import { UnitsToggle } from './UnitsToggle'

/** Props for {@link TrackSettings}. */
export interface TrackSettingsProps {
  /** True shows only the units switch, for when track editor mode is off. */
  readonly unitsOnly?: boolean
  /** The track's bounds, so a new background image starts under the track (TRK-13). Needed unless units only. */
  readonly bounds?: Bounds
}

/**
 * One tap locks or unlocks the background image's place, turn and scale together (TRK-13).
 *
 * @returns The lock button, or nothing without an image.
 */
function BackgroundLock() {
  // Hidden images have nothing to line up, so the button goes with them.
  const background = useScenarioStore((s) => s.background)
  const edit = useScenarioStore((s) => s.editBackground)
  if (!background || background.hidden) return null
  return (
    <button type="button" className="map-button background-lock" aria-pressed={background.locked} aria-label={background.locked ? 'Unlock background image' : 'Lock background image'} onClick={() => edit({ locked: !background.locked })}>
      <span aria-hidden="true">{background.locked ? '🔒' : '🔓'}</span>
    </button>
  )
}

/**
 * The gear button and its settings card.
 *
 * @param props - See {@link TrackSettingsProps}.
 * @param props.unitsOnly - True shows only the units switch.
 * @param props.bounds - The track's bounds.
 * @returns The button, and the card while it is open.
 */
export function TrackSettings({ unitsOnly = false, bounds }: TrackSettingsProps) {
  // The card stays open until the gear is tapped again or focus leaves it.
  const [open, setOpen] = useState(false)
  return (
    <div className="track-settings" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <button type="button" className="map-button" aria-label={unitsOnly ? 'Units' : 'Track settings'} aria-expanded={open} aria-controls="track-settings-card" onClick={() => setOpen(!open)}>
        <span aria-hidden="true">⚙</span>
      </button>
      {!unitsOnly && <BackgroundLock />}
      {open && (
        // tabIndex lets taps on the card's background keep focus inside it.
        <section id="track-settings-card" className="track-settings-card" aria-label={unitsOnly ? 'Units' : 'Track settings'} tabIndex={-1}>
          {/* Units first, so they stay in view above the longer preset list on a phone. */}
          <UnitsToggle />
          {!unitsOnly && <GlobalWidthField />}
          {!unitsOnly && bounds && <BackgroundSettings bounds={bounds} />}
        </section>
      )}
    </div>
  )
}
