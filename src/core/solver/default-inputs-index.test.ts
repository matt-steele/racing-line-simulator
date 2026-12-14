// Matt, Dec 14: the app went blank on his closed track because a throttle ribbon's end search read a
// sample one past the end of the lap. Dividing a sample's distance by the step came out a hair above
// the whole number, and rounding that up pointed past the last sample.
import { describe, expect, it } from 'vitest'
import { firstIndexFrom } from './default-inputs'

/**
 * A line length whose last sample, divided by the step, comes out above its index: the case that crashed.
 *
 * @returns The sample count and step, as the solver grid makes them.
 */
function roundingUpLap(): { count: number; stepM: number } {
  // The grid spaces samples length / count apart, no more than 0.1 m (as resampleLine does).
  for (let mm = 300_000; ; mm++) {
    const lengthM = mm / 1000
    const count = Math.ceil(lengthM / 0.1)
    const stepM = lengthM / count
    if (Math.ceil((count * stepM) / stepM) > count) return { count, stepM }
  }
}

describe('first throttle end sample (Matt, Dec 14)', () => {
  it('never points past the last sample when a ribbon starts on it', () => {
    const { count, stepM } = roundingUpLap()
    // The old sum pointed one past the end; the samples run 0 to count.
    expect(Math.ceil((count * stepM) / stepM)).toBe(count + 1)
    expect(firstIndexFrom(count * stepM, stepM, { fromIndex: count - 40, toIndex: count })).toBe(count)
  })

  it('takes the next whole sample, kept within the ribbon', () => {
    expect(firstIndexFrom(10.05, 0.1, { fromIndex: 0, toIndex: 500 })).toBe(101)
    expect(firstIndexFrom(10, 0.1, { fromIndex: 0, toIndex: 500 })).toBe(100)
    expect(firstIndexFrom(1, 0.1, { fromIndex: 50, toIndex: 500 })).toBe(50)
    expect(firstIndexFrom(99, 0.1, { fromIndex: 50, toIndex: 500 })).toBe(500)
  })
})
