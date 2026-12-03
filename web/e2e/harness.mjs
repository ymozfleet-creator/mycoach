// ブラウザでの自動確認の共通部品（デモモードで動かす。本番のデータには触れない）
// 使い方：cd web && npx vite build && node e2e/crawl.mjs && node e2e/flows.mjs
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const here = path.dirname(fileURLToPath(import.meta.url))
export const ROOT = path.resolve(here, '../..') // リポジトリのルート（app/ と index.html がある）

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' }

/** 静的ファイルを配信する小さなサーバー（127.0.0.1 のみ） */
export function serve() {
  const srv = http.createServer((req, res) => {
    const u = decodeURIComponent(new URL(req.url, 'http://x').pathname)
    let f = path.normalize(path.join(ROOT, u))
    if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end() }
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html')
    if (!fs.existsSync(f)) { res.writeHead(404); return res.end() }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' })
    fs.createReadStream(f).pipe(res)
  })
  return new Promise(ok => srv.listen(0, '127.0.0.1', () => ok({ base: `http://127.0.0.1:${srv.address().port}/app/`, close: () => srv.close() })))
}

/** Chrome を起動（CHROME で場所を指定できる。未指定ならインストール済みの Chrome を使う） */
export async function launch() {
  const opts = { args: ['--no-sandbox'] }
  if (process.env.CHROME) return chromium.launch({ ...opts, executablePath: process.env.CHROME })
  if (fs.existsSync('/usr/bin/google-chrome')) return chromium.launch({ ...opts, executablePath: '/usr/bin/google-chrome' })
  return chromium.launch({ ...opts, channel: 'chrome' })
}

/** 外部への通信（フォント・Googleログイン・天気など）はテストでは止める */
const LOCAL = /^http:\/\/127\.0\.0\.1:/

/** エラーを集めるページを作る */
export async function newPage(browser) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })
  await ctx.route('**/*', r => (LOCAL.test(r.request().url()) || r.request().url().startsWith('data:') ? r.continue() : r.abort()))
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(`pageerror: ${e.message}`))
  page.on('console', m => { if (m.type() === 'error' && !/net::ERR_FAILED|Failed to load resource/.test(m.text())) errors.push(`console: ${m.text()}`) })
  page.on('dialog', d => d.accept())
  return { page, errors, ctx }
}

const KEY = 'mcmt_demo_v13'
/** デモのデータを初期状態にして、指定の利用者でログインした状態にする */
export async function loginAs(page, base, uid, { reset = true, tip = false } = {}) {
  await page.goto(base)
  if (reset) { await page.evaluate(() => localStorage.clear()); await page.goto(base) }
  await page.waitForTimeout(400)
  let has = await page.evaluate(k => !!localStorage.getItem(k), KEY)
  if (!has) {
    // ログイン画面のデモボタンで、デモのデータを作る
    await page.getByRole('button', { name: 'チームの運営', exact: true }).click()
    await page.waitForTimeout(900)
  }
  await page.evaluate(({ k, uid, tip }) => {
    const d = JSON.parse(localStorage.getItem(k))
    d.auth = uid; localStorage.setItem(k, JSON.stringify(d)); localStorage.setItem('mcmt_mode', 'demo')
    // はじめての使い方は画面に重なるので、使い方そのものを確かめるとき（tip: true）以外は閉じた状態にする
    if (tip) localStorage.removeItem('mcmt_tip_match'); else localStorage.setItem('mcmt_tip_match', '1')
  }, { k: KEY, uid, tip })
  await page.goto(base + '#/'); await page.reload(); await page.waitForTimeout(1000)
  const now = await page.evaluate(k => JSON.parse(localStorage.getItem(k)).auth, KEY)
  if (now !== uid) throw new Error(`ログインの切り替えに失敗（${now}）`)
}

/** デモのデータを読む（確認用） */
export const demoDB = page => page.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), KEY)

/** 有効なURLの一覧（features.ts と nav.ts から読み取る） */
export function enabledRoutes() {
  const src = p => fs.readFileSync(path.join(ROOT, 'web/src/lib', p), 'utf8')
  const feats = Object.fromEntries([...src('features.ts').matchAll(/^\s+(\w+):\s*(true|false)/gm)].map(m => [m[1], m[2] === 'true']))
  return [...src('nav.ts').matchAll(/\['(\/[^']*)',\s*(?:'(\w+)'|null)\]/g)].filter(m => !m[2] || feats[m[2]]).map(m => m[1])
}

export const hashPath = page => new URL(page.url()).hash.replace(/^#/, '').split(/[?#]/)[0] || '/'
export const sleep = ms => new Promise(r => setTimeout(r, ms))
