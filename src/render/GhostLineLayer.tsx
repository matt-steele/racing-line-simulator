/**
 * The ghost line (INP-4): where the driver's brake and throttle inputs actually take the car,
 * drawn as a dashed white line over the planned line wherever the two part.
 *
 * @module render/GhostLineLayer
 */
import { useMemo } from 'react'
import type { SolverSample } from '@core/solver'
import type { LayerProps } from './contract'
import { polylinePath } from './paths'

/** Draw every this many solver samples (0.1 m apart), enough for a smooth curve with a small DOM. */
const EVERY = 5

/**
 * The ghost line layer.
 *
 * @param props - Layer props.
 * @param props.data - The ghost run's samples.
 * @param props.pxPerMeter - Current zoom, so the line keeps its on-screen width.
 * @returns A dashed path through the ghost's positions.
 */
export function GhostLineLayer({ data, pxPerMeter }: LayerProps<readonly SolverSample[]>) {
  // Thin out the samples, keeping the last one so the line reaches the end.
  const d = useMemo(() => polylinePath(data.filter((_, i) => i % EVERY === 0 || i === data.length - 1)), [data])
  return <path d={d} className="ghost-line" data-testid="ghost-line" strokeWidth={2.5 / pxPerMeter} strokeDasharray={`${6 / pxPerMeter} ${4 / pxPerMeter}`} />
}
