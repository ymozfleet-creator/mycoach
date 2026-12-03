// 主要な流れの通しテスト（デモモード）。1つでも期待と違えば終了コード1で終わる
import path from 'node:path'
import { serve, launch, newPage, loginAs, demoDB, ROOT, hashPath } from './harness.mjs'
import fs from 'node:fs'

// 安全研修の正解（Training.tsx の QUIZ から、正解の選択肢の文言を読み取る）
const QUIZ_ANS = [...fs.readFileSync(path.join(ROOT, 'web/src/screens/Training.tsx'), 'utf8').matchAll(/a: \[([^\]]+)\], ok: (\d)/g)].map(m => [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1])[+m[2]])
const ID_IMG = path.join(ROOT, 'web/e2e/fixtures/dummy-id.jpg')

const { base, close } = await serve()
const browser = await launch()
const results = []
let current = ''
const check = (cond, what) => { results.push({ ok: !!cond, what: `${current}：${what}` }); if (!cond) console.log('  ✗ ' + what) }

let nfail = 0
async function flow(name, fn) {
  if (process.env.ONLY && !name.includes(process.env.ONLY)) return
  current = name
  console.log('▶ ' + name)
  const { page, errors, ctx } = await newPage(browser)
  try { await fn(page) } catch (e) {
    const shot = `/tmp/e2e-fail-${++nfail}.png`; await page.screenshot({ path: shot }).catch(() => {})
    check(false, `途中で止まった（${hashPath(page)}、画面 ${shot}）：${e.message.split('\n')[0]}`)
  }
  for (const e of errors) check(false, e)
  await ctx.close()
}
const go = async (page, h) => { await page.goto(base + '#' + h); await page.waitForTimeout(700) }
const click = async (page, name, opts = {}) => { await page.getByRole('button', { name, exact: true, ...opts }).first().click(); await page.waitForTimeout(700) }
const text = page => page.locator('body').innerText()
const kOf = (db, id) => db.contracts.find(x => x.id === id) || {}
const switchUser = async (page, uid) => loginAs(page, base, uid, { reset: false })

// 指導者のスワイプ画面で、指定の募集が一番上に来るまで見送り、応募する
async function applyTo(page, title) {
  for (let i = 0; i < 12; i++) {
    const card = page.locator('[aria-label="スワイプして選ぶカード"]')
    if (!(await card.count())) return false
    const top = await card.innerText()
    if (top.includes(title)) { await page.locator('button[aria-label="応募"]').click(); await page.waitForTimeout(400); return (await page.locator('body').innerText()).includes('応募しました') }
    const pass = page.locator('button[aria-label="見送る"]')
    if (!(await pass.count())) return false
    await pass.click(); await page.waitForTimeout(500)
  }
  return false
}

await flow('募集→応募→採用→メッセージ→支払い→送金→終了→評価', async page => {
  const T = 'テスト募集：日曜午後の練習'
  await loginAs(page, base, 'demo-admin')
  await go(page, '/posts')
  await page.locator('button[aria-label="募集を出す"]').click(); await page.waitForTimeout(500)
  await page.getByPlaceholder('例：土曜午前の練習を担当できる方').fill(T)
  await click(page, '日')
  await click(page, '募集を公開する')
  let db = await demoDB(page)
  const post = (db.posts || []).find(p => p.title === T)
  check((await text(page)).includes(T), '募集が一覧に出る')
  check(post && post.clubKind === '地域クラブ', '募集にチームの種類が入る')

  // チームにまだ所属していない、審査済みの指導者で応募する
  const COACH = 'c2' // 審査済み・研修修了・未所属
  await switchUser(page, COACH)
  await go(page, '/match')
  check(await applyTo(page, T), '指導者のスワイプに募集が出て応募できる')
  db = await demoDB(page)
  const k = Object.values(db.contracts).find(x => x.title === T && x.coach === COACH)
  if (process.env.DEBUG) console.log('DEBUG', db.auth, JSON.stringify(db.contracts.slice(-2)), (await text(page)).split('\n').filter(l => l.includes('応募')).join(' / '))
  check(k && k.status === 'proposed' && k.by === COACH, '応募が記録される')
  if (!k) return

  await switchUser(page, 'demo-admin')
  await go(page, '/')
  check(hashPath(page) === '/match', 'アプリを開くとすぐ「さがす」画面')
  check(await page.locator('nav a[href="#/talk"] .bg-red-500').count(), '下の「やりとり」に返事が必要な件数が出る')
  check((await page.locator('nav').innerText()).replace(/\d/g, '').split('\n').filter(Boolean).join('/') === 'さがす/やりとり/マイページ', '下のタブは「さがす・やりとり・マイページ」の3つ')
  await go(page, '/talk')
  check((await text(page)).includes('返事が必要') && (await text(page)).includes('指導者から応募'), 'やりとりに応募が出る')
  await go(page, `/requests/${k.id}`)
  check((await text(page)).includes('返事をしてください'), 'いまの状態が「返事をしてください」と表示される')
  await click(page, '採用する')
  check(await page.getByRole('dialog', { name: 'マッチング成立' }).count(), '採用すると「マッチング成立！」が出る')
  await click(page, '閉じる')
  check((await page.locator('main').innerText()).includes('指導中'), 'いまの状態が「指導中」に進む')
  db = await demoDB(page)
  check(kOf(db, k.id).status === 'active', '採用で指導中になる')
  check(db.clubs[k.clubId].coachUids.includes(COACH), '採用した指導者がチームに加わる')
  await page.getByPlaceholder('メッセージを入力').fill('テストのメッセージです'); await page.locator('button[aria-label="送信"]').click(); await page.waitForTimeout(600)
  check((await text(page)).includes('テストのメッセージです'), 'メッセージを送れる')

  await click(page, '謝金を支払う')
  await page.getByRole('button', { name: /カードで支払う/ }).click(); await page.waitForTimeout(900)
  db = await demoDB(page)
  const pays = Object.values(db.payments || {}).flat().filter(p => p.contractId === k.id)
  check(pays.length === 1, '支払いが1件記録される')
  check(pays[0] && pays[0].amount === Math.round(k.fee * 1.1) && pays[0].net === Math.round(k.fee * 0.8), `金額が正しい（支払 ${pays[0]?.amount}／受取 ${pays[0]?.net}）`)
  await page.getByRole('button', { name: '送金する', exact: true }).first().click(); await page.waitForTimeout(800)
  db = await demoDB(page)
  check(Object.values(db.payments || {}).flat().find(p => p.contractId === k.id)?.released, '送金できる')

  await switchUser(page, COACH)
  await go(page, `/requests/${k.id}`)
  check((await text(page)).includes('テストのメッセージです'), '指導者にメッセージが届く')
  await go(page, '/earnings')
  check((await text(page)).includes(T) || (await text(page)).includes('4,800'), '指導者の謝金の記録に出る')

  await switchUser(page, 'demo-admin')
  await go(page, `/requests/${k.id}`)
  await click(page, '指導を終了する'); await click(page, '終了する')
  check((await page.locator('main').innerText()).includes('終了'), '終了でいまの状態が「終了」になる')
  db = await demoDB(page)
  check(kOf(db, k.id).status === 'completed', '指導を終了できる')
  await page.locator('button[aria-label="5点"], button[aria-label="星5"], button[aria-label*="5"]').first().click().catch(() => {})
  await click(page, '評価を送る')
  db = await demoDB(page)
  check(kOf(db, k.id).reviewed, '評価を送れる')
  check(!(await text(page)).includes('指導者を評価する'), '評価のあとは評価ボタンが消える')
})

await flow('チームが指導者に依頼→指導者が引き受ける', async page => {
  await loginAs(page, base, 'demo-admin')
  await go(page, '/match')
  const before = Object.keys((await demoDB(page)).contracts).length
  const topCard = () => page.locator('[aria-label="スワイプして選ぶカード"]').innerText()
  for (let i = 0; i < 8 && (await topCard()).includes('相手もあなたに興味あり'); i++) { await page.locator('button[aria-label="見送る"]').click(); await page.waitForTimeout(500) }
  const likeBtn = page.locator('main button[aria-label]').filter({ hasNot: page.locator('xx') })
  const labels = await page.locator('main button[aria-label]').evaluateAll(b => b.map(x => x.getAttribute('aria-label')))
  const like = labels.find(l => /依頼|応募/.test(l)); void likeBtn
  await page.locator(`main button[aria-label="${like}"]`).click(); await page.waitForTimeout(900)
  let db = await demoDB(page)
  const k = Object.values(db.contracts).filter(x => x.by === 'demo-admin' && x.status === 'proposed').sort((a, b) => b.at - a.at)[0]
  check(Object.keys(db.contracts).length === before + 1 && k, '依頼が記録される')
  if (!k) return
  await switchUser(page, k.coach)
  await go(page, '/talk')
  check((await text(page)).includes('返事が必要'), '指導者の「やりとり」に依頼が出る')
  await go(page, `/requests/${k.id}`)
  await click(page, '引き受ける')
  check(await page.getByRole('dialog', { name: 'マッチング成立' }).count(), '引き受けると「マッチング成立！」が出る')
  await click(page, 'メッセージを送る')
  check(!(await page.getByRole('dialog', { name: 'マッチング成立' }).count()), '「メッセージを送る」で成立画面が閉じる')
  db = await demoDB(page)
  check(kOf(db, k.id).status === 'active', '引き受けで指導中になる')
  check(db.clubs[k.clubId].coachUids.includes(k.coach), '引き受けた指導者がチームに加わる')
})

await flow('依頼をお断りする・やりとりの表示', async page => {
  await loginAs(page, base, 'demo-coach')
  await go(page, '/requests/k4')
  await click(page, 'お断りする')
  const db = await demoDB(page)
  check(kOf(db, 'k4').status === 'declined', 'お断りできる')
  check(!(await page.getByRole('button', { name: '引き受ける' }).count()), 'お断り後は返事ボタンが消える')
  await go(page, '/match?tab=list')
  check(hashPath(page) === '/talk', '古いURL（/match?tab=list）はやりとりの画面へ移る')
  check(!(await text(page)).includes('返事をしてください'), '返事待ちの一覧から消える')
})

await flow('準備中の指導者：プロフィール→本人確認→研修→審査→応募', async page => {
  await loginAs(page, base, 'demo-free')
  await go(page, '/match')
  await page.locator('button[aria-label="応募"]').click(); await page.waitForTimeout(500)
  check((await text(page)).includes('本人確認と安全研修が終わると応募できます'), '準備前は応募できない案内が出る')

  await go(page, '/coach-profile')
  await page.getByPlaceholder('指導歴、得意な指導、子どもと接するときに大切にしていること').fill('中学校で5年間バスケットボールを指導してきました。基礎を大切にしています。')
  await click(page, '保存する')
  check(((await demoDB(page)).users['demo-free'].bio || '').length > 20, 'プロフィールを保存できる')

  await go(page, '/verify')
  await page.locator('input[type=file]').first().setInputFiles(ID_IMG); await page.waitForTimeout(1200)
  for (const c of await page.locator('input[type=checkbox]').all()) await c.check()
  await click(page, '提出する')
  check((await demoDB(page)).users['demo-free'].verified === 'pending', '本人確認を提出できる')

  await go(page, '/training')
  await click(page, '確認テストへ進む')
  check(QUIZ_ANS.length === 6, '研修の問題を読み取れる')
  for (const ans of QUIZ_ANS) { await page.getByRole('button', { name: ans, exact: true }).click(); await page.waitForTimeout(150) }
  await click(page, '採点する')
  check((await demoDB(page)).users['demo-free'].training, '安全研修を修了できる')

  await switchUser(page, 'demo-admin')
  await go(page, '/ops')
  await page.getByText('本人確認の審査待ち').click(); await page.waitForTimeout(600)
  check(new URL(page.url()).hash.includes('tab=review'), '概要の「審査待ち」から審査の画面へ移動できる')
  await page.getByText('小林 拓也').first().click(); await page.waitForTimeout(600)
  await click(page, '本人確認を承認する')
  check((await demoDB(page)).users['demo-free'].verified === 'approved', '事務局が承認できる')

  await switchUser(page, 'demo-free')
  await go(page, '/match')
  await page.locator('button[aria-label="応募"]').click(); await page.waitForTimeout(900)
  const k = Object.values((await demoDB(page)).contracts).find(x => x.coach === 'demo-free')
  check(k && k.status === 'proposed', '承認後は応募できる')
})

await flow('チームの追加・切り替え・追加したチームで募集', async page => {
  await loginAs(page, base, 'demo-admin')
  await go(page, '/more')
  await page.getByText('チームを追加する（複数チームの運営・運営団体向け）').click(); await page.waitForTimeout(400)
  await page.getByPlaceholder('例：中野区 地域バスケットボールクラブ').last().fill('テスト少年サッカー団')
  await page.locator('[role=dialog] select, .fixed select').first().selectOption('少年団').catch(() => {})
  await click(page, '追加する')
  let db = await demoDB(page)
  const c = Object.values(db.clubs).find(x => x.name === 'テスト少年サッカー団')
  check(c, 'チームを追加できる')
  check(db.users['demo-admin'].clubIds.length === 2, '自分のチーム一覧に入る')
  await go(page, '/more')
  check((await page.locator('main').innerText()).includes('チームの運営・テスト少年サッカー団'), '追加したチームに切り替わる')
  await go(page, '/more')
  check((await text(page)).includes('中野区 地域バスケットボールクラブ'), '切り替え一覧にチーム名が出る')
  await go(page, '/posts')
  check((await text(page)).includes('募集はまだありません') || !(await text(page)).includes('土曜午前の練習を担当できる方'), '追加したチームの募集は別になる')
  await page.getByText('中野区 地域バスケットボールクラブ').count()
  await go(page, '/more'); await page.getByRole('button', { name: /中野区 地域バスケットボールクラブ/ }).first().click(); await page.waitForTimeout(600)
  await go(page, '/more')
  check((await page.locator('main').innerText()).includes('チームの運営・中野区 地域バスケットボールクラブ'), '元のチームに戻せる')
})

await flow('ボタンの言葉・相性の内訳・やりとり一覧の進み具合', async page => {
  await loginAs(page, base, 'demo-admin')
  await go(page, '/match')
  const t = await page.locator('main').innerText()
  check(t.includes('見送る') && t.includes('詳しく') && t.includes('戻す'), 'ボタンの下に言葉が出る')
  check(t.includes('成立させる'), '応募済みの指導者では♥が「成立させる」になる')
  check(!(await page.locator('[aria-label="スワイプして選ぶカード"] [aria-label="相性の内訳"]').count()), 'カードは簡潔（相性の内訳は「詳しく」の中だけ）')
  check(/\d+\.\dkm・/.test(await page.locator('[aria-label="スワイプして選ぶカード"]').innerText()), 'カードに「距離・曜日・謝金」が1行で出る')
  await page.locator('button[aria-label="詳しく見る"]').click(); await page.waitForTimeout(500)
  const sh = await page.locator('body').innerText()
  check(['距離', '活動日', '得意分野', '年代・方針', '実績・信頼'].every(x => sh.includes(x)) && /合計\s*\d+\s*\/\s*100点/.test(sh), '詳しく見るで内訳の点数が出る')
  await page.keyboard.press('Escape'); await go(page, '/talk')
  check((await text(page)).includes('返事が必要') && !(await page.locator('main [aria-label^="マッチングの進み具合"]').count()), 'やりとり一覧は状況ごとにまとまり、段階表示はない')
  await loginAs(page, base, 'demo-coach')
  await go(page, '/match')
  const c = await page.locator('main').innerText()
  check(c.includes('成立させる') || c.includes('応募する'), '指導者側の♥にも言葉が出る')
})

await flow('指導者がスワイプで依頼に♥→その場でマッチング成立', async page => {
  await loginAs(page, base, 'demo-coach')
  await go(page, '/match')
  const card = page.locator('[aria-label="スワイプして選ぶカード"]')
  for (let i = 0; i < 6 && !(await card.innerText()).includes('相手もあなたに興味あり'); i++) { await page.locator('button[aria-label="見送る"]').click(); await page.waitForTimeout(400) }
  check((await card.innerText()).includes('相手もあなたに興味あり'), '依頼が届いているチームのカードに「相手もあなたに興味あり」が出る')
  await page.locator('button[aria-label="応募"]').click(); await page.waitForTimeout(1500)
  check(await page.getByRole('dialog', { name: 'マッチング成立' }).count(), 'スワイプで♥すると「マッチング成立！」が出る')
  check(kOf(await demoDB(page), 'k4').status === 'active', '依頼が指導中になる')
  if (await page.getByRole('dialog', { name: 'マッチング成立' }).count()) { await click(page, 'メッセージを送る'); check(hashPath(page) === '/requests/k4', '「メッセージを送る」でやりとりの画面へ') }
})


await flow('紹介ページ→チームとして1画面で登録→すぐ指導者を探せる', async page => {
  const root = base.replace(/app\/$/, '')
  await page.goto(root + 'index.html'); await page.evaluate(() => { localStorage.clear(); sessionStorage.clear() })
  await page.getByRole('link', { name: 'チームの方：指導者を探す →' }).click(); await page.waitForTimeout(1200)
  check((await page.getByRole('tab', { name: 'はじめて使う' }).getAttribute('aria-selected')) === 'true' && (await page.getByRole('button', { name: '登録してはじめる' }).count()), 'ログイン画面が「はじめて使う」で開く')
  await loginAs(page, base, 'demo-newteam', { reset: false, tip: true })
  check((await page.getByRole('radio', { name: /^チームとして登録/ }).getAttribute('aria-checked')) === 'true', '紹介ページで選んだ「チーム」が最初から選ばれている')
  check(!(await page.getByRole('button', { name: '次へ' }).count()), '登録は1画面だけ（「次へ」がない）')
  const reg = page.getByRole('button', { name: '同意して登録する（無料）' })
  check(await reg.isDisabled(), '必須の入力が済むまで登録ボタンは押せない')
  await page.getByPlaceholder('例：加藤 由美').fill('山田 太郎')
  await page.getByPlaceholder('例：中野区 地域バスケットボールクラブ').fill('江古田サッカー少年団')
  check(!(await reg.isDisabled()), 'お名前とチーム名だけで登録できる（種目・地域は選択済み）')
  await page.getByRole('button', { name: /^あとで設定できる項目/ }).click(); await page.waitForTimeout(300)
  await page.locator('main select, select').nth(2).selectOption('少年団')
  await page.getByPlaceholder('例：江原小学校 体育館').fill('江原小学校 校庭')
  await reg.click(); await page.waitForTimeout(1200)
  const c = Object.values((await demoDB(page)).clubs).find(x => x.name === '江古田サッカー少年団')
  check(c && c.kind === '少年団', 'あとで設定できる項目も一緒に登録できる')
  check(hashPath(page) === '/match', '登録が終わるとマッチング画面が開く')
  check((await text(page)).includes('使い方はかんたん3つだけ') && (await text(page)).includes('♥で依頼'), 'はじめての使い方（チーム向け）が出る')
})

await flow('最小限の入力だけでチーム登録（任意項目なし）', async page => {
  await loginAs(page, base, 'demo-newteam2')
  await page.getByRole('radio', { name: /^チームとして登録/ }).click()
  await page.getByPlaceholder('例：加藤 由美').fill('佐々木 誠')
  await page.getByPlaceholder('例：中野区 地域バスケットボールクラブ').fill('テスト最小チーム')
  await click(page, '同意して登録する（無料）'); await page.waitForTimeout(1200)
  const c = Object.values((await demoDB(page)).clubs).find(x => x.name === 'テスト最小チーム')
  check(c && c.kind === '地域クラブ' && Array.isArray(c.venues), '活動場所なしでも登録でき、種類は「地域クラブ」になる')
  check(hashPath(page) === '/match', '登録後すぐマッチング画面')
})

await flow('紹介ページ→指導者として1画面で登録→すぐ募集が見える', async page => {
  const root = base.replace(/app\/$/, '')
  await page.goto(root + 'index.html'); await page.evaluate(() => { localStorage.clear(); sessionStorage.clear() })
  await page.getByRole('link', { name: '指導者の方：無料で登録' }).click(); await page.waitForTimeout(1200)
  await loginAs(page, base, 'demo-newcoach', { reset: false, tip: true })
  check((await page.getByRole('radio', { name: /^指導者として登録/ }).getAttribute('aria-checked')) === 'true', '紹介ページで選んだ「指導者」が最初から選ばれている')
  await page.getByPlaceholder('例：加藤 由美').fill('鈴木 花子')
  check(await page.getByRole('button', { name: '同意して登録する（無料）' }).isDisabled(), '種目を選ぶまで登録できない')
  await click(page, 'ほかの種目 ＋'); await click(page, 'ラグビー')
  await click(page, '同意して登録する（無料）'); await page.waitForTimeout(1200)
  const u = (await demoDB(page)).users['demo-newcoach']
  check(u && u.role === 'coach' && u.sports.includes('ラグビー') && u.days.join() === '6,0', '種目と地域だけで登録できる（曜日は土日）')
  check(hashPath(page) === '/match', '登録が終わるとマッチング画面が開く')
  check((await text(page)).includes('応募するには、あと2つ'), '応募の準備は「あと2つ」（本人確認・安全研修）')
  check(/1\/3\s*応募するには、あと2つ/.test(await text(page)), '進み具合の数字（1/3）と「あと2つ」が一致する')
  check((await page.evaluate(() => window.scrollY)) === 0, '登録後の画面は一番上から表示される')
  check((await text(page)).includes('♥で応募'), 'はじめての使い方（指導者向け）が出る')
  await click(page, 'わかった')
  check(!(await text(page)).includes('使い方はかんたん3つだけ'), '「わかった」で使い方が閉じる')
  await page.reload(); await page.waitForTimeout(1200)
  check(!(await text(page)).includes('使い方はかんたん3つだけ'), '一度閉じた使い方は次から出ない')
  const card = page.locator('[aria-label="スワイプして選ぶカード"], main :text("いま応募できる募集はまだありません")').first()
  const box = await card.boundingBox().catch(() => null)
  check(box && box.y < 844 * 0.6, `募集カードが画面の上半分から見える（上端 ${box ? Math.round(box.y) : '-'}px）`)
  await page.getByText('応募するには、あと').click(); await page.waitForTimeout(600)
  check(hashPath(page) === '/verify', '案内を押すと次の準備（本人確認）へ進む')
})

await flow('スワイプの「ひとつ戻す」', async page => {
  await loginAs(page, base, 'demo-coach')
  await go(page, '/match')
  const first = (await page.locator('[aria-label="スワイプして選ぶカード"]').innerText()).split('\n').filter(Boolean).slice(0, 4).join('\n')
  await page.locator('button[aria-label="見送る"]').click(); await page.waitForTimeout(500)
  await page.locator('button[aria-label="ひとつ戻す"]').click(); await page.waitForTimeout(500)
  check((await page.locator('[aria-label="スワイプして選ぶカード"]').innerText()).includes(first), '見送った募集を戻せる')
})

await flow('直接開いた画面の「戻る」・通知からやりとりへ・二度押し', async page => {
  await loginAs(page, base, 'demo-admin')
  await page.goto(base + '#/requests/k3'); await page.reload(); await page.waitForTimeout(800)
  await page.locator('button[aria-label="戻る"]').click(); await page.waitForTimeout(600)
  check(page.url().startsWith(base) && ['/', '/match'].includes(hashPath(page)), '直接開いた画面の「戻る」でアプリの最初の画面に戻る（アプリの外に出ない）')
  // 採用ボタンの二度押しで二重に処理されない
  await go(page, '/requests/k3')
  const b = page.getByRole('button', { name: '採用する', exact: true })
  await b.dblclick(); await page.waitForTimeout(1200)
  const db = await demoDB(page)
  const msgs = (db.msgs.k3 || []).filter(m => m.from === 'demo-admin')
  check(kOf(db, 'k3').status === 'active' && msgs.length === 1, `採用の二度押しで二重送信されない（自動メッセージ ${msgs.length}件）`)
  await switchUser(page, 'c6')
  await go(page, '/news')
  const n = page.getByText('やりとりを見る').first()
  check(await n.count(), '通知に「やりとりを見る」が出る')
  if (await n.count()) { await n.click(); await page.waitForTimeout(600); check(hashPath(page) === '/talk', '通知からやりとりの一覧へ移動できる') }
})

await flow('シンプルな画面：右上のボタン・マイページの先頭', async page => {
  await loginAs(page, base, 'demo-admin')
  await go(page, '/match')
  check(!(await text(page)).includes('マッチングのしくみ') && !(await text(page)).includes('件の候補'), 'さがす画面にカード以外の説明が並ばない')
  await page.locator('button[aria-label^="絞り込み"]').click(); await page.waitForTimeout(500)
  check((await page.locator('body').innerText()).includes('この条件で探す'), '右上の絞り込みで条件を選べる')
  await page.keyboard.press('Escape'); await go(page, '/match')
  await page.locator('button[aria-label="募集を出す"]').click(); await page.waitForTimeout(600)
  check(hashPath(page) === '/posts', 'チームは右上の＋で募集を出せる')
  await go(page, '/match')
  await page.locator('button[aria-label^="お知らせ"]').click(); await page.waitForTimeout(600)
  check(hashPath(page) === '/news', '右上のベルでお知らせを開ける')
  await go(page, '/more')
  check(!(await text(page)).includes('犯罪事実確認の記録がない'), '対応が必要なことがなければマイページに何も出ない')
  // 確認の記録を消して、期限切れの指導者がいる状態にする
  await page.evaluate(() => { const k = 'mcmt_demo_v13'; const d = JSON.parse(localStorage.getItem(k)); for (const x of Object.keys(d.subs)) if (x.endsWith('/staffChecks')) d.subs[x] = []; localStorage.setItem(k, JSON.stringify(d)) })
  await page.reload(); await page.waitForTimeout(1200)
  check((await text(page)).includes('犯罪事実確認の記録がない'), 'チームの「対応が必要なこと」はマイページの先頭に出る')
  await loginAs(page, base, 'demo-free')
  await go(page, '/match')
  check(!(await page.locator('button[aria-label="募集を出す"]').count()), '指導者には募集の＋は出ない')
  await go(page, '/more')
  check((await text(page)).includes('依頼を受けるための準備'), '準備中の指導者はマイページの先頭に準備の一覧が出る')
})

await flow('運営コンソール：概要の数字がデータと一致する', async page => {
  await loginAs(page, base, 'demo-admin')
  await go(page, '/ops')
  const db = await demoDB(page)
  const t = await text(page)
  const sum = db.payments.reduce((s, p) => s + p.amount, 0), net = db.payments.reduce((s, p) => s + p.net, 0)
  const yen = n => '¥' + n.toLocaleString('ja-JP')
  check(t.includes(yen(sum)) && t.includes(yen(net)) && t.includes(yen(sum - net)), `お金の合計が一致（支払 ${yen(sum)}／指導者へ ${yen(net)}）`)
  const pending = Object.values(db.users).filter(u => u.verified === 'pending' && !u.deleted).length
  check(new RegExp(`${pending}\\s*本人確認の審査待ち`).test(t), `審査待ちの数が一致（${pending}）`)
  check(new RegExp(`${Object.keys(db.clubs).length}\\s*チーム`).test(t), 'チーム数が一致')
  for (const tab of ['利用者', '審査', '取引', '問合せ', '概要']) { await page.getByRole('button', { name: tab, exact: true }).first().click(); await page.waitForTimeout(400) }
  check(hashPath(page) === '/ops', 'タブを切り替えても運営コンソールのまま')
})

await flow('運営コンソール：事務局以外は入れない', async page => {
  await loginAs(page, base, 'demo-coach')
  await go(page, '/ops')
  check((await text(page)).includes('この画面は運営事務局専用です'), '指導者が開いても中身は見えない')
  check(!(await text(page)).includes('本人確認の審査待ち'), '数字も表示されない')
})

await flow('運営コンソール：利用停止→本人は使えない→解除', async page => {
  await loginAs(page, base, 'demo-admin')
  await go(page, '/ops?tab=users')
  await page.getByPlaceholder('名前・チーム名で検索').fill('中島')
  await page.waitForTimeout(300)
  check((await page.locator('main').innerText()).includes('1人'), '名前で検索できる')
  await page.getByText('中島 大和').first().click(); await page.waitForTimeout(400)
  check(await page.getByRole('button', { name: '利用を停止する' }).isDisabled(), '理由を書くまで停止ボタンは押せない')
  await page.getByPlaceholder(/例：通報を受け/).fill('テスト：規約違反の確認のため')
  await click(page, '利用を停止する')
  let db = await demoDB(page)
  check(db.users.c6.suspended === true, '利用停止が記録される')
  check((db.audit || []).some(a => a.action === 'suspend' && a.target === 'c6' && a.note.includes('規約違反')), '監査ログに理由つきで残る')
  await switchUser(page, 'c6')
  check((await text(page)).includes('このアカウントは現在ご利用いただけません'), '停止された本人には「ご利用いただけません」と表示される')
  check(!(await page.locator('nav a').count()), '停止中はアプリの画面に入れない')
  await switchUser(page, 'demo-admin')
  await go(page, '/ops?tab=users')
  await page.getByRole('button', { name: '停止中', exact: true }).click(); await page.waitForTimeout(300)
  await page.getByText('中島 大和').first().click(); await page.waitForTimeout(400)
  await click(page, '利用停止を解除する')
  db = await demoDB(page)
  check(db.users.c6.suspended === false && (db.audit || []).some(a => a.action === 'unsuspend'), '解除できて記録も残る')
  await switchUser(page, 'c6')
  check(await page.locator('nav a').count(), '解除後は本人が使える')
  // 自分自身・事務局は停止できない
  await switchUser(page, 'demo-admin')
  await go(page, '/ops?tab=users')
  await page.getByText('田中 恵').first().click(); await page.waitForTimeout(400)
  check(!(await page.getByRole('button', { name: '利用を停止する' }).count()), '自分自身は停止できない')
})

await flow('運営コンソール：お問い合わせ・取引の確認', async page => {
  await loginAs(page, base, 'demo-admin')
  await go(page, '/ops?tab=inbox')
  check((await text(page)).includes('未対応 1件'), '未対応のお問い合わせが出る')
  check(await page.locator('a[href^="mailto:takahashi%40example.jp"]').count(), 'メールで返信のリンクがある')
  await click(page, '対応済みにする')
  const db = await demoDB(page)
  check(db.inquiries.find(q => q.id === 'q1').status === 'done' && db.audit.some(a => a.action === 'inquiry_done'), '対応済みにでき、記録が残る')
  check((await text(page)).includes('お問い合わせを対応済みに'), '監査ログの画面に出る')
  await go(page, '/ops?tab=deals')
  const n = db.contracts.filter(k => k.clubId).length
  check((await text(page)).includes(`${n}件（新しい順）`), `取引の件数が一致（${n}件）`)
  await page.getByRole('button', { name: '指導中', exact: true }).click(); await page.waitForTimeout(300)
  const act = db.contracts.filter(k => k.clubId && k.status === 'active').length
  check((await text(page)).includes(`${act}件（新しい順）`), '状況で絞り込める')
  await page.locator('main [aria-label^="マッチングの進み具合"]').first().click(); await page.waitForTimeout(500)
  check((await text(page)).includes('支払い（') && (await text(page)).includes('チームの支払い'), '取引の詳細で支払いが見られる')
  check(!(await page.getByRole('button', { name: /返金/ }).count()), 'お金を動かすボタンはない')
})

await flow('安全研修：まちがいがあると修了にならない', async page => {
  await loginAs(page, base, 'demo-free')
  await go(page, '/training')
  await click(page, '確認テストへ進む')
  const wrong = QUIZ_ANS.map((a, i) => i)
  void wrong
  const btns = page.locator('main').getByRole('button')
  // 1問目だけ不正解を選び、残りは正解
  const first = await btns.allInnerTexts()
  const firstWrong = first.find(x => x !== QUIZ_ANS[0] && x.length > 4 && !/採点|研修|戻る|テスト/.test(x))
  await page.getByRole('button', { name: firstWrong, exact: true }).click()
  for (const ans of QUIZ_ANS.slice(1)) await page.getByRole('button', { name: ans, exact: true }).click()
  await click(page, '採点する')
  check(!(await demoDB(page)).users['demo-free'].training, '不正解があると修了にならない')
})

await flow('デモを終了して、もう一度デモを選んでも止まらない', async page => {
  await loginAs(page, base, 'demo-admin')
  await go(page, '/more')
  await page.getByRole('button', { name: 'デモを終了する' }).click(); await page.waitForTimeout(900)
  check(await page.getByRole('button', { name: '指導者', exact: true }).count(), 'ログイン画面に戻る')
  await page.getByRole('button', { name: '指導者', exact: true }).click(); await page.waitForTimeout(2000)
  check((await page.locator('nav a').count()) > 0, 'もう一度デモを選ぶと、読み込み中で止まらずに画面が開く')
})

await browser.close(); close()
const ng = results.filter(r => !r.ok)
console.log(`\n確認 ${results.length}件中 失敗 ${ng.length}件`)
for (const r of ng) console.log(' ✗ ' + r.what)
process.exit(ng.length ? 1 : 0)
