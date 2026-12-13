// M3 end-to-end: switch to the pedal markers and drag the brake point late; the car overcooks
// and a flag shows the time it cost (PREF-5, INP-1, INP-4, NFR-2).
import { expect, test, type Page } from '@playwright/test'

/** Centre of an element on the page, in pixels. */
async function centreOf(page: Page, testId: string): Promise<{ x: number; y: number }> {
  const box = (await page.getByTestId(testId).boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

/**
 * Drags one marker onto another's place with one pointer, touch on phones and tablets, mouse on desktop.
 *
 * @param page - The page.
 * @param ids - The markers' test ids.
 * @param ids.from - The marker to drag.
 * @param ids.to - The marker whose place it goes to.
 */
async function dragOnto(page: Page, ids: { from: string; to: string }) {
  const a = await centreOf(page, ids.from)
  const b = await centreOf(page, ids.to)
  await page.getByTestId(ids.from).evaluate(
    (el, [p, q, touch]) => {
      const type = touch ? 'touch' : 'mouse'
      const fire = (name: string, x: number, y: number, buttons: number) =>
        el.dispatchEvent(new PointerEvent(name, { pointerId: 9, pointerType: type, isPrimary: true, clientX: x, clientY: y, buttons, bubbles: true }))
      fire('pointerdown', p.x, p.y, 1)
      for (let k = 1; k <= 12; k++) fire('pointermove', p.x + ((q.x - p.x) * k) / 12, p.y + ((q.y - p.y) * k) / 12, 1)
      fire('pointerup', q.x, q.y, 0)
    },
    [a, b, page.viewportSize()!.width < 1000] as const,
  )
}

test.beforeEach(async ({ page }) => {
  // Start with track editor mode off, where the driving tools live.
  await page.addInitScript(() => localStorage.setItem('rls-ui', JSON.stringify({ state: { editorOn: false, outcomesOpen: true }, version: 1 })))
  await page.goto('/')
  await page.waitForTimeout(300)
})

test('braking at the turn-in point overcooks the corner and costs time (INP-4)', async ({ page }) => {
  // Step 1: the fastest run, then the pedal markers.
  const time = page.locator('.outcomes-time')
  const fastest = await time.textContent()
  await page.getByRole('radio', { name: 'Pedals' }).click()
  await expect(page.getByTestId('pedal-b0-brake')).toBeVisible()
  // Step 2: brake late, at the turn-in point.
  await dragOnto(page, { from: 'pedal-b0-brake', to: 'pedal-b0-turnIn' })
  await expect(page.getByTestId('overcook-flag')).toHaveText(/\+\d\.\d\d s/)
  expect(await time.textContent()).not.toBe(fastest)
  // Step 3: reset puts the fastest run back.
  await page.getByRole('button', { name: 'Reset pedals' }).click()
  await expect(page.getByTestId('overcook-flag')).toHaveCount(0)
  await expect(time).toHaveText(fastest!)
})
