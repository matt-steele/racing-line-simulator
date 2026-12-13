// An info marker, added from the Inputs chooser, scrubs along the resolved line and reads out the
// run's elapsed time, speed and lateral load there; it changes nothing about the run (SCORE-1; Matt, Dec 13).
import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  // Start with track editor mode off, where the driving tools live.
  await page.addInitScript(() => localStorage.setItem('rls-ui', JSON.stringify({ state: { editorOn: false, outcomesOpen: true }, version: 1 })))
  await page.goto('/')
  await page.waitForTimeout(300)
})

test('adds an info marker, scrubs it, and keeps the lap time as it was (SCORE-1)', async ({ page }) => {
  // Step 1: tap the line early on the first straight, at a spot no control covers.
  await page.getByRole('radio', { name: 'Inputs' }).click()
  const time = await page.getByTestId('outcome-time').textContent()
  const spot = await page.locator('[data-testid="racing-line"] .line-glow').evaluate((el) => {
    const path = el as SVGPathElement
    const m = path.getScreenCTM()!
    const svg = path.ownerSVGElement!
    for (let f = 0.02; f < 0.2; f += 0.005) {
      const p = path.getPointAtLength(path.getTotalLength() * f)
      const at = { x: p.x * m.a + p.y * m.c + m.e, y: p.x * m.b + p.y * m.d + m.f }
      if (svg.contains(document.elementFromPoint(at.x, at.y))) return at
    }
    throw new Error('the first straight is covered')
  })
  await page.mouse.click(spot.x, spot.y)
  // Step 2: Info adds the marker and opens its card with the three readouts.
  await page.getByRole('group', { name: 'Add a marker here' }).getByRole('button', { name: 'Info' }).click()
  const card = page.getByRole('group', { name: 'Info marker 1 telemetry' })
  await expect(card).toBeVisible()
  await expect(page.getByTestId('info-i1')).toHaveAttribute('aria-pressed', 'true')
  const early = Number((await card.getByTestId('info-time').textContent())!.split(' ')[0])
  await expect(card.getByTestId('info-speed')).toHaveText(/^\d+ km\/h$/)
  await expect(card.getByTestId('info-lateral')).toHaveText(/g/)
  // Step 3: scrubbing to the end of the line reads the lap time there; the run itself is unchanged.
  const slider = card.getByRole('slider', { name: /Position/ })
  await slider.fill((await slider.getAttribute('max'))!)
  await expect.poll(async () => Number((await card.getByTestId('info-time').textContent())!.split(' ')[0])).toBeGreaterThan(early)
  await expect(page.getByTestId('outcome-time')).toHaveText(time!)
  // Step 4: Remove takes it away.
  await card.getByRole('button', { name: 'Remove' }).click()
  await expect(page.getByTestId('info-i1')).toHaveCount(0)
})
