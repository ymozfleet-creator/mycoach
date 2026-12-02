// 全立場 × 全画面 × 全ボタンの巡回。エラー・空白画面・無効なURLへの遷移を検出する
import { serve, launch, newPage, loginAs, enabledRoutes, hashPath } from './harness.mjs'

const ROLES = [
  { name: 'チーム運営', uid: 'demo-admin', threads: ['k1', 'k2', 'k3'] },
  { name: '指導者（審査済み）', uid: 'demo-coach', threads: ['k2', 'k4'] },
  { name: '指導者（準備中）', uid: 'demo-free', threads: [] },
  { name: '保護者（既存アカウント）', uid: 'demo-member', threads: [] },
  { name: '学校（既存アカウント）', uid: 'demo-school', threads: [] },
]
// 押すとログイン状態が変わる・外部へ出るボタンは押さない
const SKIP = /デモを終了|ログアウト|利用規約|Google|ホーム画面に追加/
const routes = enabledRoutes()
const toVisit = r => r.flatMap(p => p === '/requests/:id' ? [] : [p])

const { base, close } = await serve()
const browser = await launch()
const problems = []
const note = (role, where, what) => { problems.push(`[${role}] ${where}: ${what}`) }
let pages = 0, clicks = 0

for (const role of ROLES) {
  const paths = [...toVisit(routes), ...role.threads.map(id => `/requests/${id}`)]
  const { page, errors, ctx } = await newPage(browser)
  await loginAs(page, base, role.uid)
  for (const p of paths) {
    errors.length = 0
    await page.goto(base + '#' + p); await page.waitForTimeout(700)
    pages++
    const main = (await page.locator('main').innerText().catch(() => '')).trim()
    if (!main) note(role.name, p, '画面が空白')
    for (const e of errors) note(role.name, p, e)
    // ボタンを1つずつ押す（毎回その画面を開き直す）
    const n = await page.locator('main button:visible').count()
    for (let i = 0; i < n; i++) {
      await page.goto(base + '#' + p); await page.waitForTimeout(350)
      const btn = page.locator('main button:visible').nth(i)
      if (!(await btn.count())) continue
      const label = ((await btn.getAttribute('aria-label')) || (await btn.innerText().catch(() => '')) || '').trim().replace(/\s+/g, ' ').slice(0, 30)
      if (SKIP.test(label) || (await btn.isDisabled())) continue
      errors.length = 0
      await btn.click({ timeout: 2000 }).catch(e => note(role.name, p, `「${label}」を押せない：${e.message.split('\n')[0]}`))
      await page.waitForTimeout(450)
      clicks++
      const to = hashPath(page)
      const ok = routes.some(r => r === to || (r.includes(':') && new RegExp('^' + r.replace(/:\w+/g, '[^/]+') + '$').test(to)))
      if (!ok) note(role.name, p, `「${label}」で無効なURLへ移動：${to}`)
      for (const e of errors) note(role.name, p, `「${label}」：${e}`)
      if (!(await page.locator('main').count())) { note(role.name, p, `「${label}」でログイン画面に戻った`); await loginAs(page, base, role.uid, { reset: false }) }
      await page.keyboard.press('Escape').catch(() => {})
    }
  }
  // 下のタブもすべて押す
  for (const t of await page.locator('nav a').all()) { errors.length = 0; await t.click(); await page.waitForTimeout(400); for (const e of errors) note(role.name, 'タブ', e) }
  await ctx.close()
}
await browser.close(); close()
console.log(`画面 ${pages}／ボタン ${clicks} を確認`)
if (problems.length) { console.log(`問題 ${problems.length}件`); for (const x of [...new Set(problems)]) console.log(' - ' + x); process.exit(1) }
console.log('問題なし')
