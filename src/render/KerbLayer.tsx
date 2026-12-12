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
  // Step 2: each kerb hugs its edge; stripes are about a kerb width long.
  return (
    <g className="kerbs" data-testid="kerbs">
      {spans.map((k) => {
        const d = edgePath(data.geometry, k.side, { fromS: k.fromS, toS: k.toS }, k.widthM / 2)
        const dash = `${k.widthM} ${k.widthM}`
        return (
          <g key={`${k.side}-${k.fromS.toFixed(2)}`} data-kerb-width={k.widthM}>
            <path d={d} className="kerb-base" strokeWidth={k.widthM} />
            <path d={d} className="kerb-stripe" strokeWidth={k.widthM} strokeDasharray={dash} />
          </g>
        )
      })}
    </g>
  )
}
