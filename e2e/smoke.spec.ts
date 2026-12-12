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

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

test('shows the starting track and its widest-arc line', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Racing Line Simulator' })).toBeVisible()
  await expect(page.getByTestId('track-surface')).toBeVisible()
  await expect(page.getByTestId('sequence').getByRole('listitem')).toHaveCount(3)
  await expect(page.getByTestId('handle-c0-apex-0')).toBeAttached()
})

test('adds, reorders and removes elements, keeping at least two (TRK-1, PREF-6)', async ({ page }) => {
  const cards = page.getByTestId('sequence').getByRole('listitem')
  await page.getByRole('button', { name: '+ Chicane' }).click()
  await expect(cards).toHaveCount(4)
  // A chicane adds two apex handles.
  await expect(page.getByTestId('handle-c1-apex-0')).toBeAttached()
  await expect(page.getByTestId('handle-c2-apex-0')).toBeAttached()
  await page.getByRole('button', { name: /Move earlier/ }).click()
  await expect(cards.nth(1)).toContainText('Chicane')
  // Remove with the red X on each card until two are left; then the X is disabled.
  await page.getByRole('button', { name: 'Remove element 4' }).click()
  await page.getByRole('button', { name: 'Remove element 1' }).click()
  await expect(cards).toHaveCount(2)
  await expect(page.getByRole('button', { name: 'Remove element 1' })).toBeDisabled()
})

test('swiping the element strip selects the card in the middle (PREF-6)', async ({ page }) => {
  const strip = page.getByTestId('sequence')
  await expect(strip.getByRole('button', { name: /Corner/ })).toHaveAttribute('aria-pressed', 'true')
  // Scroll the strip fully to the left: the first card snaps to the middle and is selected.
  await strip.evaluate((el) => el.scrollTo({ left: 0 }))
  await expect(strip.getByRole('button', { name: /Straight/ }).first()).toHaveAttribute('aria-pressed', 'true')
})

test('the toolbar switches sub-menus and closes the pane for a full-screen track (PREF-5)', async ({ page }) => {
  await page.waitForTimeout(300)
  const before = (await page.getByTestId('track-svg').boundingBox())!
  await page.getByRole('button', { name: 'Close pane' }).click()
  await expect(page.getByRole('tabpanel')).toHaveCount(0)
  await expect.poll(async () => (await page.getByTestId('track-svg').boundingBox())!.height * (await page.getByTestId('track-svg').boundingBox())!.width).toBeGreaterThan(before.height * before.width * 1.2)
  // The layout survives a reload.
  await page.reload()
  await expect(page.getByRole('button', { name: 'Open pane' })).toBeVisible()
  await page.getByRole('tab', { name: 'Track' }).click()
  await expect(page.getByRole('radio', { name: 'ft · mph' })).toBeVisible()
})

test('corner attributes redraw the track (TRK-4)', async ({ page }) => {
  const before = await page.getByTestId('track-surface').innerHTML()
  await page.getByRole('radio', { name: 'Left', exact: true }).click()
  await expect.poll(() => page.getByTestId('track-surface').innerHTML()).not.toBe(before)
  await page.getByRole('radio', { name: 'Double' }).click()
  await expect(page.getByTestId('handle-c0-apex-1')).toBeAttached()
})

test('switches between metric and imperial (PREF-1)', async ({ page }) => {
  const widthReadout = page.locator('label', { hasText: 'Track width' }).locator('output')
  await expect(widthReadout).toHaveText('8.0 m')
  await page.getByRole('tab', { name: 'Track' }).click()
  await page.getByRole('radio', { name: 'ft · mph' }).click()
  await page.getByRole('tab', { name: 'Elements' }).click()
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
  // The first straight runs along the top of the starting track; tap a point on it.
  await page.waitForTimeout(300)
  const track = (await page.getByTestId('track-surface').boundingBox())!
  const svg = (await page.getByTestId('track-svg').boundingBox())!
  await page.getByTestId('track-svg').click({ position: { x: track.x - svg.x + track.width * 0.15, y: track.y - svg.y + 8 } })
  await expect(page.getByTestId('sequence').getByRole('button').first()).toHaveAttribute('aria-pressed', 'true')
})
