/**
 * Draws red and white kerbs where the racing line comes close to the edge (VIZ-6).
 *
 * @module render/KerbLayer
 */
import { useMemo } from 'react'
import type { TrackGeometry } from '@core/geometry'
import type { RacingLine } from '@core/line'
import type { LayerProps } from './contract'
import { kerbSpans } from './kerbs'
import { edgePath } from './paths'

/** Length of each red or white stripe, metres: the entry and exit kerbs' original stripe, now standard on every kerb. */
const STRIPE_M = 1.4

/** What the kerb layer draws from. */
export interface KerbLayerData {
  /** The track. */
  readonly geometry: TrackGeometry
  /** The racing line, which decides where kerbs go. */
  readonly line: RacingLine
}

/**
 * The kerb layer.
 *
 * @param props - Layer props.
 * @param props.data - Track and line.
 * @returns The kerb paths: a white base with red dashes on top.
 */
export function KerbLayer({ data }: LayerProps<KerbLayerData>) {
  // Step 1: place kerbs only when the track or line changes.
  const spans = useMemo(() => kerbSpans(data.geometry, data.line), [data.geometry, data.line])
  // Step 2: each kerb starts at the edge and extends off the track (a negative inset); stripes are all one size.
  return (
    <g className="kerbs" data-testid="kerbs">
      {spans.map((k) => {
        const d = edgePath(data.geometry, k.side, { fromS: k.fromS, toS: k.toS }, -k.reachM / 2)
        return (
          <g key={`${k.side}-${k.fromS.toFixed(2)}`} data-kerb-reach={k.reachM}>
            <path d={d} className="kerb-base" strokeWidth={k.reachM} />
            <path d={d} className="kerb-stripe" strokeWidth={k.reachM} strokeDasharray={`${STRIPE_M} ${STRIPE_M}`} />
          </g>
        )
      })}
    </g>
  )
}
