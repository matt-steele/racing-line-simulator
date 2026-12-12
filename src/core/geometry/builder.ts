/**
 * The default track geometry component: integrates each element's curvature
 * into a continuous centreline with continuous edges (TRK-1 to TRK-5).
 *
 * @module core/geometry/builder
 */
import type { CornerFeature, ElementGeometry, Pose, TrackGeometry, TrackGeometryBuilder } from './contract'
import { computeBounds } from './edges'
import { buildElementTable, type ElementTable } from './element-table'
import { elementCornerFeatures } from './features'
import { resampleTrack, type PlacedTable } from './sampler'
import type { TrackSpec } from './spec'

/** Spacing of the output samples, in metres. */
const SAMPLE_STEP_M = 0.25

/** Where every track starts: the origin, heading east. */
const ORIGIN: Pose = { x: 0, y: 0, heading: 0 }

/**
 * Reads the pose at one end of a table.
 *
 * @param table - The element table.
 * @param index - 0 for the start, `table.steps` for the end.
 * @returns The pose there.
 */
function poseAt(table: ElementTable, index: number): Pose {
  // Copy the three channels into a plain pose.
  return { x: table.x[index]!, y: table.y[index]!, heading: table.heading[index]! }
}

/**
 * Builds the geometry for a whole track.
 *
 * @param spec - The track; it should have at least two elements (TRK-1), but any non-empty list works.
 * @returns The track geometry.
 */
function computeGeometry(spec: TrackSpec): TrackGeometry {
  // Step 1: place each element where the previous one ended, carrying heading and width across the join.
  const placed: PlacedTable[] = []
  const elements: ElementGeometry[] = []
  const corners: CornerFeature[] = []
  let start = ORIGIN
  let startS = 0
  let previousHalfWidth: number | undefined
  spec.elements.forEach((element, index) => {
    const table = buildElementTable(element, start, previousHalfWidth)
    const end = poseAt(table, table.steps)
    placed.push({ table, startS })
    elements.push({ index, id: element.id, kind: element.kind, startS, lengthM: table.lengthM, start, end })
    corners.push(...elementCornerFeatures(element, index, startS, table.lengthM))
    // Step 2: the next element starts exactly at this one's end.
    start = end
    startS += table.lengthM
    previousHalfWidth = table.halfWidth[table.steps]
  })
  // Step 3: resample evenly and measure the bounds.
  const { samples, stepM } = resampleTrack(placed, SAMPLE_STEP_M)
  return { samples, sampleStepM: stepM, elements, corners, totalLengthM: startS, bounds: computeBounds(samples) }
}

/** The default geometry builder. */
export const arcIntegratorGeometry: TrackGeometryBuilder = {
  id: 'geometry/arc-integrator',
  description: 'Integrates each element’s curvature profile into a continuous centreline, sampled every 0.25 m.',
  compute: computeGeometry,
}
