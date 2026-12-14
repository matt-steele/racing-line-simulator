/**
 * Rows for a closed circuit (TRK-12). The line on a circuit has no ends: it must meet
 * itself smoothly at the start and finish. Rather than a separate periodic solver, the
 * rows are extended past both ends with copies from the other end of the lap, solved
 * and sampled as an open line, and the middle lap is kept. The copies are long enough
 * that the ends of the extended line have no pull on the lap in the middle.
 *
 * @module core/line/loop-rows
 */
import type { LineRows } from './line-sampler'

/** Longest extension past each end, in rows (metres at the 1 m row step). */
export const LOOP_PAD_ROWS = 150

/**
 * The row of the lap an extended index stands for.
 *
 * @param e - Index into the extended rows.
 * @param pad - Rows added before the lap.
 * @param period - Rows in one lap: the row count minus one, as the last row repeats the first.
 * @returns The lap row, 0 to period - 1.
 */
export function lapRow(e: number, pad: number, period: number): number {
  // Shift back by the pad, then wrap into one lap.
  return (((e - pad) % period) + period) % period
}

/**
 * How many rows to add each side: at most {@link LOOP_PAD_ROWS}, and never more than a lap.
 *
 * @param rowCount - Rows in the lap, the last repeating the first.
 * @returns The pad, in rows.
 */
export function loopPad(rowCount: number): number {
  // A short lap is copied whole on each side.
  return Math.min(LOOP_PAD_ROWS, rowCount - 1)
}

/**
 * Any per-row values extended with wrapped copies.
 *
 * @param values - One value per lap row, the last repeating the first.
 * @param pad - Rows to add each side.
 * @returns The extended values.
 */
export function wrapValues(values: ArrayLike<number>, pad: number): Float64Array {
  // Every extended row reads its lap row.
  const period = values.length - 1
  return Float64Array.from({ length: period + 2 * pad + 1 }, (_, e) => values[lapRow(e, pad, period)]!)
}

/**
 * The lap's rows extended past both ends, with centreline distances running on below 0 and past the lap.
 *
 * @param rows - The lap's rows; the last row repeats the first.
 * @param pad - Rows to add each side.
 * @returns The extended rows.
 */
export function extendRows(rows: LineRows, pad: number): LineRows {
  // Positions and offsets repeat; distances count on, a lap less before the start and a lap more after the finish.
  const period = rows.trackS.length - 1
  const lap = rows.trackS[period]!
  const trackS = Float64Array.from({ length: period + 2 * pad + 1 }, (_, e) => rows.trackS[lapRow(e, pad, period)]! + Math.floor((e - pad) / period) * lap)
  return { x: wrapValues(rows.x, pad), y: wrapValues(rows.y, pad), offset: wrapValues(rows.offset, pad), trackS }
}

/**
 * Copies the middle lap of extended values back into the lap's rows, the last row repeating the first exactly.
 *
 * @param extended - The extended values.
 * @param pad - Rows that were added each side.
 * @param target - The lap's values to overwrite.
 */
export function keepMiddleLap(extended: Float64Array, pad: number, target: Float64Array): void {
  // Row j of the lap is extended row j + pad; the closing row copies the opening one.
  const period = target.length - 1
  for (let j = 0; j < period; j++) target[j] = extended[j + pad]!
  target[period] = target[0]!
}
