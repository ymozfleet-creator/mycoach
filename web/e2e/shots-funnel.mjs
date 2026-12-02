// 登録までの動線を、初めて来た人の目線で1画面ずつ撮る（チーム・指導者）
import { serve, launch, newPage, loginAs } from './harness.mjs'
import fs from 'node:fs'
const out = process.argv[2] || '/tmp/funnel'; fs.mkdirSync(out, { recursive: true })
const { base, close } = await serve(); const b = await launch()
const root = base.replace(/app\/$/, '')
const shot = async (page, name, full = true) => { await page.waitForTimeout(700); await page.screenshot({ path: `${out}/${name}.png`, fullPage: full }); console.log('SHOT', name) }
const { page, errors, ctx } = await newPage(b)
// 1) 紹介ページ → アプリ（初めての人）
await page.goto(root + 'index.html'); await shot(page, '01-lp', false)
console.log('LP CTA:', await page.locator('.hero .ctas a').evaluateAll(a => a.map(x => `${x.textContent.trim()} -> ${x.getAttribute('href')}`)))
await page.goto(base); await page.evaluate(() => localStorage.clear()); await page.goto(base); await shot(page, '02-app-first', true)
// 2) チーム：登録の流れ
await loginAs(page, base, 'demo-newteam'); await shot(page, 't1-onboard0')
await page.getByPlaceholder('例：加藤 由美').fill('山田 太郎'); await page.locator('input[type=checkbox]').check()
await page.getByRole('button', { name: '次へ' }).click(); await shot(page, 't2-onboard1')
await page.getByPlaceholder('例：中野区 地域バスケットボールクラブ').fill('江古田サッカー少年団'); await page.getByPlaceholder('例：江原小学校 体育館').fill('江原小学校 校庭')
await page.getByRole('button', { name: 'チームを登録' }).click(); await page.waitForTimeout(1500); await shot(page, 't3-after', false)
// 3) 指導者：登録の流れ
await loginAs(page, base, 'demo-newcoach'); 
await page.getByPlaceholder('例：加藤 由美').fill('鈴木 花子'); await page.getByText('指導者（チームを探す）').click(); await page.locator('input[type=checkbox]').check()
await page.getByRole('button', { name: '次へ' }).click(); await shot(page, 'c2-onboard1')
await page.getByRole('button', { name: '登録する' }).click(); await page.waitForTimeout(1500); await shot(page, 'c3-after', false)
await page.goto(base + '#/match'); await shot(page, 'c4-match', false)
console.log('errors', errors); await ctx.close(); await b.close(); close()
