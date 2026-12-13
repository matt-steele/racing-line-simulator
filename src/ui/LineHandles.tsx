/**
 * Draggable entry, apex and exit handles drawn over the map (LINE-3, LINE-4, NFR-2, NFR-5).
 *
 * Each handle is a 44 px touch target that follows one finger or the mouse. A drag
 * converts the pointer to a track position through the view's projection (VIZ-9), so
 * the handle moves along the track and across its full width. Handles clamp inside
 * the track and between their neighbours; the line bends through them live.
 *
 * @module ui/LineHandles
 */
import type { PointerEvent as ReactPointerEvent } from 'react'
import { trackAt, type TrackGeometry } from '@core/geometry'
import type { LineHandle, RacingLine } from '@core/line'
import { screenToTrack, trackToScreen, type Projection } from '@render'
import { useScenarioStore } from '@state'

/** Extra track searched either side of a handle's range while dragging, metres, so a drag never jumps to another leg. */
const SEARCH_SLACK_M = 10

/** Names read out for each handle kind. */
const KIND_NAMES: Readonly<Record<LineHandle['kind'], string>> = { entry: 'Entry', apex: 'Apex', exit: 'Exit' }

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
  return { alongM: s - handle.defaultTrackS, offsetM: Math.min(half, Math.max(-half, pos.offsetM)) }
}

/**
 * One draggable handle.
 *
 * @param props - The handle plus the shared props.
 * @param props.handle - The handle.
 * @returns The handle button.
 */
function Handle(props: LineHandlesProps & { handle: LineHandle }) {
  // Step 1: where it sits on screen.
  const { handle } = props
  const moveHandle = useScenarioStore((s) => s.moveHandle)
  const at = trackToScreen(props.projection, props.geometry, { s: handle.trackS, offsetM: handle.offsetM })
  // Step 2: capture the pointer on press so the drag keeps going outside the button, then follow it.
  const onPointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.stopPropagation()
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      // Synthetic pointers (tests) cannot be captured; the drag still works while over the button.
    }
  }
  const onPointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!e.currentTarget.hasPointerCapture?.(e.pointerId) && e.buttons === 0) return
    const edit = editAt(props, handle, mapPoint(e))
    if (edit) moveHandle(handle.id, edit)
  }
  return (
    <button
      type="button"
      className={`line-handle line-handle-${handle.kind}${handle.edited ? ' line-handle-edited' : ''}`}
      data-testid={`drag-${handle.id}`}
      aria-label={`${KIND_NAMES[handle.kind]} handle, corner ${handle.cornerIndex + 1}`}
      style={{ left: `${at.x}px`, top: `${at.y}px` }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
    >
      <span aria-hidden="true" />
    </button>
  )
}

/**
 * The line handles. Handles beyond the track's ends are not shown.
 *
 * @param props - See {@link LineHandlesProps}.
 * @param props.geometry - The track.
 * @param props.line - The racing line.
 * @param props.projection - The view's projection.
 * @returns One draggable button per handle on the track.
 */
export function LineHandles(props: LineHandlesProps) {
  // Only handles on the track can be dragged.
  const visible = props.line.handles.filter((h) => h.trackS >= 0 && h.trackS <= props.geometry.totalLengthM)
  return (
    <>
      {visible.map((h) => (
        <Handle key={h.id} {...props} handle={h} />
      ))}
    </>
  )
}
