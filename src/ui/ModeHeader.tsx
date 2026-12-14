/**
 * The header's mode bar (PREF-5; Matt, Dec 13, option 1B). Editing the track is a session:
 * while it is on, the header turns amber, says "Editing track" and offers one way out,
 * Done, drive it. With editing off it shows the app's name and an Edit track button.
 *
 * @module ui/ModeHeader
 */
import { useUiStore } from '@state'
import { AppMenu } from './AppMenu'

/**
 * The header's contents for the current mode.
 *
 * @returns The title or the editing label, the mode button and the menu.
 */
export function ModeHeader() {
  // One button flips the mode; the menu stays in the same place in both.
  const editorOn = useUiStore((s) => s.editorOn)
  const setEditorOn = useUiStore((s) => s.setEditorOn)
  if (editorOn) {
    return (
      <>
        <h1 className="mode-label">
          <PencilIcon /> Editing track
        </h1>
        <p className="mode-hint">Shape the corners and straights, then drive it</p>
        <button type="button" className="mode-button mode-done" aria-label="Done editing, drive it" onClick={() => setEditorOn(false)}>
          <span>
            Done<span className="mode-long">, drive it</span>
          </span>
          <PlayIcon />
        </button>
        <AppMenu />
      </>
    )
  }
  return (
    <>
      <img src="/favicon.svg" width="32" height="32" alt="" />
      <h1 className="app-title">Racing Line Simulator</h1>
      <button type="button" className="mode-button mode-edit" onClick={() => setEditorOn(true)}>
        <PencilIcon /> Edit track
      </button>
      <AppMenu />
    </>
  )
}

/**
 * A pencil, for editing.
 *
 * @returns An inline SVG icon.
 */
function PencilIcon() {
  // Stroked in the text colour so it follows the button.
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 20h4L19 9l-4-4L4 16v4z" />
      <path d="M13.5 6.5l4 4" />
    </svg>
  )
}

/**
 * A play triangle, for driving.
 *
 * @returns An inline SVG icon.
 */
function PlayIcon() {
  // Filled so it reads at small sizes.
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M6 4l14 8-14 8z" />
    </svg>
  )
}
