// Matt, Dec 14: his closed kart track, saved with the Inputs tool open, blanked the site on every load.
// Working out its default inputs read past the lap's last sample. The production bundle showed it where
// unit tests in jsdom did not, so this runs against the built app.
import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'

const file = JSON.parse(readFileSync(new URL('./fixtures/matt-closed-kart-track.json', import.meta.url), 'utf8')) as unknown

test("Matt's closed kart track opens with the Inputs tool and drives", async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  // Step 1: put his working copy and his Inputs tool choice on the device, as he had them.
  await page.goto('/')
  await page.evaluate(
    ([working, ui]) => {
      localStorage.setItem('rls-saves-working', working)
      localStorage.setItem('rls-ui', ui)
    },
    [JSON.stringify({ openId: null, file }), JSON.stringify({ state: { editorOn: false, outcomesOpen: true, tool: 'inputs', cardOffset: { x: 0, y: 0 } }, version: 1 })],
  )
  // Step 2: reload: the lap is timed and the input circles are drawn, with no error.
  await page.reload()
  await expect(page.getByTestId('outcome-time')).toHaveText(/\d/)
  await expect(page.getByRole('button', { name: /^Brake 1 start/ })).toBeVisible()
  expect(errors).toEqual([])
})
