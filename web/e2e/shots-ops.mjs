// 運営コンソールの各タブのスクリーンショット（確認用）
import { serve, launch, newPage, loginAs } from './harness.mjs'
import fs from 'node:fs'
const out = process.argv[2] || '/tmp/ops'; fs.mkdirSync(out, { recursive: true })
const { base, close } = await serve(); const b = await launch()
const { page, ctx, errors } = await newPage(b)
await loginAs(page, base, 'demo-admin')
for (const t of ['home', 'users', 'review', 'deals', 'inbox']) {
  await page.goto(base + '#/ops?tab=' + t); await page.waitForTimeout(1000)
  await page.screenshot({ path: `${out}/${t}.png`, fullPage: true })
}
await page.goto(base + '#/ops?tab=users'); await page.waitForTimeout(800)
await page.getByText('中島 大和').first().click(); await page.waitForTimeout(600)
await page.screenshot({ path: `${out}/user-sheet.png` })
console.log('errors', errors); await ctx.close(); await b.close(); close()
