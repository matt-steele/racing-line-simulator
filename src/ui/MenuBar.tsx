/**
 * The editor toolbar: a master menu picker, the sub-menu tabs and a button that
 * opens or closes the pane so the track can fill the screen (PREF-5).
 *
 * @module ui/MenuBar
 */
import { useState } from 'react'
import { useUiStore, type TrackConfigTab } from '@state'

/** Sub-menu tabs of the track configuration menu, in order. */
const TABS: readonly { readonly id: TrackConfigTab; readonly label: string }[] = [
  { id: 'track', label: 'Track' },
  { id: 'elements', label: 'Elements' },
]

/** Master menus shown in the picker. Only track configuration is live today. */
const MASTERS: readonly { readonly label: string; readonly note?: string }[] = [
  { label: 'Track configuration' },
  { label: 'Car', note: 'Coming soon' },
  { label: 'Prefs', note: 'Coming soon' },
]

/**
 * The master menu picker: a button that drops down the list of menus.
 *
 * @returns The picker.
 */
function MasterPicker() {
  // The list is open only while the user is choosing.
  const [open, setOpen] = useState(false)
  return (
    <div className="master-picker" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <button type="button" className="master-button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        Track configuration <span aria-hidden="true">▾</span>
      </button>
      {open && (
        <ul className="master-menu" role="menu">
          {MASTERS.map((m, i) => (
            <li key={m.label} role="none">
              <button type="button" role="menuitemradio" aria-checked={i === 0} disabled={i !== 0} onClick={() => setOpen(false)}>
                {m.label} {m.note && <small>{m.note}</small>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/**
 * The toolbar.
 *
 * @returns The master picker, the Track and Elements tabs, and the open/close button.
 */
export function MenuBar() {
  // Tapping a tab opens the pane on that tab; the chevron closes or reopens it.
  const tab = useUiStore((s) => s.tab)
  const paneOpen = useUiStore((s) => s.paneOpen)
  const showTab = useUiStore((s) => s.showTab)
  const setPaneOpen = useUiStore((s) => s.setPaneOpen)
  return (
    <div className="menu-bar">
      <MasterPicker />
      <div className="menu-tabs" role="tablist" aria-label="Track configuration">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={paneOpen && tab === t.id}
            aria-controls="editor-pane"
            className={paneOpen && tab === t.id ? 'menu-tab menu-tab-on' : 'menu-tab'}
            onClick={() => showTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>
      <button type="button" className="pane-toggle" aria-label={paneOpen ? 'Close pane' : 'Open pane'} aria-expanded={paneOpen} onClick={() => setPaneOpen(!paneOpen)}>
        <span aria-hidden="true">{paneOpen ? '▾' : '▴'}</span>
      </button>
    </div>
  )
}
