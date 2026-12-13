/**
 * The map tool switch with editor mode off (PREF-5, T-100): adjust the line's points, or adjust
 * the brake and throttle ribbons. A small two-option pill, so the map stays uncluttered.
 *
 * @module ui/ToolPill
 */
import { useUiStore, type MapTool } from '@state'

/** The tools, in display order. */
const TOOLS: readonly { value: MapTool; label: string }[] = [
  { value: 'line', label: 'Line' },
  { value: 'inputs', label: 'Inputs' },
]

/**
 * The Line / Inputs pill.
 *
 * @returns A labelled radio group of two buttons.
 */
export function ToolPill() {
  // The tool in use comes from the UI store, so it survives a reload.
  const tool = useUiStore((s) => s.tool)
  const setTool = useUiStore((s) => s.setTool)
  return (
    <div role="radiogroup" aria-label="Map tool" className="tool-pill">
      {TOOLS.map((t) => (
        <button key={t.value} type="button" role="radio" aria-checked={t.value === tool} className={t.value === tool ? 'tool-pill-option tool-pill-on' : 'tool-pill-option'} onClick={() => setTool(t.value)}>
          {t.label}
        </button>
      ))}
    </div>
  )
}
