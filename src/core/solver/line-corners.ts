/**
 * The corners of the track as the racing line takes them, for the default inputs (INP-5).
 *
 * The line already knows its corners: each complex (a corner, or corners joined by a short
 * straight) has a turn-in, one or more apexes and a track-out. Each complex gets the classic
 * inputs (Beckman, The Physics of Racing, parts 4 and 23): one brake ribbon from where the fastest
 * run brakes hardest for it (its biggest braking stretch), then one throttle ribbon squeezing
 * on after braking and reaching full by the track-out. A complex the fastest run takes without
 * braking gets a lift instead, and one it takes flat out gets no inputs at all.
 *
 * @module core/solver/line-corners
 */
import type { RacingLine } from '@core/line'
import type { SolverSample } from './contract'
import { BRAKING, firstWhere, LIFTING, MERGE_GAP_M, type Corner } from './input-features'

/** Braking for a corner may end up to this far before its turn-in, metres; a lift may start there. */
const TURN_IN_LEAD_M = 10

/** One complex along the line, by line distance. */
export interface LineComplex {
  /** Turn-in, metres. */
  readonly entryS: number
  /** First apex, metres. */
  readonly firstApexS: number
  /** Last apex, metres. */
  readonly lastApexS: number
  /** Track-out, metres. */
  readonly exitS: number
}

/**
 * The line distance at a centreline distance.
 *
 * @param line - The racing line.
 * @param trackS - Centreline distance, metres.
 * @returns Line distance, metres, clamped to the line.
 */
function lineSAt(line: RacingLine, trackS: number): number {
  // Binary search on the points' centreline distance, which rises along the line.
  const pts = line.points
  let lo = 0
  let hi = pts.length - 1
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (pts[mid]!.trackS < trackS) lo = mid + 1
    else hi = mid
  }
  return pts[lo]?.s ?? 0
}

/**
 * The line's complexes in driving order, from its handles.
 *
 * @param line - The racing line.
 * @returns Turn-in, apexes and track-out of each complex.
 */
export function lineComplexes(line: RacingLine): LineComplex[] {
  // Group the handles by complex; entry and exit may be missing where the track starts or ends mid-corner.
  const byComplex = new Map<number, number[][]>()
  for (const h of line.handles) {
    if (h.kind === 'point') continue
    const slot = byComplex.get(h.complexIndex) ?? [[], [], []]
    slot[h.kind === 'entry' ? 0 : h.kind === 'apex' ? 1 : 2]!.push(lineSAt(line, h.trackS))
    byComplex.set(h.complexIndex, slot)
  }
  return [...byComplex.entries()]
    .sort((a, b) => a[0] - b[0])
    .flatMap(([, [entries, apexes, exits]]) => {
      if (apexes!.length === 0) return []
      const firstApexS = Math.min(...apexes!)
      const lastApexS = Math.max(...apexes!)
      return [{ entryS: Math.min(firstApexS, ...entries!), firstApexS, lastApexS, exitS: Math.max(lastApexS, ...exits!) }]
    })
}

/**
 * Where a braking stretch ends, bridging pauses shorter than {@link MERGE_GAP_M}.
 *
 * @param samples - The samples.
 * @param from - The stretch's first braking sample.
 * @param limit - Last index allowed.
 * @returns The stretch's last braking sample.
 */
function brakingEnd(samples: readonly SolverSample[], from: number, limit: number): number {
  // Walk on while the braking keeps going (or pauses only briefly).
  let end = from
  for (let i = from; i <= limit; i++) {
    if (samples[i]!.brake > BRAKING) end = i
    else if (samples[i]!.s - samples[end]!.s >= MERGE_GAP_M) break
  }
  return end
}

/**
 * The braking stretch in a range that sheds the most speed.
 *
 * @param samples - The samples.
 * @param from - First index.
 * @param to - Last index.
 * @param endsFrom - Only stretches ending at or after this index count: braking for this corner
 *   runs up to its turn-in; dabs further back, or in the middle of the previous corner, do not.
 * @returns Its first and last braking samples, or null when nothing in the range brakes.
 */
function mainBraking(samples: readonly SolverSample[], from: number, to: number, endsFrom: number): { from: number; to: number } | null {
  // Walk the stretches in turn, keeping the one with the biggest drop in speed among those ending near the turn-in or later.
  let best: { from: number; to: number } | null = null
  let bestDrop = -1
  for (let i = from; i <= to; i++) {
    if (samples[i]!.brake <= BRAKING) continue
    const end = brakingEnd(samples, i, to)
    const drop = samples[i]!.speed - samples[end]!.speed
    if (end >= endsFrom && drop > bestDrop) [best, bestDrop] = [{ from: i, to: end }, drop]
    i = end
  }
  return best
}

/**
 * One complex's corner in the fastest run, or null when the fastest run takes it flat out.
 *
 * @param samples - The fastest run's samples.
 * @param at - Sample indices: the previous complex's last apex, this one's apexes and track-out.
 * @param at.prev - The previous complex's last apex, or the start.
 * @param at.entry - A little before its turn-in ({@link TURN_IN_LEAD_M}).
 * @param at.firstApex - This complex's first apex.
 * @param at.lastApex - This complex's last apex.
 * @param at.exit - Its track-out, kept short of the next complex's first apex.
 * @returns The corner.
 */
function complexCorner(samples: readonly SolverSample[], at: { prev: number; entry: number; firstApex: number; lastApex: number; exit: number }): Corner | null {
  // Step 1: the throttle is full by the track-out.
  const full = Math.max(at.lastApex, at.exit)
  // Step 2: its braking zone is the braking stretch that sheds the most speed; other dabs are left out.
  const zone = mainBraking(samples, at.prev, at.lastApex, at.entry)
  if (zone) return { from: zone.from, brakeTo: zone.to, apex: at.firstApex, full }
  // Step 3: no braking; a lift if the throttle comes off, else nothing to do.
  const lift = firstWhere(samples, { from: Math.max(at.prev, at.entry), to: at.lastApex + 1 }, (_, p) => p.throttle < LIFTING)
  return lift <= at.lastApex ? { from: lift, apex: at.firstApex, full } : null
}

/**
 * The corners of the fastest run, one per complex of the line.
 *
 * @param samples - The fastest run's samples, on the line's grid.
 * @param complexes - The line's complexes, from {@link lineComplexes}.
 * @returns The corners the driver brakes or lifts for, in driving order.
 */
export function cornersFromLine(samples: readonly SolverSample[], complexes: readonly LineComplex[]): Corner[] {
  // Index each complex's points on the grid, then read its corner.
  const last = samples.length - 1
  const index = (s: number) => Math.min(last, firstWhere(samples, { from: 0, to: last }, (_, p) => p.s >= s - 1e-9))
  const corners = complexes.flatMap((c, k) => {
    const prev = k === 0 ? 0 : index(complexes[k - 1]!.lastApexS)
    const firstApex = index(c.firstApexS)
    const lastApex = index(c.lastApexS)
    const nextApex = complexes[k + 1] ? index(complexes[k + 1]!.firstApexS) - 1 : last
    const exit = Math.max(lastApex, Math.min(index(c.exitS), nextApex))
    const entry = Math.max(prev, index(c.entryS - TURN_IN_LEAD_M))
    return complexCorner(samples, { prev, entry, firstApex, lastApex, exit }) ?? []
  })
  // The throttle is full before the next corner's braking starts.
  return corners.map((c, k) => {
    const next = corners[k + 1]
    return next && c.full >= next.from ? { ...c, full: Math.max(c.brakeTo ?? c.from, c.apex, next.from - 1) } : c
  })
}
