// M1 end-to-end flows on phone portrait, phone landscape, tablet and desktop (NFR-2, NFR-3).
import { expect, test, type Page } from '@playwright/test'

/** Scale (pixels per metre) of the world transform, read from its SVG matrix. */
async function worldScale(page: Page): Promise<number> {
  const transform = await page.getByTestId('world').getAttribute('transform')
  return Number(/matrix\(([-\d.e]+)/.exec(transform ?? '')?.[1])
}

/** Sends a two-finger pinch to the track view by dispatching touch pointer events. */
async function pinch(page: Page, spreadFrom: number, spreadTo: number) {
  await page.getByTestId('track-svg').evaluate(
    (svg, [from, to]) => {
      const r = svg.getBoundingClientRect()
      const cx = r.left + r.width / 2
      const cy = r.top + r.height / 2
      const fire = (type: string, id: number, x: number) =>
        svg.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: x, clientY: cy, bubbles: true }))
      fire('pointerdown', 1, cx - from / 2)
      fire('pointerdown', 2, cx + from / 2)
      for (let k = 1; k <= 10; k++) {
        const spread = from + ((to - from) * k) / 10
        fire('pointermove', 1, cx - spread / 2)
        fire('pointermove', 2, cx + spread / 2)
      }
      fire('pointerup', 1, cx - to / 2)
      fire('pointerup', 2, cx + to / 2)
    },
    [spreadFrom, spreadTo],
  )
}

/**
 * Finds the racing line when it has a handle with this id. Handle dots are hidden in
 * track editor mode, so the line lists its handle ids on a data attribute instead.
 * @param page - The page under test.
 * @param id - Handle id, such as c0-apex-0.
 * @returns A locator that matches only while the handle exists.
 */
function lineHandle(page: Page, id: string) {
  return page.locator(`[data-testid="racing-line"][data-handles~="${id}"]`)
}

/** Taps the first element, which starts at the top-left of the starting track. */
async function tapTrackStart(page: Page) {
  await page.waitForTimeout(300)
  const track = (await page.getByTestId('track-surface').boundingBox())!
  const svg = (await page.getByTestId('track-svg').boundingBox())!
  await page.getByTestId('track-svg').click({ position: { x: track.x - svg.x + track.width * 0.25, y: track.y - svg.y + 8 } })
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

test('shows the starting track and its widest-arc line', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Racing Line Simulator' })).toBeVisible()
  await expect(page.getByTestId('track-surface')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Edit element 2' })).toBeVisible()
  await expect(lineHandle(page, 'c0-apex-0')).toBeAttached()
})

test('adds, retypes and deletes elements on the map, keeping at least two (TRK-1, PREF-6)', async ({ page }) => {
  await page.getByRole('button', { name: 'Add element' }).click()
  await page.getByRole('menuitem', { name: 'Chicane' }).click()
  await expect(page.getByRole('region', { name: 'Edit element 4' })).toBeVisible()
  // A chicane adds two apex handles.
  await expect(lineHandle(page, 'c1-apex-0')).toBeAttached()
  await expect(lineHandle(page, 'c2-apex-0')).toBeAttached()
  // Change its type to a straight and back: the chicane's settings return.
  const editor = page.getByRole('region', { name: 'Edit element 4' })
  const restriction = editor.getByRole('slider', { name: /Restriction/ })
  await restriction.fill('1')
  await editor.getByRole('radio', { name: 'Straight' }).click()
  await expect(lineHandle(page, 'c2-apex-0')).toHaveCount(0)
  await editor.getByRole('radio', { name: 'Chicane' }).click()
  await expect(restriction).toHaveAttribute('aria-valuetext', 'Tight')
  // Delete with the red X beside the selection until two are left; then the X is hidden.
  await page.getByRole('button', { name: 'Delete element 4' }).click()
  await expect(page.getByRole('button', { name: /Delete element/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Fit track to screen' }).click()
  await tapTrackStart(page)
  await page.getByRole('button', { name: 'Delete element 1' }).click()
  await expect(lineHandle(page, 'c0-apex-0')).toBeAttached()
  await tapTrackStart(page)
  await expect(page.getByRole('region', { name: 'Edit element 1' })).toBeVisible()
  await expect(page.getByRole('button', { name: /Delete element/ })).toHaveCount(0)
})

test('the header menu turns track editor mode off for a full-screen track (PREF-5)', async ({ page }) => {
  await page.waitForTimeout(300)
  const area = async () => {
    const box = (await page.getByTestId('track-svg').boundingBox())!
    return box.width * box.height
  }
  const before = await area()
  await page.getByRole('button', { name: 'Menu' }).click()
  await page.getByRole('menuitemcheckbox', { name: 'Track editor' }).click()
  await expect(page.getByRole('complementary', { name: 'Track editor' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Track settings' })).toHaveCount(0)
  await expect.poll(area).toBeGreaterThan(before * 1.2)
  // The mode survives a reload.
  await page.reload()
  await expect(page.getByTestId('track-surface')).toBeVisible()
  await expect(page.getByRole('complementary', { name: 'Track editor' })).toHaveCount(0)
})

test('the editor pane leaves most of a phone screen to the track (PREF-5)', async ({ page }, info) => {
  test.skip(!info.project.name.includes('portrait'), 'Phone portrait only')
  const viewport = page.viewportSize()!
  const pane = (await page.getByRole('complementary', { name: 'Track editor' }).boundingBox())!
  expect(pane.height).toBeLessThanOrEqual(viewport.height * 0.41)
})

test('corner attributes redraw the track (TRK-4)', async ({ page }) => {
  const before = await page.getByTestId('track-surface').innerHTML()
  await page.getByRole('radio', { name: 'Left', exact: true }).click()
  await expect.poll(() => page.getByTestId('track-surface').innerHTML()).not.toBe(before)
  await page.getByRole('radio', { name: 'Double' }).click()
  await expect(lineHandle(page, 'c0-apex-1')).toBeAttached()
})

test('switches between metric and imperial (PREF-1)', async ({ page }) => {
  const widthReadout = page.locator('label', { hasText: 'Track width' }).locator('output')
  await page.getByRole('button', { name: 'Track settings' }).click()
  await expect(widthReadout).toHaveText('8.0 m')
  await page.getByRole('radio', { name: 'ft · mph' }).click()
  await expect(widthReadout).toHaveText('26 ft')
  await expect(page.getByTestId('scale-label')).toContainText('ft')
})

test('pinch zooms, and fit restores the whole track (VIZ-1)', async ({ page }) => {
  // Wait for the first layout so the fitted scale is the real one.
  await page.waitForFunction(() => document.querySelector('[data-testid=world]')?.getAttribute('transform') !== null)
  await page.waitForTimeout(300)
  const fitted = await worldScale(page)
  await pinch(page, 80, 240)
  await expect.poll(() => worldScale(page)).toBeGreaterThan(fitted * 2)
  await page.getByRole('button', { name: 'Fit track to screen' }).click()
  await expect.poll(() => worldScale(page)).toBeCloseTo(fitted, 3)
})

test('tapping a piece of track selects it', async ({ page }) => {
  await page.getByRole('region', { name: 'Edit element 2' }).waitFor()
  await tapTrackStart(page)
  await expect(page.getByRole('region', { name: 'Edit element 1' })).toBeVisible()
})

// M2: the outcomes strip (SCORE-1) sits on the map without covering the gear, and collapses on tap.
test('outcomes strip shows the time and collapses on tap', async ({ page }) => {
  await page.goto('/')
  const strip = page.getByTestId('outcomes')
  await expect(strip).toBeVisible()
  await expect(page.getByTestId('outcome-time')).toHaveText(/^\d+\.\d\d$/)
  // It never overlaps the gear in the top-right corner.
  const box = (await strip.boundingBox())!
  const gear = await page.getByRole('button', { name: /track settings/i }).boundingBox()
  if (gear) expect(box.x + box.width).toBeLessThanOrEqual(gear.x)
  await strip.click()
  await expect(page.getByTestId('outcome-avg')).toHaveCount(0)
  await expect(strip).toHaveAttribute('aria-expanded', 'false')
})

test('arrows on the track show the direction of travel (VIZ-1)', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('direction-arrows').locator('path').first()).toBeAttached()
  expect(await page.getByTestId('direction-arrows').locator('path').count()).toBeGreaterThanOrEqual(3)
})
