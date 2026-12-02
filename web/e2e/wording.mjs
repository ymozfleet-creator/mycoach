// 画面の文言の確認：オフにした機能への言及や、「クラブ」表記の残りを探す
import { serve, launch, newPage, loginAs, enabledRoutes } from './harness.mjs'

const ROLES = [['チーム運営', 'demo-admin', ['k1', 'k2', 'k3']], ['指導者', 'demo-coach', ['k2', 'k4']], ['準備中の指導者', 'demo-free', []]]
// オフにした機能を思わせる言葉（チーム名などの固有名詞は除く）
const WORDS = /会費|出欠|会員|選手の|暑さ指数|保護者・生徒|予定を|予定の|(?<![地域総合型ルボー])クラブ(?!チーム)/g
const { base, close } = await serve()
const browser = await launch()
const found = new Map()
for (const [name, uid, threads] of ROLES) {
  const { page, ctx } = await newPage(browser)
  await loginAs(page, base, uid)
  for (const p of [...enabledRoutes().filter(r => !r.includes(':')), ...threads.map(t => `/requests/${t}`)]) {
    await page.goto(base + '#' + p); await page.waitForTimeout(600)
    const t = await page.locator('body').innerText()
    for (const line of t.split('\n')) {
      if (/バスケットボールクラブ|地域クラブ/.test(line) && !line.replace(/[^\s]*バスケットボールクラブ|地域クラブ/g, '').match(WORDS)) continue
      const m = line.match(WORDS)
      if (m) { const k = `${line.trim().slice(0, 70)}`; if (!found.has(k)) found.set(k, `[${name}] ${p}`) }
    }
  }
  await ctx.close()
}
await browser.close(); close()
for (const [line, where] of found) console.log(`${where}：${line}`)
console.log(`該当 ${found.size}件`)
