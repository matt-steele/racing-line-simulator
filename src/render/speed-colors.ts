/**
 * Colours the racing line by speed (VIZ-5, NFR-8).
 *
 * Slow is rose, through violet and blue, to fast in the app's cyan. Lightness
 * rises steadily from slow to fast, so the scale still reads for colour-blind
 * drivers and in greyscale, and it stays clear of the amber apex handles and the
 * red and white kerbs.
 *
 * @module render/speed-colors
 */
import type { SolverSample } from '@core/solver'

/** Colour stops from slowest to fastest, as RGB triples. */
const STOPS: readonly (readonly [number, number, number])[] = [
  [255, 77, 109],
  [192, 77, 245],
  [106, 125, 255],
  [34, 211, 238],
]

/** Number of distinct colours along the line. Enough to look smooth, few enough to keep the SVG small. */
const BINS = 16

/** Draw every nth solver sample (0.1 m apart), which is plenty at any zoom. */
const STRIDE = 3

/**
 * Colour for a position on the speed scale.
 *
 * @param fraction - 0 for the slowest speed, 1 for the fastest; values outside are clamped.
 * @returns A CSS rgb() colour.
 */
export function speedColor(fraction: number): string {
  // Find the two stops either side and blend them linearly.
  const f = Math.min(1, Math.max(0, Number.isFinite(fraction) ? fraction : 1)) * (STOPS.length - 1)
  const i = Math.min(STOPS.length - 2, Math.floor(f))
  const t = f - i
  const [a, b] = [STOPS[i]!, STOPS[i + 1]!]
  const mix = (k: number) => Math.round(a[k]! + (b[k]! - a[k]!) * t)
  return `rgb(${mix(0)} ${mix(1)} ${mix(2)})`
}

/** The same scale as a CSS gradient, for legends. */
export const SPEED_GRADIENT = `linear-gradient(90deg, ${STOPS.map((_, i) => speedColor(i / (STOPS.length - 1))).join(', ')})`

/** One stretch of line drawn in a single colour. */
export interface SpeedRun {
  /** CSS colour. */
  readonly color: string
  /** SVG path data, in world metres. */
  readonly d: string
}

/**
 * Splits the line into stretches of equal colour, so it draws as a handful of paths.
 *
 * @param samples - Solver samples, start to finish.
 * @param minSpeed - Speed drawn in the slowest colour, m/s.
 * @param maxSpeed - Speed drawn in the fastest colour, m/s.
 * @returns The stretches, in driving order. Each stretch ends where the next begins, so there are no gaps.
 */
export function speedRuns(samples: readonly SolverSample[], minSpeed: number, maxSpeed: number): SpeedRun[] {
  // Step 1: a run with one speed everywhere is drawn all fast.
  const span = maxSpeed - minSpeed
  const binOf = (speed: number) => (span > 1e-6 ? Math.min(BINS - 1, Math.floor(((speed - minSpeed) / span) * BINS)) : BINS - 1)
  const runs: SpeedRun[] = []
  let bin = -1
  let d = ''
  // Step 2: walk every STRIDE-th sample (always ending on the last), starting a new path whenever the colour bin changes.
  const picks = samples.filter((_, i) => i % STRIDE === 0 || i === samples.length - 1)
  for (const p of picks) {
    const point = `${p.x.toFixed(2)} ${p.y.toFixed(2)}`
    const b = binOf(p.speed)
    if (b !== bin) {
      if (d !== '') runs.push({ color: speedColor((bin + 0.5) / BINS), d: `${d} L${point}` })
      d = `M${point}`
      bin = b
    } else d += ` L${point}`
  }
  // Step 3: close the final stretch.
  if (d !== '') runs.push({ color: speedColor((bin + 0.5) / BINS), d })
  return runs
}
