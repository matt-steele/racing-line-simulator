/**
 * A labelled "Reset inputs" button with a one-line note, for places away from the map's Inputs tool,
 * such as the Vehicle editor: a car change rebuilds the default brake and throttle ribbons, and the
 * driver's changes made for the old car then sit on top of the new defaults (Matt, Dec 14).
 *
 * Self-contained, so it can move to another panel or menu without changes.
 *
 * @module ui/ResetInputsButton
 */
import { inputsEdited, useScenarioStore } from '@state'

/**
 * The reset-inputs row.
 *
 * @returns A note and a button that puts every ribbon back at the optimal default for the current car and line; disabled when nothing has been changed.
 */
export function ResetInputsButton() {
  // The button is live only while there is something to put back; the reset itself is one undo step.
  const edited = useScenarioStore(inputsEdited)
  const resetInputs = useScenarioStore((s) => s.resetInputs)
  return (
    <div className="reset-inputs">
      <small>{edited ? 'Your brake and throttle changes were kept. Reset them to suit this car.' : 'Brake and throttle inputs are at their defaults for this car.'}</small>
      <button type="button" className="saves-save" disabled={!edited} onClick={resetInputs}>
        Reset inputs
      </button>
    </div>
  )
}
