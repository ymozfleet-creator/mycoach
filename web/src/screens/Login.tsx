import { useState } from 'react'
import { CalendarCheck, HeartPulse, Search, ShieldCheck, Wallet, Handshake } from 'lucide-react'
import { MatchScene } from '../components/MatchScene'
import { Button, Field, inputCls } from '../components/ui'
import { useApp } from '../lib/store'
import { DEMO_USERS, demoSignIn, resetDemo } from '../lib/demoBackend'
import { opsMode } from '../lib/features'
import { readIntent } from '../lib/intent'
import { PREVIEW } from '../lib/config'

const authMsg = (e: unknown) => {
  const c = (e as { code?: string })?.code || ''
  if (c.includes('invalid-credential') || c.includes('wrong-password') || c.includes('user-not-found')) return 'メールアドレスかパスワードが違います'
  if (c.includes('email-already-in-use')) return 'このメールアドレスは登録済みです。ログインしてください'
  if (c.includes('weak-password')) return 'パスワードは6文字以上にしてください'
  if (c.includes('invalid-email')) return 'メールアドレスの形式が正しくありません'
  if (c.includes('popup')) return 'ログイン画面が閉じられました'
  return (e as Error)?.message || 'ログインできませんでした'
}

export default function Login({ onBrowse }: { onBrowse?: () => void }) {
  const { be, switchMode } = useApp()
  const intent = readIntent()
  // 紹介ページから「チームの方」「指導者の方」で来た人は、はじめから新規登録を開く
  const [tab, setTab] = useState<'login' | 'signup'>(intent ? 'signup' : 'login')
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [info, setInfo] = useState('')

  const ensureLive = () => { if (be.mode !== 'firebase') switchMode('firebase') }
  const submit = async () => {
    setErr(''); setInfo(''); setBusy(true)
    try {
      ensureLive()
      const live = (await import('../lib/fireBackend')).fireBackend
      if (tab === 'login') await live.signInEmail(email, pass)
      else await live.signUpEmail(email, pass)
    } catch (e) { setErr(authMsg(e)) } finally { setBusy(false) }
  }
  const google = async () => {
    setErr(''); setBusy(true)
    try { ensureLive(); await (await import('../lib/fireBackend')).fireBackend.signInGoogle() } catch (e) { setErr(authMsg(e)) } finally { setBusy(false) }
  }
  const reset = async () => {
    if (!email) { setErr('先にメールアドレスを入力してください'); return }
    try { await (await import('../lib/fireBackend')).fireBackend.resetPassword(email); setInfo('パスワード再設定のメールを送りました') } catch (e) { setErr(authMsg(e)) }
  }
  // 立場を切り替えてもデモのデータは引き継ぐ（応募→審査→採用の流れを続けて体験できる）
  const demo = (uid: string) => { location.hash = '#/'; demoSignIn(uid); switchMode('demo') }

  return (
    <div className="min-h-[100dvh] bg-navy text-white">
      <div className="relative overflow-hidden px-6 pb-10 pt-[calc(env(safe-area-inset-top)+48px)]">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-brand opacity-40 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -left-20 h-72 w-72 rounded-full bg-lime opacity-10 blur-3xl" />
        <div className="relative mx-auto max-w-md">
          <div className="text-[15px] font-black tracking-wide">My<span className="text-lime">COACH</span>-My<span className="text-lime">TEAM</span></div>
          {opsMode() ? <>
          <h1 className="mt-6 text-[30px] font-black leading-tight">{opsMode() ? <>部活動・地域クラブを、<br />スマホひとつで。</> : <>指導者と、チームを、<br />つなぐ。</>}</h1>
          <div className="mt-6 grid grid-cols-2 gap-2 text-[13px]">
            {[
              ...(opsMode() ? [
              [CalendarCheck, '出欠はワンタップ'],
              [ShieldCheck, '暑さ指数で安全に'],
              [Handshake, '指導者とスワイプでマッチング'],
              [Wallet, '会費はカード払い'],
              ] : [
              [Handshake, 'スワイプで相性の合う相手を探す'],
              [ShieldCheck, '全員が本人確認・安全研修済み'],
              [CalendarCheck, 'メッセージで条件を相談'],
              [Wallet, '謝金はアプリで支払い'],
              ]),
            ].map(([I, t], i) => {
              const Icon = I as typeof CalendarCheck
              return <div key={i} className="flex items-center gap-2 rounded-2xl bg-white/10 px-3 py-2.5"><Icon size={16} className="text-lime" />{t as string}</div>
            })}
          </div>
          </> : <>
            <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 py-1 pl-1 pr-3 text-[12px] font-bold"><span className="rounded-full bg-lime px-2.5 py-0.5 text-navy">マッチングサービス</span><span className="whitespace-nowrap"><span className="max-[400px]:hidden">地域スポーツの</span>チーム × 指導者</span></div>
            <h1 className="mt-4 text-[clamp(24px,7.4vw,30px)] font-black leading-tight">チームと指導者の<br /><span className="whitespace-nowrap"><span className="text-lime">マッチング</span>サービス</span></h1>
            {/* チームと指導者が出会う場面（紹介ページと同じ絵。最初の画面で何のサービスかがわかるように） */}
            <MatchScene />
            <div className="mt-4 flex flex-wrap gap-1.5 text-[12px] font-bold">
              {['探す・募集する', 'お互いに♥でマッチング', '指導スタート'].map((t, i) => <span key={t} className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1"><span className="mr-1 text-lime">{i + 1}</span>{t}</span>)}
            </div>
          </>}
          {/* 登録の前に中身を見てもらう導線。マッチング用の画面のときだけ出す */}
          {!opsMode() && onBrowse && (
            <button
              onClick={onBrowse}
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-lime px-5 py-3 text-[15px] font-bold text-navy transition hover:bg-lime-600"
            >
              <Search size={17} />登録せずに指導者を見る
            </button>
          )}
          <a href="../" className="mt-4 block text-[13px] font-bold text-white/80 underline underline-offset-4">サービスの紹介を見る →</a>
        </div>
      </div>

      <div className="rounded-t-[32px] bg-canvas px-5 pb-[calc(env(safe-area-inset-bottom)+32px)] pt-6 text-ink">
        <div className="mx-auto max-w-md">
          {PREVIEW ? <p className="rounded-2xl bg-amber-50 p-4 text-[14px] leading-relaxed text-amber-900"><b>画面確認用のプレビュー版です。</b>本物のログインや登録はできません。下の「登録せずに試す」から、架空のデータで操作してください。</p> : <>
          <div className="mb-5 flex rounded-2xl bg-slate-200/70 p-1">
            {(['login', 'signup'] as const).map(t => (
              <button key={t} role="tab" aria-selected={tab === t} onClick={() => { setTab(t); setErr('') }} className={`h-10 flex-1 rounded-xl text-[14px] font-bold transition ${tab === t ? 'bg-white shadow-sm' : 'text-ink-2'}`}>{t === 'login' ? 'ログイン' : 'はじめて使う'}</button>
            ))}
          </div>
          <Field label="メールアドレス"><input className={inputCls} type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" /></Field>
          <Field label="パスワード" hint={tab === 'signup' ? '6文字以上' : undefined}><input className={inputCls} type="password" autoComplete={tab === 'login' ? 'current-password' : 'new-password'} value={pass} onChange={e => setPass(e.target.value)} onKeyDown={e => e.key === 'Enter' && submit()} /></Field>
          {err && <p className="mb-3 rounded-xl bg-red-50 px-3 py-2 text-[13px] text-red-600">{err}</p>}
          {info && <p className="mb-3 rounded-xl bg-emerald-50 px-3 py-2 text-[13px] text-emerald-700">{info}</p>}
          {tab === 'signup' && (
            <div className="mb-4 rounded-2xl bg-brand-50 p-3 text-[13px] leading-relaxed text-ink-2">
              <b className="text-ink">はじめての方へ</b><br />
              {opsMode() ? <>・保護者・生徒の方：クラブから届いた<b>招待コード</b>を用意してください<br />・指導者の方：コードがなくても登録できます<br />・クラブを運営する方：登録後にクラブを作ると、招待コードが発行されます</> : <>・チームを運営する方：登録後にチーム名・種目・活動場所を入力すると、すぐ指導者を探せます<br />・指導者の方：登録は無料です。本人確認と安全研修を終えると応募できます</>}
            </div>
          )}
          <Button block size="lg" loading={busy} onClick={submit} disabled={!email || !pass}>{tab === 'login' ? 'ログイン' : '登録してはじめる'}</Button>
          <Button block size="lg" variant="ghost" className="mt-3" onClick={google} disabled={busy}>
            <svg width="18" height="18" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
            Googleで続ける
          </Button>
          <p className="mt-3 text-center text-[12px] text-ink-3">続けると<a href="../legal.html#terms" target="_blank" rel="noopener" className="underline">利用規約</a>・<a href="../legal.html#privacy" target="_blank" rel="noopener" className="underline">プライバシーポリシー</a>に同意したものとします</p>
          {tab === 'login' && <button onClick={reset} className="mx-auto mt-4 block text-[13px] text-ink-2 underline">パスワードを忘れた方</button>}

          </>}
          <div className="mt-8 rounded-xl2 border border-dashed border-slate-300 bg-white p-4">
            <p className="text-[14px] font-bold">登録せずに試す（デモ）</p>
            <p className="mt-0.5 text-[12px] text-ink-2">架空のチームで、それぞれの立場の画面を体験できます。</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {([['チームの運営', DEMO_USERS.admin], ['指導者', DEMO_USERS.coach], ...(opsMode() ? [['保護者・生徒', DEMO_USERS.member], ['学校・教育委員会', DEMO_USERS.school]] : [])] as [string, string][]).map(([l, u]) => (
                <Button key={u} variant="soft" size="sm" onClick={() => demo(u)}>{l}</Button>
              ))}
              <Button variant="soft" size="sm" className="col-span-2" onClick={() => demo(DEMO_USERS.free)}>これから登録する指導者（募集に応募）</Button>
            </div>
            <p className="mt-2 text-[11px] text-ink-3">立場を切り替えても操作した内容は残ります。「チームの運営」では運営事務局の審査画面も確認できます。</p>
            <button onClick={() => { resetDemo(); setInfo('デモのデータを最初の状態に戻しました') }} className="mt-1 text-[11px] text-ink-2 underline">デモのデータを最初に戻す</button>
          </div>
        </div>
      </div>
    </div>
  )
}
