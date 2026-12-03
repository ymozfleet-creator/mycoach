// 紹介ページ全体を複数の幅で撮る（改行位置の確認用）
import { serve, launch } from './harness.mjs'
const { base, close } = await serve(); const b = await launch()
const root = base.replace(/app\/$/, '')
for (const w of [360, 390, 768, 1280]) {
  const ctx = await b.newContext({ viewport: { width: w, height: 900 }, serviceWorkers: 'block' })
  await ctx.route('**/*', r => (/^http:\/\/127\.0\.0\.1:/.test(r.request().url()) || r.request().url().startsWith('data:') ? r.continue() : r.abort()))
  const p = await ctx.newPage()
  await p.goto(root + 'index.html'); await p.waitForTimeout(800)
  await p.evaluate(() => { document.querySelectorAll('.rv').forEach(e => e.classList.add('in')); document.getElementById('mcta')?.remove() })
  await p.waitForTimeout(2200)
  await p.screenshot({ path: `/tmp/lpfull-${w}.png`, fullPage: true })
  if (w <= 390) { await p.goto(base); await p.evaluate(() => localStorage.clear()); await p.goto(base); await p.waitForTimeout(2400); await p.screenshot({ path: `/tmp/login-${w}.png` }) }
  await ctx.close()
}
await b.close(); close()
