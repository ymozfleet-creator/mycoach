// マッチング画面のスクリーンショット（デザイン確認用）
import { serve, launch, newPage, loginAs } from './harness.mjs'
const out = process.argv[2] || '/tmp/match'
import fs from 'node:fs'; fs.mkdirSync(out, { recursive: true })
const { base, close } = await serve(); const b = await launch()
for (const [n, uid] of [['team', 'demo-admin'], ['coach', 'demo-coach']]) {
  const { page, ctx } = await newPage(b)
  await loginAs(page, base, uid)
  for (const [k, h] of [['swipe', '/match'], ['list', '/match?tab=list'], ['thread', n === 'team' ? '/requests/k3' : '/requests/k4']]) {
    await page.goto(base + '#' + h); await page.waitForTimeout(900)
    await page.screenshot({ path: `${out}/${n}-${k}.png`, fullPage: k !== 'swipe' })
  }
  await ctx.close()
}
await b.close(); close()
