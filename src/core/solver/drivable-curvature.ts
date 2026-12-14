/**
 * The curvature a car can actually drive along a line (SIM-2; Matt, Dec 14).
 *
 * A line built from many short track pieces has kinks: a metre or two where its curvature spikes,
 * then drops back. Read literally, each kink is a hairpin, and the fastest run brakes hard for
 * every one of them. A driver steers smoothly through a kink, a hand's width off the drawn line,
 * and carries the speed of the corner around it. So each sample's curvature is averaged over the
 * widest stretch, up to {@link MAX_WINDOW_M}, whose smoothed path stays within {@link CUT_M} of
 * the line. A real corner keeps its curvature (averaging a steady arc changes nothing, and an
 * arc's ends allow only a short window); a kink, whose turn is small, is spread over metres.
 *
 * @module core/solver/drivable-curvature
 */

/** How far the smoothed path may stray from the line, metres: a hand's width, well inside a kart's margin. */
export const CUT_M = 0.25

/** Widest stretch any sample's curvature is averaged over, metres. */
export const MAX_WINDOW_M = 20

/** What {@link widest} reads: the curvature, its spacing and window sums. */
interface Smoothing {
  /** Curvature at each sample, 1/m. */
  readonly k: Float64Array
  /** Sample spacing, metres. */
  readonly stepM: number
  /** Sum of curvature over the n samples from a position. */
  readonly sum: (from: number, n: number) => number
  /** Sum of curvature squared over the n samples from a position. */
  readonly sumSq: (from: number, n: number) => number
}

/**
 * One sample's drivable curvature: the mean over the widest window, growing by 40% at a time,
 * whose smoothed path stays within {@link CUT_M} of the line.
 *
 * @param sm - The curvature and its helpers.
 * @param i - The sample.
 * @param last - The last sample a window may reach; Infinity on a closed lap, where windows wrap.
 * @param maxHalf - Widest half-window, samples.
 * @returns The curvature, 1/m.
 */
function widest(sm: Smoothing, i: number, last: number, maxHalf: number): number {
  // The leftover curvature, integrated twice, strays at most its total turn times a quarter of the window,
  // and on average half that. Its total turn is at most the window's length times its spread (root mean square).
  let best = sm.k[i]!
  for (let h = 2; h <= maxHalf; h = Math.ceil(h * 1.4)) {
    const from = Number.isFinite(last) ? Math.max(0, i - h) : i - h
    const n = Math.min(last, i + h) - from + 1
    const mean = sm.sum(from, n) / n
    const spread = Math.sqrt(Math.max(0, sm.sumSq(from, n) / n - mean * mean))
    const length = n * sm.stepM
    if ((spread * length * length) / 8 > CUT_M) break
    best = mean
  }
  return best
}

/**
 * The drivable curvature at every sample of an even grid.
 *
 * @param k - Line curvature at each sample, 1/m; the grid's last sample repeats the first when closed.
 * @param stepM - Sample spacing, metres.
 * @param closed - True for a closed lap: windows wrap past the finish.
 * @returns The smoothed curvature, same length.
 */
export function drivableCurvature(k: Float64Array, stepM: number, closed: boolean): Float64Array {
  // Step 1: prefix sums for window means; a closed lap wraps (its last sample is the first again).
  const count = k.length
  const period = closed ? count - 1 : count
  if (period < 3 || stepM <= 0) return k.slice()
  const index = closed ? (j: number) => ((j % period) + period) % period : (j: number) => Math.min(count - 1, Math.max(0, j))
  const prefix = new Float64Array(3 * period + 1)
  const prefixSq = new Float64Array(3 * period + 1)
  for (let j = 0; j < 3 * period; j++) {
    const v = k[index(j - period)]!
    prefix[j + 1] = prefix[j]! + v
    prefixSq[j + 1] = prefixSq[j]! + v * v
  }
  const sum = (from: number, n: number) => prefix[from + period + n]! - prefix[from + period]!
  const sumSq = (from: number, n: number) => prefixSq[from + period + n]! - prefixSq[from + period]!
  // Step 2: each sample takes the widest window whose average stays within the cut.
  const maxHalf = Math.min(Math.floor(MAX_WINDOW_M / stepM / 2), Math.floor((period - 1) / 2))
  const out = new Float64Array(count)
  for (let i = 0; i < period; i++) out[i] = widest({ k, stepM, sum, sumSq }, i, closed ? Infinity : count - 1, maxHalf)
  if (closed) out[count - 1] = out[0]!
  return out
}
