/**
 * Draggable placement points drawn over the map (LINE-3, LINE-4, NFR-2, NFR-5): entry, apex
 * and exit for each corner complex, plus points the user added by tapping the line.
 *
 * Each handle is a 44 px touch target that follows one finger or the mouse. A drag
 * converts the pointer to a track position through the view's projection (VIZ-9), so
 * the handle moves along the track and across its full width. Handles clamp inside
 * the track and between their neighbours; the solver finds the line through them live.
 * Tapping an added point shows a button that removes it.
 *
 * @module ui/LineHandles
 */
import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { trackAt, type TrackGeometry } from '@core/geometry'
import type { LineHandle, RacingLine } from '@core/line'
import { isMultiPointer, screenToTrack, trackToScreen, type Projection } from '@render'
import { useScenarioStore } from '@state'

/** Extra track searched either side of a handle's range while dragging, metres, so a drag never jumps to another leg. */
const SEARCH_SLACK_M = 10

/** Names read out for each handle kind. */
const KIND_NAMES: Readonly<Record<LineHandle['kind'], string>> = { entry: 'Entry', apex: 'Apex', exit: 'Exit', point: 'Added' }

/** A press that moves less than this, in pixels, is a tap rather than a drag. */
const TAP_SLOP_PX = 6

/** Props for the line handles. */
export interface LineHandlesProps {
  /** The track. */
  readonly geometry: TrackGeometry
  /** The racing line, with its handles. */
  readonly line: RacingLine
  /** The view's projection (VIZ-9). */
  readonly projection: Projection
}

/**
 * Pointer position relative to the map, the element the handles are placed in.
 *
 * @param e - The pointer event.
 * @returns Pixels from the map's top-left corner.
 */
function mapPoint(e: ReactPointerEvent<HTMLElement>): { x: number; y: number } {
  // The handle is absolutely positioned inside the map, so its offset parent is the map.
  const map = (e.currentTarget.offsetParent ?? e.currentTarget.parentElement) as HTMLElement
  const rect = map.getBoundingClientRect()
  return { x: e.clientX - rect.left, y: e.clientY - rect.top }
}

/**
 * The edit for a pointer position: clamped along the handle's range and to the track's width.
 *
 * @param props - Geometry and projection.
 * @param handle - The handle being dragged.
 * @param point - Pointer position on the map, pixels.
 * @returns The edit to store, or null when the pointer is over no ground.
 */
function editAt(props: LineHandlesProps, handle: LineHandle, point: { x: number; y: number }) {
  // Step 1: pixel to track position, searching only near this handle's corner.
  const range = { fromS: handle.minTrackS - SEARCH_SLACK_M, toS: handle.maxTrackS + SEARCH_SLACK_M }
  const pos = screenToTrack(props.projection, props.geometry, point, range)
  if (!pos) return null
  // Step 2: keep it between the neighbours and on the track; the line generator applies the car margin.
  const s = Math.min(handle.maxTrackS, Math.max(handle.minTrackS, pos.s))
  const half = trackAt(props.geometry, s).halfWidthM
  return { trackS: s, offsetM: Math.min(half, Math.max(-half, pos.offsetM)) }
}

/**
 * Stores a dragged handle's new place: a default point keeps its move from the default,
 * an added point keeps its absolute place.
 *
 * @param handle - The handle being dragged.
 * @param spot - Its new place on the track.
 * @param spot.trackS - Centreline distance, metres.
 * @param spot.offsetM - Offset from the centreline, metres.
 */
function storeMove(handle: LineHandle, spot: { trackS: number; offsetM: number }) {
  // Added points and default points live in different store fields.
  const store = useScenarioStore.getState()
  if (handle.kind === 'point') store.movePoint({ id: handle.id, ...spot })
  else store.moveHandle(handle.id, { alongM: spot.trackS - handle.defaultTrackS, offsetM: spot.offsetM })
}

/**
 * Pointer handlers that drag a handle, or report a tap when the press barely moved.
 *
 * @param props - The handle plus the shared props.
 * @param onTap - Called when the press was a tap.
 * @returns Pointer handlers for the handle's button.
 */
function useHandleDrag(props: LineHandlesProps & { handle: LineHandle }, onTap: () => void) {
  // Step 1: remember where the press started, to tell a tap from a drag.
  const start = useRef<{ x: number; y: number; moved: boolean } | null>(null)
  return {
    onPointerDown: (e: ReactPointerEvent<HTMLButtonElement>) => {
      e.stopPropagation()
      start.current = { x: e.clientX, y: e.clientY, moved: false }
      try {
        e.currentTarget.setPointerCapture(e.pointerId)
      } catch {
        // Synthetic pointers (tests) cannot be captured; the drag still works while over the button.
      }
    },
    // Step 2: follow the pointer once it leaves the tap slop.
    onPointerMove: (e: ReactPointerEvent<HTMLButtonElement>) => {
      if (!e.currentTarget.hasPointerCapture?.(e.pointerId) && e.buttons === 0) return
      // A second finger on the map turns this into a pinch or twist of the view: let go of the handle.
      if (isMultiPointer()) {
        if (start.current) start.current.moved = true
        return
      }
      const s = start.current
      if (s && !s.moved && Math.hypot(e.clientX - s.x, e.clientY - s.y) < TAP_SLOP_PX) return
      if (s) s.moved = true
      const spot = editAt(props, props.handle, mapPoint(e))
      if (spot) storeMove(props.handle, spot)
    },
    // Step 3: a press that never moved is a tap.
    onPointerUp: (e: ReactPointerEvent<HTMLButtonElement>) => {
      e.stopPropagation()
      if (start.current && !start.current.moved) onTap()
      start.current = null
    },
  }
}

/**
 * One draggable handle. An added point that was tapped also shows its remove button.
 *
 * @param props - The handle plus the shared props.
 * @param props.handle - The handle.
 * @param props.chosen - True when this added point was tapped and shows its remove button.
 * @param props.onTap - Called when the handle is tapped rather than dragged.
 * @returns The handle button, and its remove button when chosen.
 */
function Handle(props: LineHandlesProps & { handle: LineHandle; chosen: boolean; onTap: () => void }) {
  // Step 1: where it sits on screen, and its drag.
  const { handle } = props
  const removePoint = useScenarioStore((s) => s.removePoint)
  const at = trackToScreen(props.projection, props.geometry, { s: handle.trackS, offsetM: handle.offsetM })
  const drag = useHandleDrag(props, props.onTap)
  const where = handle.kind === 'point' ? 'on the line' : `corner ${handle.cornerIndex + 1}`
  // Step 2: the handle, plus a remove button beside a chosen added point.
  return (
    <>
      <button
        type="button"
        className={`line-handle line-handle-${handle.kind}${handle.edited ? ' line-handle-edited' : ''}`}
        data-testid={`drag-${handle.id}`}
        aria-label={`${KIND_NAMES[handle.kind]} point, ${where}`}
        style={{ left: `${at.x}px`, top: `${at.y}px` }}
        {...drag}
      >
        <span aria-hidden="true" />
      </button>
      {props.chosen && (
        <button type="button" className="line-point-remove" aria-label="Remove point" style={{ left: `${at.x + 34}px`, top: `${at.y - 34}px` }} onClick={() => removePoint(handle.id)}>
          ×
        </button>
      )}
    </>
  )
}

/**
 * The line handles. Handles beyond the track's ends are not shown.
 *
 * @param props - See {@link LineHandlesProps}.
 * @param props.geometry - The track.
 * @param props.line - The racing line.
 * @param props.projection - The view's projection.
 * @returns One draggable button per handle on the track, and a remove button for a tapped added point.
 */
export function LineHandles(props: LineHandlesProps) {
  // Step 1: only handles on the track can be dragged.
  const visible = props.line.handles.filter((h) => h.trackS >= 0 && h.trackS <= props.geometry.totalLengthM)
  // Step 2: tapping an added point toggles its remove button; tapping any other handle hides it.
  const [chosenId, setChosenId] = useState<string | null>(null)
  const tapped = (h: LineHandle) => setChosenId(h.kind === 'point' && chosenId !== h.id ? h.id : null)
  return (
    <>
      {visible.map((h) => (
        <Handle key={h.id} {...props} handle={h} chosen={chosenId === h.id} onTap={() => tapped(h)} />
      ))}
    </>
  )
}
