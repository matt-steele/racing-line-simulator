/**
 * The background image section of the track settings card (TRK-13): add or replace a photo
 * or plan, lock or unlock it, show or hide it, set its opacity, or remove it.
 * Moving, turning and scaling happen on the map while it is unlocked.
 *
 * @module ui/BackgroundSettings
 */
import { useRef, useState, type ChangeEvent } from 'react'
import type { Bounds } from '@core/geometry'
import type { SavedBackground } from '@storage'
import { startingBackground } from './background-frame'
import { storeBackgroundImage, useScenarioStore } from '@state'
import { readImageFile } from './image-file'
import { SegmentedControl } from './SegmentedControl'
import { SliderControl } from './SliderControl'

/**
 * Picks, scales down, stores and places an image; a replaced image keeps the old one's place.
 *
 * @param bounds - The track's bounds, for a first image.
 * @returns The file input's change handler, and the last error or progress message.
 */
function useImagePicker(bounds: Bounds) {
  // Step 1: the store and a status line.
  const setBackground = useScenarioStore((s) => s.setBackground)
  const [status, setStatus] = useState('')
  // Step 2: read the file, store it, and place it; storage errors are shown in words.
  const onPick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.currentTarget.files?.[0]
    e.currentTarget.value = ''
    if (!file) return
    setStatus('Preparing image…')
    try {
      const picked = await readImageFile(file)
      const assetId = await storeBackgroundImage(picked.dataUrl)
      const old = useScenarioStore.getState().background
      setBackground(old ? { ...old, assetId, aspect: picked.aspect, hidden: false } : startingBackground(assetId, picked, bounds))
      setStatus(old ? '' : 'Drag the handles on the map to line it up, then lock it.')
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'That image could not be added.')
    }
  }
  return { onPick, status }
}

/**
 * Lock, visibility and opacity for an image that is in place.
 *
 * @param props - The background.
 * @param props.background - The current background.
 * @returns The controls.
 */
function BackgroundFields({ background }: { background: SavedBackground }) {
  // One drag of the opacity slider is one undo step.
  const edit = useScenarioStore((s) => s.editBackground)
  return (
    <>
      <SegmentedControl<'locked' | 'unlocked'>
        label="Move, turn and scale"
        value={background.locked ? 'locked' : 'unlocked'}
        onChange={(v) => edit({ locked: v === 'locked' })}
        options={[
          { value: 'unlocked', label: '🔓 Unlocked' },
          { value: 'locked', label: '🔒 Locked' },
        ]}
      />
      <SegmentedControl<'shown' | 'hidden'>
        label="Image"
        value={background.hidden ? 'hidden' : 'shown'}
        onChange={(v) => edit({ hidden: v === 'hidden' })}
        options={[
          { value: 'shown', label: 'Shown' },
          { value: 'hidden', label: 'Hidden' },
        ]}
      />
      <SliderControl label="Opacity" value={Math.round(background.opacity * 100)} onChange={(v) => edit({ opacity: v / 100 }, 'opacity')} min={10} max={100} step={5} unit="%" />
    </>
  )
}

/**
 * The background image section.
 *
 * @param props - The track's bounds.
 * @param props.bounds - Where the track sits, so a new image starts under it.
 * @returns The section.
 */
export function BackgroundSettings({ bounds }: { bounds: Bounds }) {
  // Step 1: the current image and the picker.
  const background = useScenarioStore((s) => s.background)
  const setBackground = useScenarioStore((s) => s.setBackground)
  const input = useRef<HTMLInputElement>(null)
  const { onPick, status } = useImagePicker(bounds)
  // Step 2: add or replace, then the fields and Remove once there is an image.
  return (
    <section className="background-settings" aria-label="Background image">
      <h3 className="control-label">Background image</h3>
      <input ref={input} type="file" accept="image/*" hidden data-testid="background-file" onChange={(e) => void onPick(e)} />
      <div className="background-actions">
        <button type="button" className="background-button" onClick={() => input.current?.click()}>
          {background ? 'Replace image' : 'Add image'}
        </button>
        {background && (
          <button type="button" className="background-button background-remove" onClick={() => setBackground(null)}>
            Remove
          </button>
        )}
      </div>
      {status && (
        <p className="background-status" role="status">
          {status}
        </p>
      )}
      {background && <BackgroundFields background={background} />}
    </section>
  )
}
