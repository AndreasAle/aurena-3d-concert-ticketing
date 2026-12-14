import { expect, test, type Page } from '@playwright/test'
import { writeFileSync, mkdirSync } from 'node:fs'

/* eslint-disable @typescript-eslint/no-explicit-any */

const cam = (p: Page, s: string) => p.waitForFunction((s) => document.querySelector('main')!.dataset.cam === s, s, { timeout: 90_000 })
const state = (p: Page) => p.evaluate(() => (window as any).__store.getState())

async function boot(p: Page) {
  await p.goto('/')
  await cam(p, 'ARENA_OVERVIEW')
  await p.getByRole('button', { name: 'Explore Arena' }).click()
}

/** Find an available seat in `row` of `sec` and return its id + screen position. */
async function seatScreen(p: Page, sec: string, row: number, which: 'available' | 'sold', nth = 5) {
  return p.evaluate(async ([sec, row, which, nth]) => {
    const w = window as any
    const m = (window as any).__inventory
    const s = m.getSection(sec as string)
    const list: any[] = []
    for (let r = row as number; r <= s.rows && list.length === 0; r++) {
      for (let i = s.seatStart; i < s.seatEnd; i++) {
        const x = m.SEATS[i]
        if (x.row === r && x.baseStatus === which) list.push(x)
      }
    }
    const seat = list[Math.min(nth as number, list.length - 1)]
    const pos = w.__AURENA__.project([seat.position[0], seat.position[1] + 0.6, seat.position[2]])
    return { id: seat.id as string, x: pos[0] as number, y: pos[1] as number }
  }, [sec, row, which, nth] as const)
}

test.describe.configure({ mode: 'serial' })

test('intro, overview, section highlight & transition', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.setViewportSize({ width: 1440, height: 900 })
  await boot(page)
  await expect(page.getByText('Arena overview')).toBeVisible()
  await page.evaluate(() => (window as any).__director.goSection('104'))
  expect((await state(page)).cam).toBe('SECTION_TRANSITION')
  await cam(page, 'SECTION_VIEW')
  expect((await state(page)).sectionId).toBe('104')
  await expect(page.getByText('Premium', { exact: false }).first()).toBeVisible()
  expect(errors).toEqual([])
})

test('exact seat picking, sold-seat rejection, multi-select, duplicate prevention', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await boot(page)
  await page.evaluate(() => (window as any).__director.goSection('104'))
  await cam(page, 'SECTION_VIEW')
  await page.waitForTimeout(600)
  const a = await seatScreen(page, '104', 5, 'available', 3)
  await page.keyboard.down('Shift')
  await page.mouse.click(a.x, a.y)
  expect((await state(page)).picked).toEqual([a.id])
  const b = await seatScreen(page, '104', 5, 'available', 6)
  await page.mouse.click(b.x, b.y)
  expect((await state(page)).picked).toEqual([a.id, b.id])
  // clicking again toggles off
  await page.mouse.click(b.x, b.y)
  expect((await state(page)).picked).toEqual([a.id])
  // sold seat: cannot be selected
  const sold = await seatScreen(page, '104', 5, 'sold', 2)
  await page.mouse.click(sold.x, sold.y)
  await page.keyboard.up('Shift')
  expect((await state(page)).picked).toEqual([a.id])
  // store-level guard: unavailable and duplicate ids are rejected
  const added = await page.evaluate((soldId) => {
    const s = (window as any).__store.getState()
    s.addSeatsToCart([soldId])
    return Object.keys((window as any).__store.getState().holds)
  }, sold.id)
  expect(added).toEqual([])
  await page.evaluate((id) => { const s = (window as any).__store.getState(); s.addSeatsToCart([id]); s.addSeatsToCart([id]) }, a.id)
  expect(Object.keys((await state(page)).holds)).toEqual([a.id])
})

test('plain click on a seat flies into the first-person view', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await cam(page, 'ARENA_OVERVIEW') // intro NOT dismissed on purpose
  await page.evaluate(() => (window as any).__director.goSection('101'))
  await cam(page, 'SECTION_VIEW')
  await page.waitForTimeout(600)
  const a = await seatScreen(page, '101', 4, 'available', 3)
  await page.mouse.click(a.x, a.y)
  await cam(page, 'SEAT_PREVIEW')
  const st = await state(page)
  expect(st.previewSeatId).toBe(a.id)
  expect(st.introSeen).toBe(true)
  await expect(page.getByText('Distance to stage')).toBeVisible()
})

test('rapid transitions resolve to the last request; preview & back restore the section', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await boot(page)
  await page.evaluate(() => { const d = (window as any).__director; d.goSection('101'); d.goSection('105'); d.goSection('203'); d.goSection('V1') })
  await cam(page, 'SECTION_VIEW')
  expect((await state(page)).sectionId).toBe('V1')
  const v = await seatScreen(page, 'V1', 3, 'available', 2)
  await page.evaluate((id) => (window as any).__director.goSeat(id), v.id)
  await cam(page, 'SEAT_PREVIEW')
  const eyeVip = await page.evaluate(() => (window as any).__AURENA__.camPos)
  await page.evaluate(() => (window as any).__director.back())
  await cam(page, 'SECTION_VIEW')
  expect((await state(page)).sectionId).toBe('V1')
  // balcony seat gives a clearly different vantage point
  await page.evaluate(() => (window as any).__director.goSection('205'))
  await cam(page, 'SECTION_VIEW')
  const bal = await seatScreen(page, '205', 3, 'available', 4)
  await page.evaluate((id) => (window as any).__director.goSeat(id), bal.id)
  await cam(page, 'SEAT_PREVIEW')
  const eyeBal = await page.evaluate(() => (window as any).__AURENA__.camPos)
  expect(eyeBal[1]).toBeGreaterThan(eyeVip[1] + 8)
  // interrupt a return transition with another seat transition
  await page.evaluate(() => { const d = (window as any).__director; d.back(); d.goOverview() })
  await cam(page, 'ARENA_OVERVIEW')
  expect((await state(page)).previewSeatId).toBeNull()
})

test('hold expiry, checkout validation, digital ticket', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await boot(page)
  const ids = await page.evaluate(async () => {
    const m = (window as any).__inventory
    return m.SEATS.filter((s: any) => s.baseStatus === 'available' && s.sectionId === '104').slice(0, 3).map((s: any) => s.id)
  })
  await page.evaluate((ids) => (window as any).__store.getState().addSeatsToCart(ids), ids)
  // expire one hold
  await page.evaluate((id) => {
    const st = (window as any).__store
    st.setState({ holds: { ...st.getState().holds, [id]: Date.now() - 1000 } })
    st.getState().sweep()
  }, ids[0])
  expect(Object.keys((await state(page)).holds)).toEqual([ids[1], ids[2]])
  await page.getByRole('button', { name: /Open cart/ }).click()
  await expect(page.getByText('$298')).toBeVisible()
  await expect(page.getByText('$23.84')).toBeVisible()
  await expect(page.getByText('$321.84')).toBeVisible()
  await page.getByRole('button', { name: 'Checkout', exact: true }).click()
  await page.getByRole('button', { name: /^Pay/ }).click()
  await expect(page.getByText('Enter your full name')).toBeVisible()
  await page.getByLabel('Full name').fill('Ada Lovelace')
  await page.getByLabel('Email').fill('ada@example.com')
  await page.getByLabel('Phone').fill('+1 555 010 2030')
  await page.getByLabel(/Demo payment code/).fill('4242')
  await page.getByRole('button', { name: /^Pay/ }).click()
  await expect(page.getByAltText(/Digital pass/)).toBeVisible({ timeout: 20_000 })
  const st = await state(page)
  expect(st.orders).toHaveLength(1)
  expect(st.orders[0].total).toBe(321.84)
  expect(st.orders[0].reference).toMatch(/^AUR-DEMO-/)
  expect(Object.keys(st.holds)).toHaveLength(0)
  const dl = page.waitForEvent('download')
  await page.getByRole('link', { name: /Download ticket/ }).click()
  expect((await dl).suggestedFilename()).toMatch(/^AURENA-DEMO-.*\.png$/)
  // purchased seats can no longer be selected
  const again = await page.evaluate((id) => { const s = (window as any).__store.getState(); s.togglePick(id); return (window as any).__store.getState().picked }, ids[1])
  expect(again).toEqual([])
})

test('graphics quality switching, reduced effects', async ({ page }) => {
  await boot(page)
  await page.getByRole('button', { name: 'Graphics settings' }).click()
  await page.getByRole('button', { name: 'Low', exact: true }).click()
  expect((await state(page)).quality).toBe('low')
  await page.getByRole('button', { name: 'High', exact: true }).click()
  expect((await state(page)).quality).toBe('high')
  await page.getByRole('button', { name: 'Medium', exact: true }).click()
  expect((await state(page)).quality).toBe('medium')
  await page.getByLabel(/Reduced effects/).check()
  expect((await state(page)).reducedEffects).toBe(true)
})

test('filters reduce matching seats; 2D seat map books without WebGL picking', async ({ page }) => {
  await boot(page)
  await page.getByRole('button', { name: 'Filters' }).click()
  const before = await page.getByText(/matching seats available/).innerText()
  await page.getByRole('button', { name: 'Balcony' }).click()
  const after = await page.getByText(/matching seats available/).innerText()
  expect(parseInt(after.replace(/\D/g, ''))).toBeLessThan(parseInt(before.replace(/\D/g, '')))
  await page.getByRole('dialog', { name: 'Filters' }).getByRole('button', { name: 'Reset' }).click()
  await page.getByRole('button', { name: 'Done' }).click()
  await page.getByRole('button', { name: 'Seat map' }).click()
  await page.getByRole('gridcell', { name: /available/ }).first().click()
  expect((await state(page)).picked).toHaveLength(1)
})

test('reduced-motion preference gives instant camera moves', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1280, height: 800 } })
  const page = await ctx.newPage()
  await boot(page)
  const t0 = Date.now()
  await page.evaluate(() => (window as any).__director.goSection('207'))
  await cam(page, 'SECTION_VIEW')
  expect(Date.now() - t0).toBeLessThan(1500)
  await ctx.close()
})

test('mobile layout has no horizontal overflow and measures frame stats', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true })
  const page = await ctx.newPage()
  page.setDefaultTimeout(150_000)
  await boot(page)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.evaluate(() => (window as any).__director.goSection('104'))
  await cam(page, 'SECTION_VIEW')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.waitForTimeout(4000)
  const stats = await page.evaluate(() => (window as any).__AURENA__)
  mkdirSync('docs', { recursive: true })
  writeFileSync('docs/perf-headless-swiftshader.json', JSON.stringify({ note: 'Headless Chromium + SwiftShader (software GL). NOT representative of real GPUs.', ...stats, project: undefined }, null, 2))
  await ctx.close()
})
