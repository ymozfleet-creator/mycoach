import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { HashRouter, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { Bell, CalendarDays, Ellipsis, Handshake, House, Megaphone, MessageCircle, Search, ShieldCheck, UserRound, Users, Wallet } from 'lucide-react'
import { enabledRoutes, tabsFor, type TabKey } from './lib/nav'
import { opsMode } from './lib/features'
import { useApp } from './lib/store'
import { cx, Skeleton } from './components/ui'
import Login from './screens/Login'
import PublicCoaches from './screens/PublicCoaches'
import Onboarding from './screens/Onboarding'
import Home from './screens/Home'

const Schedule = lazy(() => import('./screens/Schedule'))
const EventDetail = lazy(() => import('./screens/EventDetail'))
const Players = lazy(() => import('./screens/Players'))
const PlayerDetail = lazy(() => import('./screens/PlayerDetail'))
const Fees = lazy(() => import('./screens/Fees'))
const News = lazy(() => import('./screens/News'))
const Coaches = lazy(() => import('./screens/Coaches'))
const Requests = lazy(() => import('./screens/Requests'))
const Thread = lazy(() => import('./screens/Thread'))
const Menu = lazy(() => import('./screens/Menu'))
const Report = lazy(() => import('./screens/Report'))
const Safety = lazy(() => import('./screens/Safety'))
const More = lazy(() => import('./screens/More'))
const Jobs = lazy(() => import('./screens/Jobs'))
const Match = lazy(() => import('./screens/Match'))
const Talk = lazy(() => import('./screens/Talk'))
const Posts = lazy(() => import('./screens/Posts'))
const CoachProfile = lazy(() => import('./screens/CoachProfile'))
const Verify = lazy(() => import('./screens/Verify'))
const Training = lazy(() => import('./screens/Training'))
const Ops = lazy(() => import('./screens/Ops'))
const Earnings = lazy(() => import('./screens/Earnings'))
const FeeRequests = lazy(() => import('./screens/FeeRequests'))
const Facilities = lazy(() => import('./screens/Facilities'))
const Safeguard = lazy(() => import('./screens/Safeguard'))
const Consult = lazy(() => import('./screens/Safeguard').then(m => ({ default: m.ConsultForm })))

const PAGES: Record<string, ReactNode> = {
  '/': <Home />, '/schedule': <Schedule />, '/event/:id': <EventDetail />, '/players': <Players />, '/player/:id': <PlayerDetail />,
  '/fees': <Fees />, '/news': <News />, '/coaches': <Coaches />, '/requests': <Requests />, '/requests/:id': <Thread />, '/menu': <Menu />,
  '/report': <Report />, '/safety': <Safety />, '/more': <More />, '/jobs': <Jobs />, '/match': <Match />, '/talk': <Talk />, '/posts': <Posts />,
  '/coach-profile': <CoachProfile />, '/verify': <Verify />, '/training': <Training />, '/ops': <Ops />, '/earnings': <Earnings />,
  '/fee-requests': <FeeRequests />, '/facilities': <Facilities />, '/safeguard': <Safeguard />, '/consult': <Consult />,
}

// チームに所属していないと使えない画面（URLを直接開いたときに空白にしない）
const TEAM_ONLY = ['/coaches', '/posts', '/safeguard', '/consult']
// 入力項目が多い画面は、パソコンでは横幅を広く使う（スマホの見え方は変えない）
const WIDE = ['/coach-profile', '/verify', '/onboarding', '/posts']
function NeedTeam({ children }: { children: ReactNode }) {
  const { club } = useApp()
  if (club) return <>{children}</>
  return (
    <div className="pt-[calc(env(safe-area-inset-top)+48px)] text-center">
      <p className="text-[18px] font-black">この画面はチームに所属している方向けです</p>
      <p className="mt-2 text-[14px] text-ink-2">指導者の方は、ホームから募集を探して応募できます。</p>
      <NavLink to="/" className="mt-6 inline-flex h-12 items-center rounded-2xl bg-navy px-6 font-bold text-white">ホームへ戻る</NavLink>
    </div>
  )
}

function Tabs() {
  const { isAdmin, isCoach, isSchool, coachMode, club, notices, contracts, authUser } = useApp()
  const loc = useLocation()
  const unread = notices.filter(n => !n.read).length
  // 自分が返事をする番の依頼・応募の数
  const pending = contracts.filter(k => k.status === 'proposed' && k.by !== authUser?.uid).length
  const tabs0 = tabsFor({ isAdmin, coachMode, isCoach, isSchool })
  const DEF: Record<TabKey, { to: string; label: string; icon: ReactNode; badge?: number }> = {
    home: { to: '/', label: 'ホーム', icon: <House size={22} /> },
    match: opsMode() ? { to: '/match', label: 'マッチング', icon: <Handshake size={22} />, badge: pending } : { to: '/match', label: 'さがす', icon: <Search size={22} /> },
    talk: { to: '/talk', label: 'やりとり', icon: <MessageCircle size={22} />, badge: pending },
    posts: { to: '/posts', label: '募集', icon: <Megaphone size={22} /> },
    news: { to: '/news', label: 'お知らせ', icon: <Bell size={22} />, badge: unread },
    more: { to: '/more', label: isAdmin && opsMode() ? 'その他' : 'マイページ', icon: isAdmin && opsMode() ? <Ellipsis size={22} /> : <UserRound size={22} />, badge: tabs0.includes('news') ? undefined : unread },
    schedule: { to: '/schedule', label: '予定', icon: <CalendarDays size={22} /> },
    players: { to: '/players', label: isAdmin ? '会員' : isSchool ? '生徒' : '選手', icon: <Users size={22} /> },
    fees: { to: '/fees', label: isAdmin ? 'お金' : '会費', icon: <Wallet size={22} /> },
    safety: { to: '/safety', label: '安全', icon: <ShieldCheck size={22} /> },
  }
  const tabs = tabs0.map(k => DEF[k])
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl">
      <div className="relative mx-auto grid max-w-lg" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
        {(() => {
          const i = tabs.findIndex(t => (t.to === '/' ? loc.pathname === '/' : loc.pathname.startsWith(t.to)))
          return i < 0 ? null : <span aria-hidden className="absolute top-1.5 h-[48px] rounded-2xl bg-brand-50 transition-transform duration-300 ease-[cubic-bezier(.2,.7,.2,1)]" style={{ width: `${100 / tabs.length}%`, transform: `translateX(${i * 100}%)` }} />
        })()}
        {tabs.map(t => (
          <NavLink key={t.to} to={t.to} end={t.to === '/'} className={({ isActive }) => cx('relative flex h-[60px] flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition', isActive ? 'text-brand' : 'text-ink-3')}>
            {({ isActive }) => (
              <>
                <span className={cx('transition-transform', isActive && '-translate-y-0.5 scale-110')}>{t.icon}</span>
                {t.label}
                {!!t.badge && <span className="absolute right-[22%] top-2 min-w-[18px] rounded-full bg-red-500 px-1 text-center text-[10px] leading-[18px] text-white">{t.badge}</span>}
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}

function Loading() {
  return (
    <div className="mx-auto max-w-lg space-y-3 px-4 pt-16">
      <Skeleton className="h-8 w-40" /><Skeleton className="h-40 w-full" /><Skeleton className="h-24 w-full" /><Skeleton className="h-24 w-full" />
    </div>
  )
}

function Shell() {
  const loc = useLocation()
  // 画面が変わったら一番上から表示する（登録フォームなど長い画面のスクロール位置を持ち越さない）
  useEffect(() => { window.scrollTo(0, 0) }, [loc.pathname])
  return (
    <>
      <main key={loc.pathname} className={cx('mx-auto min-h-[100dvh] animate-up px-4 pb-[calc(env(safe-area-inset-bottom)+96px)]', WIDE.includes(loc.pathname) ? 'max-w-lg lg:max-w-4xl' : 'max-w-lg')}>
        <Suspense fallback={<Loading />}>
          <Routes>
            {enabledRoutes().map(p => <Route key={p} path={p} element={TEAM_ONLY.includes(p) ? <NeedTeam>{PAGES[p]}</NeedTeam> : PAGES[p]} />)}
            <Route path="*" element={<Home />} />
          </Routes>
        </Suspense>
      </main>
      <Tabs />
    </>
  )
}

export default function App() {
  const { ready, authUser, profile, club, be, coachMode } = useApp()
  // 登録していない人が指導者の一覧を見ている最中かどうか。登録を求めるのは「お願いする」を押したときだけ
  const [browsing, setBrowsing] = useState(false)
  if (!ready) return <Loading />
  if (!authUser && browsing) {
    return <PublicCoaches onBack={() => setBrowsing(false)} onRequest={() => setBrowsing(false)} />
  }
  return (
    <HashRouter>
      {be.mode === 'demo' && authUser && (
        <div className="bg-amber-400 py-1 text-center text-[11px] font-bold text-navy">デモ表示中（架空のデータです）</div>
      )}
      {!authUser ? <Login onBrowse={() => setBrowsing(true)} /> :profile?.suspended || profile?.deleted ? <Blocked deleted={!!profile.deleted} /> : profile && coachMode && !profile.clubIds?.length ? <Shell /> : !profile || !profile.clubIds?.length || !club ? <OnboardingGate hasClub={!!profile?.clubIds?.length} /> : <Shell />}
    </HashRouter>
  )
}

/** 利用停止中・退会済みのアカウント（データの読み書きはルールで止めている） */
function Blocked({ deleted }: { deleted: boolean }) {
  const { be } = useApp()
  return (
    <div className="mx-auto max-w-md px-6 pt-24 text-center">
      <p className="text-[20px] font-black">{deleted ? 'このアカウントは退会済みです' : 'このアカウントは現在ご利用いただけません'}</p>
      <p className="mt-3 text-[14px] leading-relaxed text-ink-2">{deleted ? '再びご利用になる場合は、運営事務局までお問い合わせください。' : '利用規約に基づき、運営事務局がご利用を停止しています。お心当たりがない場合や、ご質問は運営事務局までお問い合わせください。'}</p>
      <a href="../#contact" className="mt-3 inline-block text-[14px] font-bold text-brand underline">お問い合わせフォーム</a>
      <button onClick={() => be.signOut()} className="mt-8 h-12 rounded-2xl bg-navy px-6 font-bold text-white">ログアウト</button>
    </div>
  )
}

function OnboardingGate({ hasClub }: { hasClub: boolean }) {
  const { be, switchMode } = useApp()
  const [slow, setSlow] = useState(false)
  useEffect(() => { if (!hasClub) return; const t = setTimeout(() => setSlow(true), 6000); return () => clearTimeout(t) }, [hasClub])
  if (!hasClub) return <Onboarding />
  if (!slow) return <Loading />
  return (
    <div className="mx-auto max-w-md px-6 pt-24 text-center">
      <p className="text-[18px] font-black">クラブの情報を読み込めません</p>
      <p className="mt-2 text-[14px] text-ink-2">通信状況をご確認ください。解決しない場合は、運営の方にお問い合わせください。</p>
      <div className="mt-6 space-y-2">
        <button onClick={() => location.reload()} className="h-12 w-full rounded-2xl bg-navy font-bold text-white">再読み込み</button>
        <button onClick={() => be.signOut()} className="h-12 w-full rounded-2xl border border-line bg-white font-bold">ログアウト</button>
        {be.mode === 'firebase' && <button onClick={() => switchMode('demo')} className="text-[13px] text-ink-2 underline">デモ表示に切り替える</button>}
      </div>
    </div>
  )
}
