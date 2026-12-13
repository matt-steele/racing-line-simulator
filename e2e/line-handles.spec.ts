// M3 end-to-end: drag entry, apex and exit handles with one finger, and handles clamp to the track (LINE-3, NFR-2, NFR-5).
import { expect, test, type Page } from '@playwright/test'

/** Centre of an element on the page, in pixels. */
async function centreOf(page: Page, testId: string): Promise<{ x: number; y: number }> {
  const box = (await page.getByTestId(testId).boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

/**
 * Drags a handle with one pointer, as touch on phones and tablets and as a mouse on desktop.
 *
 * @param page - The page.
 * @param testId - The handle's test id.
 * @param to - Where to drag it, in page pixels.
 */
async function dragHandle(page: Page, testId: string, to: { x: number; y: number }) {
  const from = await centreOf(page, testId)
  await page.getByTestId(testId).evaluate(
    (el, [a, b, touch]) => {
      const type = touch ? 'touch' : 'mouse'
      const fire = (name: string, x: number, y: number, buttons: number) =>
        el.dispatchEvent(new PointerEvent(name, { pointerId: 7, pointerType: type, isPrimary: true, clientX: x, clientY: y, buttons, bubbles: true }))
      fire('pointerdown', a.x, a.y, 1)
      for (let k = 1; k <= 12; k++) fire('pointermove', a.x + ((b.x - a.x) * k) / 12, a.y + ((b.y - a.y) * k) / 12, 1)
      fire('pointerup', b.x, b.y, 0)
    },
    [from, to, page.viewportSize()!.width < 1000] as const,
  )
}

test.beforeEach(async ({ page }) => {
  // Start with track editor mode off, where the line handles live.
  await page.addInitScript(() => localStorage.setItem('rls-ui', JSON.stringify({ state: { editorOn: false, outcomesOpen: true }, version: 1 })))
  await page.goto('/')
  await page.waitForTimeout(300)
})

test('drags the apex off the inside edge and the line follows (LINE-3)', async ({ page }) => {
  const line = page.getByTestId('racing-line').locator('path').first()
  const before = await line.getAttribute('d')
  const apex = await centreOf(page, 'drag-c0-apex-0')
  const track = (await page.getByTestId('track-surface').boundingBox())!
  // Toward the middle of the track's box, which is across the track from the inside of the bend.
  const target = { x: (apex.x + track.x + track.width / 2) / 2, y: (apex.y + track.y + track.height / 2) / 2 }
  await dragHandle(page, 'drag-c0-apex-0', target)
  const after = await centreOf(page, 'drag-c0-apex-0')
  expect(Math.hypot(after.x - apex.x, after.y - apex.y)).toBeGreaterThan(5)
  expect(await line.getAttribute('d')).not.toBe(before)
  await expect(page.getByRole('button', { name: 'Reset line' })).toBeVisible()
})

test('clamps a handle dragged off the track (NFR-5)', async ({ page }) => {
  const track = (await page.getByTestId('track-surface').boundingBox())!
  await dragHandle(page, 'drag-c0-entry', { x: track.x - 200, y: track.y - 200 })
  const at = await centreOf(page, 'drag-c0-entry')
  expect(at.x).toBeGreaterThanOrEqual(track.x - 1)
  expect(at.x).toBeLessThanOrEqual(track.x + track.width + 1)
  expect(at.y).toBeGreaterThanOrEqual(track.y - 1)
  expect(at.y).toBeLessThanOrEqual(track.y + track.height + 1)
})

test('undoes a drag and resets the line (LINE-5)', async ({ page }) => {
  const start = await centreOf(page, 'drag-c0-exit')
  await dragHandle(page, 'drag-c0-exit', { x: start.x + 30, y: start.y })
  await page.getByRole('button', { name: 'Undo' }).click()
  const undone = await centreOf(page, 'drag-c0-exit')
  expect(Math.hypot(undone.x - start.x, undone.y - start.y)).toBeLessThan(2)
  await page.getByRole('button', { name: 'Redo' }).click()
  await page.getByRole('button', { name: 'Reset line' }).click()
  const reset = await centreOf(page, 'drag-c0-exit')
  expect(Math.hypot(reset.x - start.x, reset.y - start.y)).toBeLessThan(2)
})

/**
 * A spot on the drawn line, clear of every handle and every control, in page pixels.
 *
 * @param page - The page.
 * @returns A point on the line that a tap reaches the map at.
 */
async function clearLineSpot(page: Page): Promise<{ x: number; y: number }> {
  return page.getByTestId('racing-line').locator('path').first().evaluate((el) => {
    const path = el as SVGPathElement
    const ctm = path.getScreenCTM()!
    const handles = [...document.querySelectorAll('.line-handle')].map((h) => {
      const r = h.getBoundingClientRect()
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
    })
    const total = path.getTotalLength()
    for (let k = 1; k < 200; k++) {
      const p = path.getPointAtLength((total * k) / 200)
      const x = ctm.a * p.x + ctm.c * p.y + ctm.e
      const y = ctm.b * p.x + ctm.d * p.y + ctm.f
      const clear = handles.every((h) => Math.hypot(h.x - x, h.y - y) > 60)
      if (clear && document.elementFromPoint(x, y)?.closest('svg')) return { x, y }
    }
    throw new Error('no clear spot on the line')
  })
}

test('taps the line to add a point, then taps the point to remove it (LINE-3)', async ({ page }) => {
  const spot = await clearLineSpot(page)
  await page.mouse.click(spot.x, spot.y)
  const point = page.getByRole('button', { name: 'Added point, on the line' })
  await expect(point).toBeVisible()
  await point.click()
  await page.getByRole('button', { name: 'Remove point' }).click()
  await expect(point).toHaveCount(0)
})

test('a pinch with one finger on a handle zooms the map and leaves the handle alone (VIZ-1)', async ({ page }) => {
  test.skip(page.viewportSize()!.width >= 1000, 'touch only')
  const world = page.getByTestId('world')
  const before = await world.getAttribute('transform')
  const apex = await centreOf(page, 'drag-c0-apex-0')
  // One finger lands on the apex handle, the other on the map; they spread apart.
  await page.evaluate(([a]) => {
    const handle = document.querySelector('[data-testid="drag-c0-apex-0"]')!
    const svg = document.querySelector('[data-testid="track-svg"]')!
    const fire = (el: Element, name: string, id: number, p: { x: number; y: number }) =>
      el.dispatchEvent(new PointerEvent(name, { pointerId: id, pointerType: 'touch', isPrimary: id === 1, clientX: p.x, clientY: p.y, buttons: name === 'pointerup' ? 0 : 1, bubbles: true }))
    const bx = a.x + 80
    fire(handle, 'pointerdown', 1, a)
    fire(svg, 'pointerdown', 2, { x: bx, y: a.y })
    for (let k = 1; k <= 10; k++) {
      fire(handle, 'pointermove', 1, { x: a.x - 4 * k, y: a.y })
      fire(svg, 'pointermove', 2, { x: bx + 4 * k, y: a.y })
    }
    fire(handle, 'pointerup', 1, { x: a.x - 40, y: a.y })
    fire(svg, 'pointerup', 2, { x: bx + 40, y: a.y })
  }, [apex] as const)
  const scaleOf = (m: string | null) => {
    const [a, b] = m!.slice(7, -1).split(' ').map(Number)
    return Math.hypot(a!, b!)
  }
  expect(scaleOf(await world.getAttribute('transform'))).toBeGreaterThan(1.2 * scaleOf(before))
  await expect(page.getByRole('button', { name: 'Reset line' })).toHaveCount(0)
})
