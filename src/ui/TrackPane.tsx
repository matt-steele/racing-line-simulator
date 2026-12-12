/**
 * The Track sub-menu: settings for the whole track (PREF-5).
 *
 * @module ui/TrackPane
 */
import { GlobalWidthField } from './GlobalWidthField'
import { UnitsToggle } from './UnitsToggle'

/**
 * The Track pane.
 *
 * @returns Track-wide width, presets and units, and the build stamp.
 */
export function TrackPane() {
  // Track-wide settings live here; per-element settings live under Elements.
  return (
    <div className="pane-scroll">
      <section className="panel-section" aria-label="Track settings">
        <GlobalWidthField />
        <UnitsToggle />
      </section>
      <p className="build">
        Build: {__BUILD_BRANCH__} @ {__BUILD_COMMIT__}
      </p>
    </div>
  )
}
