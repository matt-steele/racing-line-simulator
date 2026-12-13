// Hand-built racing lines and test cars for known-answer solver tests (SIM-1).
import { NEUTRAL_SURFACE, sampledGeometry, type TrackGeometry, type TrackSample } from '@core/geometry'
import type { LinePoint, RacingLine } from '@core/line'
import type { SolverInput } from '@core/solver'
import { getVehiclePreset, type VehicleParams } from '@core/vehicle'

/** One stretch of a hand-built line: a length with a constant curvature. */
export interface Piece {
  /** Length in metres. */
  readonly lengthM: number
  /** Curvature in 1/m (0 for straight, 1/R for a left arc, -1/R for a right arc). */
  readonly curvature: number
}

/** Builds a line from pieces of constant curvature, sampled every `stepM` metres. */
export const pieceLine = (pieces: readonly Piece[], stepM = 0.25): RacingLine => {
  const points: LinePoint[] = []
  let x = 0
  let y = 0
  let heading = 0
  let s = 0
  const push = (curvature: number) => points.push({ s, x, y, heading, curvature, trackS: s, offsetM: 0 })
  push(pieces[0]?.curvature ?? 0)
  for (const piece of pieces) {
    const steps = Math.max(1, Math.round(piece.lengthM / stepM))
    const ds = piece.lengthM / steps
    for (let i = 0; i < steps; i++) {
      // Exact arc step: move along the chord at the mid heading.
      const mid = heading + (piece.curvature * ds) / 2
      x += Math.cos(mid) * ds
      y += Math.sin(mid) * ds
      heading += piece.curvature * ds
      s += ds
      push(piece.curvature)
    }
  }
  return { points, lengthM: s, handles: [] }
}

/** The kart baseline with any fields overridden. */
export const testCar = (extra: Partial<VehicleParams> = {}): VehicleParams => ({ ...getVehiclePreset('kart'), ...extra })

/** Track conditions to lay under a hand-built line; anything left out stays neutral. */
export type SurfaceAt = (s: number) => Partial<Pick<TrackSample, 'slopeRad' | 'crossSlope' | 'verticalCurvature' | 'gripFactor'>>

/** A 10 m wide sampled track whose centreline is the line itself, with optional conditions (SIM-6, NFR-14). */
export const trackUnder = (line: RacingLine, surface: SurfaceAt = () => ({})): TrackGeometry =>
  sampledGeometry.compute({
    samples: line.points.map((p) => ({ s: p.s, x: p.x, y: p.y, heading: p.heading, curvature: p.curvature, halfWidthM: 5, ...NEUTRAL_SURFACE, ...surface(p.s) })),
  })

/** Solver input for a hand-built line on a flat, neutral track, flying start. */
export const pieceInput = (line: RacingLine, vehicle: VehicleParams = testCar(), surface?: SurfaceAt): SolverInput => ({
  line,
  track: trackUnder(line, surface),
  vehicle,
  boundary: 'flyingStartFreeFinish',
})
