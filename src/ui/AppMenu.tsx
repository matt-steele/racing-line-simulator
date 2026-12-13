/**
 * The header menu in the upper-right corner: turns track editor mode on and
 * off, and opens the Saves and Car panels (PREF-5, CAR-1).
 *
 * @module ui/AppMenu
 */
import { useState } from 'react'
import { useUiStore } from '@state'

/**
 * The header menu.
 *
 * @returns A menu button that drops down the Track editor switch, Saves, Car and the build stamp.
 */
export function AppMenu() {
  // Step 1: the list is open only while the user is choosing.
  const [open, setOpen] = useState(false)
  const editorOn = useUiStore((s) => s.editorOn)
  const setEditorOn = useUiStore((s) => s.setEditorOn)
  const setSavesOpen = useUiStore((s) => s.setSavesOpen)
  const setCarOpen = useUiStore((s) => s.setCarOpen)
  // Step 2: close when focus leaves the menu, for example a tap elsewhere.
  return (
    <div className="app-menu" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <button type="button" className="app-menu-button" aria-label="Menu" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span aria-hidden="true">☰</span>
      </button>
      {open && (
        <ul className="app-menu-list" role="menu">
          <li role="none">
            <button type="button" role="menuitemcheckbox" aria-checked={editorOn} onClick={() => setEditorOn(!editorOn)}>
              Track editor <span className={editorOn ? 'switch switch-on' : 'switch'} aria-hidden="true" />
            </button>
          </li>
          <li role="none">
            <button type="button" role="menuitem" onClick={() => { setOpen(false); setSavesOpen(true) }}>
              Saves <span aria-hidden="true">💾</span>
            </button>
          </li>
          <li role="none">
            <button type="button" role="menuitem" onClick={() => { setOpen(false); setCarOpen(true) }}>
              Car <span aria-hidden="true">🏎</span>
            </button>
          </li>
          <li role="none" className="build">
            {__BUILD_BRANCH__} @ {__BUILD_COMMIT__}
          </li>
        </ul>
      )}
    </div>
  )
}
