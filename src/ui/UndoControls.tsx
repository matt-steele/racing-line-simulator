/**
 * Undo and redo buttons on the map, with Ctrl+Z / Ctrl+Shift+Z (Cmd on a Mac) on desktop,
 * and a reset-line button once the line has been edited (LINE-5, NFR-5).
 *
 * @module ui/UndoControls
 */
import { useEffect } from 'react'
import { isEdited, useScenarioStore } from '@state'

/**
 * True when a key press is the undo or redo shortcut and not typing in a text field.
 *
 * @param e - The key event.
 * @returns 'undo', 'redo' or null.
 */
function shortcutOf(e: KeyboardEvent): 'undo' | 'redo' | null {
  // Step 1: only with Ctrl or Cmd, and never while typing in a text box (sliders are fine).
  if (!(e.ctrlKey || e.metaKey)) return null
  const target = e.target as HTMLElement | null
  if (target?.isContentEditable || (target instanceof HTMLInputElement && target.type !== 'range') || target instanceof HTMLTextAreaElement) return null
  // Step 2: Z undoes, Shift+Z or Y redoes.
  const key = e.key.toLowerCase()
  if (key === 'z') return e.shiftKey ? 'redo' : 'undo'
  return key === 'y' ? 'redo' : null
}

/** What the reset button puts back: the line's points, or the input ribbons. */
export type ResetTarget = 'line' | 'inputs'

/**
 * The reset button's state for a target: whether there is anything to reset, the action and its name.
 *
 * @param target - What to reset.
 * @returns Whether it is edited, the reset action and the button's label.
 */
function useReset(target: ResetTarget) {
  // The line counts moved and added points; the inputs count edited ribbons.
  const lineEdited = useScenarioStore(isEdited)
  const inputsEdited = useScenarioStore((s) => Object.keys(s.inputEdits).length > 0)
  const resetLine = useScenarioStore((s) => s.resetLine)
  const resetInputs = useScenarioStore((s) => s.resetInputs)
  return target === 'line' ? { edited: lineEdited, reset: resetLine, label: 'Reset line' } : { edited: inputsEdited, reset: resetInputs, label: 'Reset inputs' }
}

/**
 * The undo, redo and reset buttons.
 *
 * @param props - Options.
 * @param props.reset - What the reset button puts back, for the map tool in use; absent hides it (track editor mode).
 * @returns Round buttons; undo and redo are disabled when there is nothing to step to.
 */
export function UndoControls({ reset }: { readonly reset?: ResetTarget }) {
  // Step 1: what can be stepped to, and the actions.
  const canUndo = useScenarioStore((s) => s.history.past.length > 0)
  const canRedo = useScenarioStore((s) => s.history.future.length > 0)
  const undo = useScenarioStore((s) => s.undo)
  const redo = useScenarioStore((s) => s.redo)
  const resetting = useReset(reset ?? 'line')
  // Step 2: keyboard shortcuts for desktop users.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const action = shortcutOf(e)
      if (!action) return
      e.preventDefault()
      if (action === 'undo') undo()
      else redo()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [undo, redo])
  return (
    <div className="undo-controls">
      {reset && resetting.edited && (
        <button type="button" className="map-round-button map-reset-button" aria-label={resetting.label} onClick={resetting.reset}>
          <span aria-hidden="true">⟲</span>
        </button>
      )}
      <button type="button" className="map-round-button" aria-label="Undo" disabled={!canUndo} onClick={undo}>
        <span aria-hidden="true">↶</span>
      </button>
      <button type="button" className="map-round-button" aria-label="Redo" disabled={!canRedo} onClick={redo}>
        <span aria-hidden="true">↷</span>
      </button>
    </div>
  )
}
