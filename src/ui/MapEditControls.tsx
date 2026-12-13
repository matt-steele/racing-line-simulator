/**
 * Editing buttons drawn over the track map in track editor mode (PREF-6):
 * a + at the open end of the track and another before its start, each offering
 * Straight, Corner or Chicane (the start one builds backwards), and a red X beside the selected element that deletes it.
 *
 * @module ui/MapEditControls
 */
import { useRef, useState } from 'react'
import type { TrackElementKind, TrackGeometry } from '@core/geometry'
import type { Projection } from '@render'
import { MIN_ELEMENTS, useScenarioStore } from '@state'
import { KIND_LABELS } from './describe'
import { addAnchor, deleteAnchor, startAddAnchor } from './map-anchors'

/** Gap kept between a map button's centre and the edge of the map, in pixels. */
const EDGE_MARGIN_PX = 28

/**
 * Inline position for a map button, kept inside the map so it can always be tapped.
 *
 * @param at - The button's ideal centre, in pixels from the map's top-left.
 * @param at.x - Pixels from the left.
 * @param at.y - Pixels from the top.
 * @returns Left and top values that clamp the centre to the visible map.
 */
function clampedPosition(at: { x: number; y: number }) {
  // CSS clamp() needs no measuring: the map's own size is 100%.
  const clamp = (px: number) => `clamp(${EDGE_MARGIN_PX}px, ${px}px, calc(100% - ${EDGE_MARGIN_PX}px))`
  return { left: clamp(at.x), top: clamp(at.y) }
}

/** Which way the add menu opens from the + so it stays on the map. */
interface MenuPlacement {
  /** True to open above the button, when it sits in the lower half of the map. */
  readonly up: boolean
  /** Horizontal alignment: towards the middle of the map. */
  readonly align: 'left' | 'centre' | 'right'
}

/**
 * Picks where the add menu opens, towards the middle of the map.
 *
 * @param button - The + button's wrapper, positioned inside the map.
 * @returns The placement; centred and below when the map cannot be measured.
 */
function placeMenu(button: HTMLElement | null): MenuPlacement {
  // Step 1: compare the button's centre with the map's size.
  const map = button?.offsetParent as HTMLElement | null
  if (!button || !map || map.clientWidth === 0) return { up: false, align: 'centre' }
  const x = button.offsetLeft / map.clientWidth
  // Step 2: open up from the lower half; align away from a nearby side edge.
  return { up: button.offsetTop > map.clientHeight / 2, align: x > 0.65 ? 'right' : x < 0.35 ? 'left' : 'centre' }
}

/** Kinds offered by the + button, in order. */
const ADD_KINDS: readonly TrackElementKind[] = ['straight', 'corner', 'chicane']

/** Props for the map editing controls. */
export interface MapEditControlsProps {
  /** The track. */
  readonly geometry: TrackGeometry
  /** The view's projection, so the buttons follow the track (VIZ-9). */
  readonly projection: Projection
}

/** Which end of the track a + button adds at. */
type TrackEnd = 'start' | 'end'

/** Per end: where the + sits, what it does and what it is called. */
const ENDS = {
  end: { anchor: addAnchor, label: 'Add element', testId: 'add-end' },
  start: { anchor: startAddAnchor, label: 'Add before start', testId: 'add-start' },
} as const

/**
 * A + button and its menu of element kinds, at one end of the track.
 *
 * @param props - Track, projection and which end.
 * @param props.geometry - The track.
 * @param props.projection - The view's projection.
 * @param props.end - Which end it adds at; the start builds backwards.
 * @returns The button, and the menu while it is open.
 */
function AddButton({ geometry, projection, end }: MapEditControlsProps & { end: TrackEnd }) {
  // Step 1: the menu opens on tap and closes when a kind is chosen or focus leaves.
  const [open, setOpen] = useState(false)
  const [placement, setPlacement] = useState<MenuPlacement>({ up: false, align: 'centre' })
  const wrapper = useRef<HTMLDivElement>(null)
  const addElement = useScenarioStore((s) => (end === 'start' ? s.prependElement : s.addElement))
  const { anchor, label, testId } = ENDS[end]
  const at = anchor(geometry, projection)
  const choose = (kind: TrackElementKind) => {
    addElement(kind)
    setOpen(false)
  }
  const toggle = () => {
    setPlacement(placeMenu(wrapper.current))
    setOpen(!open)
  }
  // Step 2: the anchor is the button's centre; CSS centres the button on it.
  return (
    <div ref={wrapper} className="map-add" style={clampedPosition(at)} onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <button type="button" className="map-button map-add-button" data-testid={testId} aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={toggle}>
        <span aria-hidden="true">+</span>
      </button>
      {open && (
        <ul className={`map-add-menu map-add-menu-${placement.up ? 'up' : 'down'} map-add-menu-${placement.align}`} role="menu" aria-label={label}>
          {ADD_KINDS.map((kind) => (
            <li key={kind} role="none">
              <button type="button" role="menuitem" onClick={() => choose(kind)}>
                {KIND_LABELS[kind]}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/**
 * The map editing controls.
 *
 * @param props - See {@link MapEditControlsProps}.
 * @param props.geometry - The track.
 * @param props.projection - The view's projection.
 * @returns The two + buttons, and the red X when an element is selected and the track has more than the minimum.
 */
export function MapEditControls({ geometry, projection }: MapEditControlsProps) {
  // Step 1: find the selected element.
  const elements = useScenarioStore((s) => s.track.elements)
  const selectedId = useScenarioStore((s) => s.selectedId)
  const removeElement = useScenarioStore((s) => s.removeElement)
  const index = elements.findIndex((e) => e.id === selectedId)
  // Step 2: the X shows only when deleting would leave at least the minimum.
  const at = elements.length > MIN_ELEMENTS && selectedId ? deleteAnchor(geometry, projection, index) : null
  return (
    <>
      <AddButton geometry={geometry} projection={projection} end="start" />
      <AddButton geometry={geometry} projection={projection} end="end" />
      {at && selectedId && (
        <button type="button" className="map-delete" style={clampedPosition(at)} aria-label={`Delete element ${index + 1}`} onClick={() => removeElement(selectedId)}>
          <span aria-hidden="true">✕</span>
        </button>
      )}
    </>
  )
}
