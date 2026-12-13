/**
 * Solves a symmetric five-band (pentadiagonal) linear system, as used by the minimum-curvature line.
 *
 * @module core/line/banded-solve
 */

/** A symmetric matrix with nonzeros only on the main diagonal and the two diagonals above it (mirrored below). */
export interface Pentadiagonal {
  /** Main diagonal, A[i][i]. */
  readonly d0: Float64Array
  /** First upper diagonal, A[i][i+1] (last entry unused). */
  readonly d1: Float64Array
  /** Second upper diagonal, A[i][i+2] (last two entries unused). */
  readonly d2: Float64Array
}

/**
 * Makes an all-zero pentadiagonal matrix.
 *
 * @param n - Number of rows.
 * @returns The zero matrix.
 */
export const zeroPentadiagonal = (n: number): Pentadiagonal => ({ d0: new Float64Array(n), d1: new Float64Array(n), d2: new Float64Array(n) })

/**
 * Solves A x = b for a symmetric positive definite pentadiagonal A, by LDLᵀ factorisation.
 *
 * Runs in linear time, so it is cheap enough to call many times per frame.
 *
 * @param a - The matrix.
 * @param b - Right-hand side.
 * @returns The solution x.
 */
export function solvePentadiagonal(a: Pentadiagonal, b: Float64Array): Float64Array {
  const n = b.length
  const D = new Float64Array(n)
  const l1 = new Float64Array(n)
  const l2 = new Float64Array(n)
  const z = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    // Step 1: factor row i. l2 and l1 are the multipliers two and one rows back.
    l2[i] = i >= 2 ? a.d2[i - 2]! / D[i - 2]! : 0
    l1[i] = i >= 1 ? (a.d1[i - 1]! - (i >= 2 ? l2[i]! * D[i - 2]! * l1[i - 1]! : 0)) / D[i - 1]! : 0
    D[i] = a.d0[i]! - l1[i]! * l1[i]! * (i >= 1 ? D[i - 1]! : 0) - l2[i]! * l2[i]! * (i >= 2 ? D[i - 2]! : 0)
    // Step 2: forward substitution through L.
    z[i] = b[i]! - l1[i]! * (i >= 1 ? z[i - 1]! : 0) - l2[i]! * (i >= 2 ? z[i - 2]! : 0)
  }
  // Step 3: divide by D, then back substitution through Lᵀ.
  const x = new Float64Array(n)
  for (let i = n - 1; i >= 0; i--) {
    x[i] = z[i]! / D[i]! - (i + 1 < n ? l1[i + 1]! * x[i + 1]! : 0) - (i + 2 < n ? l2[i + 2]! * x[i + 2]! : 0)
  }
  return x
}
