/**
 * The saves panel (PREF-2): name and save the current scenario, and open,
 * rename or delete saved ones. Opened from the header menu.
 *
 * @module ui/SavesPanel
 */
import { useState, type FormEvent } from 'react'
import { useScenarioStore, useUiStore } from '@state'
import { cleanName, MAX_NAME_LENGTH } from '@storage'
import { SaveRow } from './SaveRow'
import { useSaves } from './use-saves'

/**
 * The saves panel.
 *
 * @returns A card with the save form, a status line and the list of saves.
 */
export function SavesPanel() {
  // Step 1: the saves, the open save, and the name field, which starts at the open save's name.
  const saves = useSaves()
  const openSave = useScenarioStore((s) => s.openSave)
  const close = () => useUiStore.getState().setSavesOpen(false)
  const [name, setName] = useState(openSave?.name ?? '')
  // Step 2: Save updates the open save when the name still matches it, otherwise makes a new one.
  const updating = openSave !== null && cleanName(name) === openSave.name
  const submit = (e: FormEvent) => {
    e.preventDefault()
    void saves.save(name)
  }
  return (
    <section className="saves-panel" role="dialog" aria-label="Saves" onKeyDown={(e) => e.key === 'Escape' && close()}>
      <header className="saves-head">
        <h2>Saves</h2>
        <button type="button" className="save-icon" aria-label="Close saves" onClick={close}>✕</button>
      </header>
      <form className="saves-form" onSubmit={submit}>
        <input aria-label="Save name" placeholder="Name this track" value={name} maxLength={MAX_NAME_LENGTH} onChange={(e) => setName(e.target.value)} />
        <button type="submit" className="saves-save">{updating ? 'Update' : 'Save'}</button>
      </form>
      <p className="saves-status" role="status">{saves.status || 'Your work also saves itself as you go.'}</p>
      {saves.list?.length === 0 && <p className="saves-empty">No saves yet. Name this track and tap Save.</p>}
      <ul className="saves-list">
        {saves.list?.map((s) => (
          <SaveRow key={s.id} save={s} open={s.id === openSave?.id} onLoad={(id) => void saves.load(id)} onRename={(id, n) => void saves.rename(id, n)} onRemove={(id) => void saves.remove(id)} />
        ))}
      </ul>
    </section>
  )
}
