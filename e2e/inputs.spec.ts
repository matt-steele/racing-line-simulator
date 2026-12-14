// M3 end-to-end: switch to Inputs, slide the first brake ribbon's start well past its spot; the
// ghost line leaves the planned line and the time goes up; reset puts it back (PREF-5, INP-1, INP-4, NFR-2).
// The marker card can be dragged by its header anywhere on the map, and stays there (INP-1; Matt, Dec 13).
import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  // Start with track editor mode off, where the driving tools live.
  await page.addInitScript(() => localStorage.setItem('rls-ui', JSON.stringify({ state: { editorOn: false, outcomesOpen: true }, version: 1 })))
  await page.goto('/')
  await page.waitForTimeout(300)
})

test('braking well past the brake spot runs the ghost wide and costs time (INP-4)', async ({ page }) => {
  // Step 1: the optimal time, then the input ribbons, each circle showing its value.
  // The Inputs view shows the lap on the default inputs, slower than the fastest run on the Line view (Dec 14).
  const time = page.getByTestId('outcome-time')
  const fastest = Number(await time.textContent())
  await page.getByRole('radio', { name: 'Inputs' }).click()
  await expect(time).not.toHaveText(fastest.toFixed(2))
  const optimal = Number(await time.textContent())
  expect(optimal).toBeGreaterThan(fastest)
  await expect(page.getByTestId('ribbon-b0-start')).toHaveText(/^\d+$/)
  await expect(page.getByTestId('ribbon-t0-end')).toHaveText('100')
  await expect(page.getByTestId('ghost-line')).toHaveCount(0)
  // Step 2: slide the brake's end 30 m later, then its start, which stops at the end (Matt, Dec 13). Well past
  // it: the defaults keep grip in hand (Dec 14), so a few metres late can even gain time.
  for (const end of ['end', 'start']) {
    await page.getByTestId(`ribbon-b0-${end}`).click()
    await page.getByRole('slider', { name: /Earlier/ }).fill('30')
    await page.getByRole('button', { name: 'Close marker' }).click()
  }
  await expect(page.getByTestId('ghost-line')).toBeVisible()
  await expect(page.getByTestId('time-delta')).toHaveText(/^\+\d+\.\d\ds$/)
  expect(Number(await time.textContent())).toBeGreaterThan(optimal + 0.2)
  // Step 3: reset puts the optimal inputs back.
  await page.getByRole('button', { name: 'Reset inputs' }).click()
  await expect(page.getByTestId('ghost-line')).toHaveCount(0)
  await expect(time).toHaveText(optimal.toFixed(2))
  // Step 4: the delta fades out a couple of seconds after the user stops (SCORE-1; Matt, Dec 13).
  await expect(page.getByTestId('time-delta')).toHaveCount(0, { timeout: 5000 })
})

test('a light brake runs wide too, set with the pressure slider (INP-1)', async ({ page }) => {
  // Lower both ends of the first brake ribbon to 10%.
  await page.getByRole('radio', { name: 'Inputs' }).click()
  for (const end of ['start', 'end']) {
    await page.getByTestId(`ribbon-b0-${end}`).click()
    await page.getByRole('slider', { name: /Brake pressure/ }).fill('10')
    await expect(page.getByTestId(`ribbon-b0-${end}`)).toHaveText('10')
    await page.getByRole('button', { name: 'Close marker' }).click()
  }
  await expect(page.getByTestId('ghost-line')).toBeVisible()
})

test('the marker card drags by its header and opens there next time (INP-1)', async ({ page }) => {
  // Step 1: open a brake card and note where it sits.
  await page.getByRole('radio', { name: 'Inputs' }).click()
  await page.getByTestId('ribbon-b0-start').click()
  const card = page.getByRole('group', { name: /settings$/ })
  const before = await card.boundingBox()
  if (!before) throw new Error('no card')
  // Step 2: drag its title upwards with the mouse; the card follows.
  const title = card.locator('.point-editor-title')
  const at = await title.boundingBox()
  if (!at) throw new Error('no title')
  await page.mouse.move(at.x + 10, at.y + at.height / 2)
  await page.mouse.down()
  await page.mouse.move(at.x + 10, at.y + at.height / 2 - 60, { steps: 5 })
  await page.mouse.up()
  // A short landscape map stops the card at its top edge.
  const mapTop = (await page.getByTestId('track-svg').boundingBox())?.y ?? 0
  const moved = Math.max(before.y - 60, mapTop)
  expect((await card.boundingBox())?.y).toBeCloseTo(moved, 0)
  // Step 3: the next card opens in the same place, and its close button still closes it.
  // The brake's end: the throttle now comes back right where the brake ends, so its marker sits under the brake's.
  await page.getByRole('button', { name: 'Close marker' }).click()
  await page.getByTestId('ribbon-b0-end').click()
  expect((await card.boundingBox())?.y).toBeCloseTo(moved, 0)
  await page.getByRole('button', { name: 'Close marker' }).click()
  await expect(card).toHaveCount(0)
})

test('a tap on the line offers Brake or Throttle, and Remove takes a pair away (INP-1, INP-2; Matt, Dec 13)', async ({ page }) => {
  // Step 1: tap the line early on, at a spot no control covers.
  await page.getByRole('radio', { name: 'Inputs' }).click()
  const spotAt = (from: number) =>
    page.locator('[data-testid="racing-line"] .line-glow').evaluate((el, f0) => {
      const path = el as SVGPathElement
      const m = path.getScreenCTM()!
      const svg = path.ownerSVGElement!
      for (let f = f0; f < f0 + 0.01; f += 0.0025) {
        const p = path.getPointAtLength(path.getTotalLength() * f)
        const at = { x: p.x * m.a + p.y * m.c + m.e, y: p.x * m.b + p.y * m.d + m.f }
        if (svg.contains(document.elementFromPoint(at.x, at.y))) return at
      }
      throw new Error('covered here')
    }, from)
  // Open the chooser at the first spot where a pedal has room, so the test does not depend on where the default ribbons fall.
  const chooser = page.getByRole('group', { name: 'Add a marker here' })
  const openFor = async (kind: 'Brake' | 'Throttle') => {
    for (let f = 0; f < 0.99; f += 0.01) {
      const spot = await spotAt(f).catch(() => null)
      if (!spot) continue
      await page.mouse.click(spot.x, spot.y)
      if ((await chooser.count()) && (await chooser.getByRole('button', { name: kind }).isEnabled())) return
      if (await chooser.count()) await chooser.getByRole('button', { name: 'Cancel' }).click()
    }
    throw new Error(`no room for ${kind} on the line`)
  }
  await openFor('Throttle')
  // Step 2: the chooser adds a throttle pair, a light lift, and opens its card.
  await chooser.getByRole('button', { name: 'Throttle' }).click()
  await expect(chooser).toHaveCount(0)
  await expect(page.getByTestId('ribbon-x1-start')).toHaveText('100')
  await expect(page.getByTestId('ribbon-x1-end')).toHaveText('70')
  await expect(page.getByRole('group', { name: /^Throttle \d start settings$/ })).toBeVisible()
  // Step 3: Remove takes it away; a spot with room then takes a brake pair, a light dab.
  await page.getByRole('button', { name: 'Remove' }).click()
  await expect(page.getByTestId('ribbon-x1-start')).toHaveCount(0)
  await openFor('Brake')
  await chooser.getByRole('button', { name: 'Brake' }).click()
  await expect(page.getByTestId('ribbon-x1-start')).toHaveText('50')
  await expect(page.getByRole('group', { name: /^Brake \d start settings$/ })).toBeVisible()
  await page.getByRole('button', { name: 'Remove' }).click()
  // Step 4: Remove takes a default pair away too, and that costs time.
  await page.getByTestId('ribbon-b0-start').click()
  await page.getByRole('button', { name: 'Remove' }).click()
  await expect(page.getByTestId('ribbon-b0-end')).toHaveCount(0)
  await expect(page.getByTestId('time-delta')).toBeVisible()
})
