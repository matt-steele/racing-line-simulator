/**
 * Minimum-curvature line over a stretch of track, kept inside the usable width (LINE-1, TRK-5).
 *
 * Each row j sits on the centreline at C_j with left normal n_j, and the line passes
 * through P_j = C_j + o_j n_j. The line's bend at row j is close to its second
 * difference P_(j-1) − 2 P_j + P_(j+1), which is linear in the offsets o. Summing its
 * square gives a quadratic with a five-band matrix, solved exactly with the usable
 * width as bounds by an active-set loop.
 *
 * @module core/line/min-curvature
 */
import { solvePentadiagonal, zeroPentadiagonal, type Pentadiagonal } from './banded-solve'

/** The stretch to optimise, in flat arrays, one entry per row. */
export interface CurvatureProblem {
  /** Centreline east positions, metres. */
  readonly cx: Float64Array
  /** Centreline north positions, metres. */
  readonly cy: Float64Array
  /** Left normal, east part. */
  readonly nx: Float64Array
  /** Left normal, north part. */
  readonly ny: Float64Array
  /** Largest allowed offset either way, metres. */
  readonly bound: Float64Array
  /** Starting offsets, metres. The first two and last two rows stay exactly as given. */
  readonly start: Float64Array
}

/** Most active-set rounds before settling for the current answer. */
const MAX_ROUNDS = 60

/** Tiny diagonal weight that keeps the system strictly positive definite. */
const RIDGE = 1e-9

/**
 * Builds the five-band matrix H and vector g of the curvature quadratic ½ oᵀ H o + gᵀ o.
 *
 * @param p - The problem.
 * @returns H and g.
 */
function assemble(p: CurvatureProblem): { h: Pentadiagonal; g: Float64Array } {
  const n = p.cx.length
  const h = zeroPentadiagonal(n)
  const g = new Float64Array(n)
  for (let j = 1; j < n - 1; j++) {
    // Step 1: the bend at row j is c + Σ w_k o_k over rows j−1, j, j+1, with vector weights w.
    const cx = p.cx[j - 1]! - 2 * p.cx[j]! + p.cx[j + 1]!
    const cy = p.cy[j - 1]! - 2 * p.cy[j]! + p.cy[j + 1]!
    const rows = [j - 1, j, j + 1]
    const wx = [p.nx[j - 1]!, -2 * p.nx[j]!, p.nx[j + 1]!]
    const wy = [p.ny[j - 1]!, -2 * p.ny[j]!, p.ny[j + 1]!]
    // Step 2: add every pairwise dot product to H, and the dot with c to g.
    for (let a = 0; a < 3; a++) {
      g[rows[a]!]! += wx[a]! * cx + wy[a]! * cy
      for (let b = a; b < 3; b++) {
        const v = wx[a]! * wx[b]! + wy[a]! * wy[b]!
        const band = b - a === 0 ? h.d0 : b - a === 1 ? h.d1 : h.d2
        band[rows[a]!]! += v
      }
    }
  }
  return { h, g }
}

/**
 * Value of entry (i, k) of a pentadiagonal matrix.
 *
 * @param h - The matrix.
 * @param i - Row.
 * @param k - Column.
 * @returns The entry (0 outside the bands).
 */
function entry(h: Pentadiagonal, i: number, k: number): number {
  // The matrix is symmetric, so look up the upper triangle.
  const lo = Math.min(i, k)
  const gap = Math.abs(i - k)
  return gap === 0 ? h.d0[lo]! : gap === 1 ? h.d1[lo]! : gap === 2 ? h.d2[lo]! : 0
}

/**
 * Solves the quadratic with some rows held at fixed values.
 *
 * @param h - The matrix H.
 * @param g - The vector g.
 * @param fixed - Fixed value per row, or NaN for a free row.
 * @returns The offsets.
 */
function solveWithFixed(h: Pentadiagonal, g: Float64Array, fixed: Float64Array): Float64Array {
  // Fixed rows become identity rows; their known values move to the right-hand side of free rows.
  const n = g.length
  const m = zeroPentadiagonal(n)
  const rhs = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    if (!Number.isNaN(fixed[i]!)) {
      m.d0[i] = 1
      rhs[i] = fixed[i]!
      continue
    }
    m.d0[i] = h.d0[i]! + RIDGE
    if (i + 1 < n && Number.isNaN(fixed[i + 1]!)) m.d1[i] = h.d1[i]!
    if (i + 2 < n && Number.isNaN(fixed[i + 2]!)) m.d2[i] = h.d2[i]!
    rhs[i] = -g[i]!
    for (let k = Math.max(0, i - 2); k <= Math.min(n - 1, i + 2); k++) {
      if (k !== i && !Number.isNaN(fixed[k]!)) rhs[i]! -= entry(h, i, k) * fixed[k]!
    }
  }
  return solvePentadiagonal(m, rhs)
}

/**
 * One active-set round: pins rows that broke a bound, and frees one pinned row that wants to move inward.
 *
 * @param p - The problem.
 * @param fixed - Fixed values (NaN = free), updated in place.
 * @param x - Current solution.
 * @param grad - Gradient H x + g at the solution.
 * @returns True when nothing changed (the answer is optimal).
 */
function updateActiveSet(p: CurvatureProblem, fixed: Float64Array, x: Float64Array, grad: Float64Array): boolean {
  // Step 1: pin every free row past its bound at that bound.
  const n = x.length
  let changed = false
  for (let i = 2; i < n - 2; i++) {
    if (Number.isNaN(fixed[i]!) && Math.abs(x[i]!) > p.bound[i]! + 1e-9) {
      fixed[i] = Math.sign(x[i]!) * p.bound[i]!
      changed = true
    }
  }
  if (changed) return false
  // Step 2: otherwise free the pinned row whose gradient pushes back inward the hardest.
  let worst = -1
  let worstPush = 1e-12
  for (let i = 2; i < n - 2; i++) {
    if (Number.isNaN(fixed[i]!)) continue
    const push = fixed[i]! > 0 ? grad[i]! : -grad[i]!
    if (push > worstPush) [worst, worstPush] = [i, push]
  }
  if (worst < 0) return true
  fixed[worst] = Number.NaN
  return false
}

/**
 * Finds the offsets with the least total bend, inside the bounds, with both ends held.
 *
 * @param p - The problem (at least five rows).
 * @returns Optimal offsets, metres.
 */
export function minimumCurvatureOffsets(p: CurvatureProblem): Float64Array {
  // Step 1: build the quadratic and hold the two end rows at each side.
  const n = p.cx.length
  const { h, g } = assemble(p)
  const fixed = new Float64Array(n).fill(Number.NaN)
  for (const i of [0, 1, n - 2, n - 1]) fixed[i] = p.start[i]!
  // Step 2: solve, adjust which rows sit on a bound, and repeat until stable.
  let x = solveWithFixed(h, g, fixed)
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const grad = Float64Array.from(x, (_, i) => g[i]! + [-2, -1, 0, 1, 2].reduce((sum, d) => sum + (i + d >= 0 && i + d < n ? entry(h, i, i + d) * x[i + d]! : 0), 0))
    if (updateActiveSet(p, fixed, x, grad)) break
    x = solveWithFixed(h, g, fixed)
  }
  // Step 3: clip any last tiny overshoot so the line never breaks its margin.
  return x.map((o, i) => Math.max(-p.bound[i]!, Math.min(p.bound[i]!, o)))
}
