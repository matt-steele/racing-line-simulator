/**
 * Track saves (PREF-2): name and save the current scenario, and open,
 * rename or delete saved ones. Sits in the track editor's attributes pane, under the selected element.
 *
 * @module ui/SavesPanel
 */
import { useState, type FormEvent } from 'react'
import { useScenarioStore } from '@state'
import { cleanName, MAX_NAME_LENGTH } from '@storage'
import { SaveRow } from './SaveRow'
import { useSaves } from './use-saves'

/**
 * The track saves section.
 *
 * @returns A section with the save form, a status line and the list of saves.
 */
export function SavesPanel() {
  // Step 1: the saves, the open save, and the name field, which starts at the open save's name.
  const saves = useSaves()
  const openSave = useScenarioStore((s) => s.openSave)
  const [name, setName] = useState(openSave?.name ?? '')
  // Step 2: Save updates the open save when the name still matches it, otherwise makes a new one.
  const updating = openSave !== null && cleanName(name) === openSave.name
  const submit = (e: FormEvent) => {
    e.preventDefault()
    void saves.save(name)
  }
  return (
    <section className="panel-section saves-inline" aria-label="Track saves">
      <h2 className="editor-title">Track saves</h2>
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
