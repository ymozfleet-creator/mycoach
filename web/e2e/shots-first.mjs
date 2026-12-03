// 最初の画面（紹介ページ・アプリの入口）を、スマホとパソコンの幅で撮る
import { serve, launch } from './harness.mjs'
import { chromium } from 'playwright-core'
const { base, close } = await serve(); const b = await launch(); void chromium
const root = base.replace(/app\/$/, '')
const errs = []
for (const [w, h, n] of [[390, 844, 'mob'], [1280, 800, 'desk']]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' })
  await ctx.route('**/*', r => (/^http:\/\/127\.0\.0\.1:/.test(r.request().url()) || r.request().url().startsWith('data:') ? r.continue() : r.abort()))
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message))
  await p.goto(root + "index.html"); await p.waitForTimeout(2600); await p.screenshot({ path: `/tmp/first-lp-${n}.png` })
  await p.goto(base); await p.evaluate(() => localStorage.clear()); await p.goto(base); await p.waitForTimeout(2600); await p.screenshot({ path: `/tmp/first-app-${n}.png` })
  await ctx.close()
}
console.log('errors', errs); await b.close(); close()
