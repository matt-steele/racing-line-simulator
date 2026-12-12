// Swipe selection picks the card nearest the strip's centre (PREF-6).
import { describe, expect, it } from 'vitest'
import { nearestToCentre } from './strip-math'

/** Makes an element whose bounding box spans [left, left + width]. */
const boxed = (left: number, width: number, id?: string): HTMLElement => {
  const el = document.createElement(id ? 'li' : 'ol')
  if (id) el.dataset.id = id
  el.getBoundingClientRect = () => ({ left, width, top: 0, height: 10, right: left + width, bottom: 10, x: left, y: 0, toJSON: () => ({}) })
  return el
}

describe('nearestToCentre', () => {
  it('returns the card whose centre is closest to the strip centre', () => {
    const strip = boxed(0, 300)
    strip.append(boxed(0, 100, 'a'), boxed(110, 100, 'b'), boxed(220, 100, 'c'))
    expect(nearestToCentre(strip)).toBe('b')
  })

  it('returns null for an empty strip', () => {
    expect(nearestToCentre(boxed(0, 300))).toBeNull()
  })
})
