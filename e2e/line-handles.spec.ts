// M3 end-to-end: tap entry, apex and exit points and move them with sliders; points stay on the track (LINE-3, NFR-2, NFR-5).
import { expect, test, type Page } from '@playwright/test'

/** Centre of an element on the page, in pixels. */
async function centreOf(page: Page, testId: string): Promise<{ x: number; y: number }> {
  const box = (await page.getByTestId(testId).boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

/**
 * Taps a point to select it, then sets one of its card's sliders.
 *
 * @param page - The page.
 * @param slider - Which slider: 'Earlier' (along the line) or 'Left' (across the track).
 * @param value - The value to set, in the slider's units.
 */
async function slide(page: Page, slider: 'Earlier' | 'Left', value: number) {
  // Range inputs take a value through fill() in Playwright.
  await page.getByRole('slider', { name: new RegExp(slider) }).fill(String(value))
}

test.beforeEach(async ({ page }) => {
  // Start with track editor mode off, where the line handles live.
  await page.addInitScript(() => localStorage.setItem('rls-ui', JSON.stringify({ state: { editorOn: false, outcomesOpen: true }, version: 1 })))
  await page.goto('/')
  await page.waitForTimeout(300)
})

test('taps the apex and slides it across the track; the line follows (LINE-3)', async ({ page }) => {
  const line = page.getByTestId('racing-line').locator('path').first()
  const before = await line.getAttribute('d')
  const apex = await centreOf(page, 'drag-c0-apex-0')
  await page.getByTestId('drag-c0-apex-0').click()
  await slide(page, 'Left', 0)
  const after = await centreOf(page, 'drag-c0-apex-0')
  expect(Math.hypot(after.x - apex.x, after.y - apex.y)).toBeGreaterThan(5)
  expect(await line.getAttribute('d')).not.toBe(before)
  await expect(page.getByRole('button', { name: 'Reset line' })).toBeVisible()
})

test('the sliders keep a point on the track (NFR-5)', async ({ page }) => {
  // The slider ends are the track's edges less the car's margin, so even the far end stays on the track.
  const track = (await page.getByTestId('track-surface').boundingBox())!
  await page.getByTestId('drag-c0-entry').click()
  const across = page.getByRole('slider', { name: /Left/ })
  await slide(page, 'Left', Number(await across.getAttribute('max')))
  const at = await centreOf(page, 'drag-c0-entry')
  expect(at.x).toBeGreaterThanOrEqual(track.x - 1)
  expect(at.x).toBeLessThanOrEqual(track.x + track.width + 1)
  expect(at.y).toBeGreaterThanOrEqual(track.y - 1)
  expect(at.y).toBeLessThanOrEqual(track.y + track.height + 1)
})

test('undoes a slide and resets the line (LINE-5)', async ({ page }) => {
  const start = await centreOf(page, 'drag-c0-exit')
  await page.getByTestId('drag-c0-exit').click()
  await slide(page, 'Earlier', 3)
  await page.getByRole('button', { name: 'Close point' }).click()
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

test('a tap on the line offers Entry, Apex or Exit; Remove takes added and default points away (LINE-3; Matt, Dec 13)', async ({ page }) => {
  // Step 1: the tap opens the chooser; Apex adds an apex point there and opens its card.
  const spot = await clearLineSpot(page)
  await page.mouse.click(spot.x, spot.y)
  const chooser = page.getByRole('group', { name: 'Add a marker here' })
  await expect(chooser.getByRole('button', { name: 'Entry' })).toBeVisible()
  await expect(chooser.getByRole('button', { name: 'Exit' })).toBeVisible()
  await chooser.getByRole('button', { name: 'Apex' }).click()
  const point = page.getByRole('button', { name: 'Added apex point' })
  await expect(point).toHaveAttribute('aria-pressed', 'true')
  await expect(chooser).toHaveCount(0)
  // Step 2: Remove takes it away.
  await page.getByRole('button', { name: 'Remove', exact: true }).click()
  await expect(point).toHaveCount(0)
  // Step 3: a default point can go too, and Reset line brings it back.
  await page.getByTestId('drag-c0-apex-0').click()
  await page.getByRole('button', { name: 'Remove', exact: true }).click()
  await expect(page.getByTestId('drag-c0-apex-0')).toHaveCount(0)
  await page.getByRole('button', { name: 'Reset line' }).click()
  await expect(page.getByTestId('drag-c0-apex-0')).toBeVisible()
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
