// 主要な画面を、使う順番どおりに撮影する（チーム・指導者・運営事務局）。画面確認・資料用
import { serve, launch, newPage, loginAs } from './harness.mjs'
import fs from 'node:fs'
const out = process.argv[2] || '/tmp/all'; fs.mkdirSync(out, { recursive: true })
const { base, close } = await serve(); const b = await launch()
const root = base.replace(/app\/$/, '')
const list = []
const { page, ctx, errors } = await newPage(b)
const hide = () => page.evaluate(() => { const e = document.querySelector('.bg-amber-400'); if (e) e.style.display = 'none' })
async function shot(group, title) {
  await page.waitForTimeout(900); await hide()
  const f = `${out}/${group}-${String(list.filter(x => x.group === group).length + 1).padStart(2, '0')}.png`
  await page.screenshot({ path: f }); list.push({ group, title, f }); console.log('SHOT', group, title)
}
const go = async h => { await page.goto(base + '#' + h); await page.waitForTimeout(700) }

// チーム
await page.goto(root + 'index.html'); await page.evaluate(() => { localStorage.clear(); sessionStorage.clear() })
await page.waitForTimeout(800); await page.screenshot({ path: `${out}/lp.png` }); list.push({ group: 'team', title: '紹介ページ', f: `${out}/lp.png` })
await page.getByRole('link', { name: 'チームの方：指導者を探す →' }).click(); await shot('team', 'ログイン（はじめて使う）')
await loginAs(page, base, 'demo-newteam', { reset: false, tip: true })
await page.getByPlaceholder('例：加藤 由美').fill('山田 太郎')
await page.getByPlaceholder('例：中野区 地域バスケットボールクラブ').fill('江古田サッカー少年団')
await shot('team', 'チームの登録（1画面）')
await page.getByRole('button', { name: '同意して登録する（無料）' }).click(); await page.waitForTimeout(1500)
await shot('team', '登録直後（はじめてだけ使い方）')
await page.getByRole('button', { name: 'わかった' }).click(); await shot('team', '指導者をさがす（最初の画面）')
await loginAs(page, base, 'demo-admin')
await go('/match'); await shot('team', '指導者をさがす（応募あり）')
await page.locator('button[aria-label="詳しく見る"]').click(); await page.waitForTimeout(600); await shot('team', '相性の内訳')
await page.keyboard.press('Escape'); await go('/talk'); await shot('team', 'やりとり')
await go('/requests/k3'); await shot('team', '応募への返事')
await page.getByRole('button', { name: '採用する', exact: true }).click(); await page.waitForTimeout(1200); await shot('team', 'マッチング成立')
await page.getByRole('button', { name: '閉じる' }).click()
await go('/more'); await shot('team', 'マイページ')
await go('/posts'); await shot('team', '募集の管理')

// 指導者
await loginAs(page, base, 'demo-newcoach', { tip: true })
await page.getByRole('radio', { name: /^指導者として登録/ }).click(); await page.waitForTimeout(500)
await page.getByPlaceholder('例：加藤 由美').fill('鈴木 花子'); await page.locator('main button, button').filter({ hasText: /^バスケットボール$/ }).first().click({ timeout: 8000 }).catch(async () => { await page.screenshot({ path: '/tmp/dbg-coach.png' }); throw new Error('chip') })
await shot('coach', '指導者の登録（1画面）')
await page.getByRole('button', { name: '同意して登録する（無料）' }).click(); await page.waitForTimeout(1500); await shot('coach', '登録直後（はじめてだけ使い方）')
await page.getByRole('button', { name: 'わかった' }).click(); await shot('coach', '募集をさがす（準備の帯1本）')
await go('/training'); await shot('coach', '安全研修')
await loginAs(page, base, 'demo-coach')
await go('/match'); await shot('coach', '募集をさがす（準備済み）')
await go('/talk'); await shot('coach', 'やりとり')
await go('/requests/k4'); await shot('coach', '依頼への返事')
await go('/more'); await shot('coach', 'マイページ')

// 運営事務局
await loginAs(page, base, 'demo-admin')
for (const [t, title] of [['home', '概要'], ['users', '利用者']]) { await go('/ops?tab=' + t); await shot('ops', title) }
await page.getByText('中島 大和').first().click(); await page.waitForTimeout(500); await shot('ops', '利用者の詳細・利用停止')
for (const [t, title] of [['review', '審査・通報'], ['deals', '取引']]) { await go('/ops?tab=' + t); await shot('ops', title) }
await go('/ops?tab=inbox'); await shot('ops', 'お問い合わせ・監査ログ')

fs.writeFileSync(`${out}/list.json`, JSON.stringify(list, null, 1))
console.log('errors', errors); await ctx.close(); await b.close(); close()
