import { ReactNode, useEffect, useMemo, useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { X, BadgeCheck, Bell, Handshake, Heart, Megaphone, MessageCircle, Plus, Search, SlidersHorizontal } from 'lucide-react'
import { useApp } from '../lib/store'
import { ReportButton } from '../components/ReportButton'
import { Avatar, Button, Card, Empty, PageHeader, Ring, Sheet, Skeleton, cx, stagger } from '../components/ui'
import { SwipeDeck } from '../components/SwipeDeck'
import { CoachSetup, coachReady } from '../components/CoachSetup'
import type { Contract, Post, Profile } from '../lib/types'
import { DOW, km, matchFit, parseDate, relTime, yen, type MatchResult } from '../lib/util'
import { SKILLS } from '../lib/places'
import { safePhoto } from '../lib/image'
import { contractBadge, initiator } from './Requests'
import { FitBars, MatchModal } from '../components/MatchVisuals'

/* ---------- 見送った候補の記憶（この端末・この人だけ。見た目の好みなので端末内に保存） ---------- */
function usePassed(uid?: string) {
  const key = `mcmt_pass_${uid || ''}`
  const [ids, setIds] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem(key) || '[]') } catch { return [] } })
  const save = (v: string[]) => { setIds(v); try { localStorage.setItem(key, JSON.stringify(v.slice(-300))) } catch { /* 保存できない環境でも動かす */ } }
  return { ids, add: (id: string) => save([...ids, id]), remove: (id: string) => save(ids.filter(x => x !== id)), clear: () => save([]) }
}

/* ---------- はじめての使い方（初回だけ画面に重ねて出す。「わかった」で閉じ、この端末では次から出さない） ---------- */
const TIP_KEY = 'mcmt_tip_match'
function FirstTip({ coach }: { coach: boolean }) {
  const [show, setShow] = useState(() => { try { return !localStorage.getItem(TIP_KEY) } catch { return true } })
  if (!show) return null
  const close = () => { try { localStorage.setItem(TIP_KEY, '1') } catch { /* 保存できない環境では毎回表示 */ } setShow(false) }
  const rows: [ReactNode, string, string][] = [
    [<span key="h" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand text-white"><Heart size={18} fill="currentColor" /></span>, coach ? '♥で応募' : '♥で依頼', coach ? '気になる募集に、ボタンひとつで応募' : '来てほしい指導者に、ボタンひとつで依頼'],
    [<span key="x" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-slate-500 shadow-card"><X size={18} strokeWidth={3} /></span>, '✕で見送り', '合わなければ次へ'],
    [<span key="m" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-lime text-navy"><MessageCircle size={18} /></span>, 'お互いに♥で成立', 'あとはメッセージで日時と場所を決めるだけ'],
  ]
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-navy/60 p-4 backdrop-blur-sm">
      <div role="dialog" aria-modal="true" aria-label="使い方" className="w-full max-w-sm animate-up rounded-[28px] bg-white p-6 shadow-pop">
        <p className="text-[19px] font-black">使い方はかんたん3つだけ</p>
        <div className="mt-4 space-y-4">{rows.map(([ic, t, d]) => <div key={t} className="flex items-center gap-3">{ic}<div className="min-w-0 leading-snug"><b className="block text-[16px]">{t}</b><span className="text-[13px] text-ink-2">{d}</span></div></div>)}</div>
        <Button block size="lg" className="mt-6" onClick={close}>わかった</Button>
      </div>
    </div>
  )
}

/** さがす画面の右上：（チームだけ）募集の＋・絞り込み・お知らせ */
function HeadIcons({ count, onFilter, onPost }: { count: number; onFilter: () => void; onPost?: () => void }) {
  const { notices } = useApp()
  const nav = useNavigate()
  const unread = notices.filter(n => !n.read).length
  const ic = 'relative grid h-10 w-10 place-items-center rounded-full bg-white text-ink shadow-card active:scale-95'
  const dot = (n: number) => (n ? <span className="absolute -right-0.5 -top-0.5 min-w-[18px] rounded-full bg-red-500 px-1 text-center text-[10px] font-bold leading-[18px] text-white">{n}</span> : null)
  return (
    <div className="flex gap-2">
      {onPost && <button onClick={onPost} aria-label="募集を出す" className={ic}><Plus size={20} /></button>}
      <button onClick={onFilter} aria-label={count ? `絞り込み（${count}）` : '絞り込み'} className={cx(ic, count > 0 && '!bg-navy !text-white')}><SlidersHorizontal size={18} />{dot(count)}</button>
      <button onClick={() => nav('/news')} aria-label={unread ? `お知らせ（未読${unread}件）` : 'お知らせ'} className={ic}><Bell size={18} />{dot(unread)}</button>
    </div>
  )
}

/** カードの1行（距離・曜日・謝金） */
const Meta = ({ parts }: { parts: (string | false | undefined)[] }) => <div className="text-[14px] font-bold text-ink-2">{parts.filter(Boolean).join('・')}</div>

/* ---------- やりとりの一覧（状況ごとに整理） ---------- */
export function ContractBoard() {
  const { contracts, authUser, isAdmin } = useApp()
  const nav = useNavigate()
  const me = authUser?.uid
  const groups: { key: string; title: string; hint: string; list: Contract[] }[] = [
    { key: 'todo', title: '返事が必要', hint: '相手があなたの返事を待っています', list: contracts.filter(k => k.status === 'proposed' && initiator(k) !== me) },
    { key: 'wait', title: '相手の返事待ち', hint: '相手が返事をするとお知らせします', list: contracts.filter(k => k.status === 'proposed' && initiator(k) === me) },
    { key: 'active', title: isAdmin ? '指導中の指導者' : '指導中のチーム', hint: '', list: contracts.filter(k => k.status === 'active') },
    { key: 'done', title: '終了・お断り', hint: '', list: contracts.filter(k => ['completed', 'declined', 'withdrawn'].includes(k.status)) },
  ]
  if (!contracts.length) return <Empty icon={<Handshake />} title="やりとりはまだありません" text="「さがす」で、気になる相手に♥を送りましょう" />
  return (
    <div className="space-y-5">
      {groups.filter(g => g.list.length).map(g => (
        <div key={g.key}>
          <div className="mb-2 flex items-baseline gap-2 px-1"><span className="text-[14px] font-black">{g.title}</span><span className="text-[12px] font-bold text-brand">{g.list.length}件</span></div>
          <div className="space-y-2">
            {g.list.map((k, i) => {
              const meCoach = k.coach === me
              const other = meCoach ? k.clubName : k.coachName
              return (
                <Card key={k.id} onClick={() => nav(`/requests/${k.id}`)} style={stagger(i)} className={cx('flex animate-up items-center gap-3', g.key === 'todo' && 'ring-2 ring-red-200')}>
                  <Avatar name={other} size={44} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5"><span className="truncate font-bold">{other}</span><span className="shrink-0 text-[11px] text-ink-3">{initiator(k) === me ? (meCoach ? 'あなたが応募' : 'あなたが依頼') : meCoach ? 'チームから依頼' : '指導者から応募'}</span></div>
                    <div className="truncate text-[13px] text-ink-2">{k.title}・1回 {yen(k.fee)}</div>
                    <div className="mt-1 flex items-center gap-2">{contractBadge(k, me)}<span className="text-[11px] text-ink-3">{relTime(k.at)}</span></div>
                  </div>
                </Card>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}

/* ---------- 絞り込み（この端末に保存） ---------- */
interface Filter { maxKm: number; days: number[]; minFee: number; skill: string }
const NOF: Filter = { maxKm: 0, days: [], minFee: 0, skill: '' }
function useFilter(uid?: string) {
  const key = `mcmt_filter_${uid || ''}`
  const [f, setF] = useState<Filter>(() => { try { return { ...NOF, ...JSON.parse(localStorage.getItem(key) || '{}') } } catch { return NOF } })
  const save = (v: Filter) => { setF(v); try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* noop */ } }
  const count = (f.maxKm ? 1 : 0) + (f.days.length ? 1 : 0) + (f.minFee ? 1 : 0) + (f.skill ? 1 : 0)
  return { f, save, count }
}
function FilterSheet({ open, onClose, f, save, coach }: { open: boolean; onClose: () => void; f: Filter; save: (v: Filter) => void; coach: boolean }) {
  const pill = (on: boolean) => cx('rounded-full border px-3 py-1.5 text-[13px] font-bold transition active:scale-95', on ? 'border-navy bg-navy text-white' : 'border-line bg-white text-ink-2')
  return (
    <Sheet open={open} onClose={onClose} title="絞り込み" footer={<div className="flex gap-2"><Button variant="ghost" className="flex-1" onClick={() => save(NOF)}>条件をクリア</Button><Button className="flex-1" onClick={onClose}>この条件で探す</Button></div>}>
      <div className="mb-1.5 text-[13px] font-bold text-ink-2">距離</div>
      <div className="mb-4 flex flex-wrap gap-2">{[[0, '指定なし'], [5, '5km以内'], [10, '10km以内'], [20, '20km以内']].map(([v, l]) => <button key={v} onClick={() => save({ ...f, maxKm: v as number })} className={pill(f.maxKm === v)}>{l}</button>)}</div>
      <div className="mb-1.5 text-[13px] font-bold text-ink-2">{coach ? '活動する曜日（どれかを含む）' : '指導できる曜日（どれかに対応）'}</div>
      <div className="mb-4 flex gap-1.5">{[1, 2, 3, 4, 5, 6, 0].map(d => <button key={d} onClick={() => save({ ...f, days: f.days.includes(d) ? f.days.filter(x => x !== d) : [...f.days, d] })} className={cx('h-10 flex-1 rounded-xl border text-[14px] font-bold', f.days.includes(d) ? 'border-navy bg-navy text-white' : 'border-line bg-white text-ink-2')}>{DOW[d]}</button>)}</div>
      {coach ? (<>
        <div className="mb-1.5 text-[13px] font-bold text-ink-2">謝金（1回あたり）</div>
        <div className="flex flex-wrap gap-2">{[[0, '指定なし'], [5000, '5,000円以上'], [7000, '7,000円以上'], [10000, '10,000円以上']].map(([v, l]) => <button key={v} onClick={() => save({ ...f, minFee: v as number })} className={pill(f.minFee === v)}>{l}</button>)}</div>
      </>) : (<>
        <div className="mb-1.5 text-[13px] font-bold text-ink-2">得意な指導</div>
        <div className="flex flex-wrap gap-2"><button onClick={() => save({ ...f, skill: '' })} className={pill(!f.skill)}>指定なし</button>{SKILLS.map(s => <button key={s} onClick={() => save({ ...f, skill: s })} className={pill(f.skill === s)}>{s}</button>)}</div>
      </>)}
    </Sheet>
  )
}
/* ================= 指導者：チームの募集をスワイプ ================= */
function CoachMatch() {
  const { be, profile, authUser, contracts, toast } = useApp()
  const nav = useNavigate()
  const [sp] = useSearchParams()
  const [posts, setPosts] = useState<Post[] | null>(null)
  const passed = usePassed(authUser?.uid)
  const [last, setLast] = useState<{ kind: 'pass' | 'like'; id: string; contractId?: string } | null>(null)
  const [info, setInfo] = useState<(Post & { m?: MatchResult }) | null>(null)
  const [matched, setMatched] = useState<{ club: string; id: string; photo?: string } | null>(null)
  const flt = useFilter(authUser?.uid)
  const [fOpen, setFOpen] = useState(false)
  useEffect(() => be.watchOpenPosts(setPosts), [be])
  const me = authUser?.uid || ''
  const ready = coachReady(profile)
  const deck = useMemo(() => {
    if (!posts || !profile) return []
    // 自分が応募済み・成立済みの募集は出さない（チームから届いた依頼は、カードに「依頼が届いています」と出して残す）
    const taken = new Set(contracts.filter(k => k.coach === me && (k.status === 'active' || (k.status === 'proposed' && initiator(k) === me))).map(k => k.postId || '').filter(Boolean))
    return posts
      .filter(p => p.ownerUid !== me && !profile.clubIds.includes(p.clubId) && !passed.ids.includes(p.id) && !taken.has(p.id))
      .map(p => {
        const m = matchFit(profile, { lat: p.lat, lon: p.lon, days: p.days, sport: p.sport, skills: p.skills, ages: p.ages, level: p.level, fee: p.fee })
        const offer = contracts.find(k => k.coach === me && k.clubId === p.clubId && k.status === 'proposed' && initiator(k) !== me)
        return { ...p, score: m.score + (offer ? 100 : 0), m, offer, isNew: Date.now() - p.at < 3 * 864e5 }
      })
      .filter(p => p.offer || ((!flt.f.maxKm || p.m.dist <= flt.f.maxKm) && (!flt.f.days.length || p.days.some(d => flt.f.days.includes(d))) && (!flt.f.minFee || p.fee >= flt.f.minFee)))
      .sort((a, b) => b.score - a.score)
  }, [posts, profile, contracts, passed.ids, me, flt.f])
  if (sp.get('tab') === 'list') return <Navigate to="/talk" replace />
  if (!profile || !authUser) return null

  const like = async (p: (typeof deck)[number]) => {
    if (!ready) { toast('本人確認と安全研修が終わると応募できます'); return }
    try {
      if (p.offer) { // チームから依頼が届いている → その場で成立
        await be.setContractStatus(p.offer.id, 'active')
        if (p.offer.clubCode) await be.joinClub(p.offer.clubCode, me)
        await be.sendMessage(p.offer.id, { from: me, fromName: profile.name, text: 'お引き受けします。よろしくお願いします。', at: Date.now() })
        await be.notify(p.ownerUid, `【マッチング成立】${profile.name}さんが依頼を引き受けました`, 'contract').catch(() => {})
        setMatched({ club: p.clubName, id: p.offer.id, photo: p.photo }); setLast(null)
        return
      }
      const msg = `はじめまして、${profile.name}です。「${p.title}」に応募します。${profile.license ? `${profile.license}。` : ''}よろしくお願いいたします。`
      const id = await be.createContract({ coach: me, coachName: profile.name, player: p.ownerUid, playerName: p.ownerName, clubId: p.clubId, clubName: p.clubName, title: p.title, fee: p.fee, message: msg, status: 'proposed', by: me, postId: p.id, at: Date.now() })
      await be.sendMessage(id, { from: me, fromName: profile.name, text: msg, at: Date.now() })
      await be.notify(p.ownerUid, `【応募】${profile.name}さんが「${p.title}」に応募しました`, 'contract').catch(() => {})
      setLast({ kind: 'like', id: p.id, contractId: id })
      toast(`${p.clubName}に応募しました`)
    } catch { toast('応募できませんでした。時間をおいてお試しください') }
  }
  const pass = (p: Post) => { passed.add(p.id); setLast({ kind: 'pass', id: p.id }) }
  const undo = async () => {
    if (!last) return
    if (last.kind === 'pass') passed.remove(last.id)
    else if (last.contractId) { await be.setContractStatus(last.contractId, 'withdrawn').catch(() => {}); toast('応募を取り消しました') }
    setLast(null)
  }

  return (
    <>
      <PageHeader title="募集をさがす" sub={`${(profile.sports || []).slice(0, 2).join('・')}・${profile.areaLabel || ''}`} right={<HeadIcons count={flt.count} onFilter={() => setFOpen(true)} />} />
      <FirstTip coach />
      <div className="space-y-3">
        {!ready && <CoachSetup line />}
        {posts === null ? <Skeleton className="h-[440px]" /> : (
          <SwipeDeck
            items={deck}
            likeLabel="応募"
            likeText={p => (p.offer ? '成立させる' : '応募する')}
            reserve={ready ? 290 : 350}
            passLabel="見送る"
            onLike={like}
            onPass={pass}
            onInfo={setInfo}
            canUndo={!!last}
            onUndo={undo}
            empty={<Empty icon={<Megaphone />} title={flt.count ? '絞り込みの条件に合う募集がありません' : passed.ids.length ? '新しい募集はすべて見ました' : 'いま応募できる募集はまだありません'} text="あなたの種目・地域に新しい募集が出たらお知らせします" action={<div className="flex flex-col gap-2">{flt.count > 0 && <Button variant="soft" onClick={() => flt.save(NOF)}>絞り込みをクリア</Button>}{passed.ids.length > 0 && <Button variant="soft" onClick={passed.clear}>見送った募集をもう一度見る</Button>}</div>} />}
            render={p => (
              <div className="flex h-full flex-col">
                <div className={cx('relative flex flex-1 flex-col justify-end bg-gradient-to-br from-navy to-brand px-5 pb-5 pt-6 text-white')}>
                  {safePhoto(p.photo) && <><img src={p.photo} alt="" className="absolute inset-0 h-full w-full object-cover" /><div className="absolute inset-0 bg-gradient-to-t from-navy via-navy/70 to-navy/20" /></>}
                  <div className="absolute right-4 top-5 rounded-full bg-white p-1"><Ring value={p.m.score} size={60} stroke={6}><div className="text-center leading-none text-ink"><div className="text-[18px] font-black">{p.m.score}</div><div className="text-[9px] text-ink-3">相性</div></div></Ring></div>
                  <div className="relative">
                    {p.offer && <div className="mb-2 inline-flex items-center gap-1 rounded-full bg-lime px-3 py-1 text-[12px] font-black text-navy"><Heart size={13} fill="currentColor" />相手もあなたに興味あり</div>}
                    <div className="text-[13px] font-bold opacity-80">{p.clubName}</div>
                    <div className="mt-1 pr-2 text-[24px] font-black leading-snug">{p.title}</div>
                  </div>
                </div>
                <div className="space-y-2 p-5">
                  <Meta parts={[`${p.m.dist.toFixed(1)}km`, `${p.days.map(d => DOW[d]).join('')} ${p.start}〜`, `1回 ${yen(p.fee)}`]} />
                  {p.note && <p className="line-clamp-2 text-[13px] leading-relaxed text-ink-2">{p.note}</p>}
                </div>
              </div>
            )}
          />
        )}
      </div>
      <Sheet open={!!info} onClose={() => setInfo(null)} title={info?.title}>
        {info && <>{info.m && <div className="mb-4 rounded-2xl bg-canvas p-4"><FitBars parts={info.m.parts} score={info.m.score} /></div>}<div className="text-[13px] font-bold text-ink-2">{info.clubName}（{info.areaLabel}）{info.clubKind && info.clubKind !== 'その他' ? `・${info.clubKind}` : ''}</div>{info.orgName && <div className="text-[12px] text-ink-3">運営：{info.orgName}</div>}<p className="mt-3 whitespace-pre-wrap text-[14px] leading-relaxed">{info.note || '詳しい内容はまだ書かれていません。'}</p><p className="mt-4 text-[12px] text-ink-3">カードを右にスワイプすると応募できます。</p><div className="mt-3 text-right"><ReportButton type="post" id={info.id} name={info.title} /></div></>}
      </Sheet>
      <FilterSheet open={fOpen} onClose={() => setFOpen(false)} f={flt.f} save={flt.save} coach />
      {matched && <MatchModal a={profile.name} aPhoto={profile.photo} b={matched.club} bPhoto={matched.photo} sub={`${matched.club}の指導者になりました`} onChat={() => nav(`/requests/${matched.id}`)} onClose={() => setMatched(null)} />}
    </>
  )
}

/* ================= チーム運営：指導者をスワイプ ================= */
type Cand = Profile & { id: string; m: MatchResult; app?: Contract }
function ClubMatch() {
  const { be, club, profile, authUser, contracts, events, toast } = useApp()
  const nav = useNavigate()
  const [sp] = useSearchParams()
  const [list, setList] = useState<Profile[] | null>(null)
  const [posts, setPosts] = useState<Post[]>([])
  const passed = usePassed(authUser?.uid)
  const [last, setLast] = useState<{ kind: 'pass' | 'like'; id: string; contractId?: string } | null>(null)
  const [info, setInfo] = useState<Cand | null>(null)
  const [matched, setMatched] = useState<{ name: string; id: string; photo?: string } | null>(null)
  const flt = useFilter(authUser?.uid)
  const [fOpen, setFOpen] = useState(false)
  useEffect(() => { if (club) be.listCoaches(club.sport).then(setList).catch(() => setList([])) }, [be, club?.sport, club?.coachUids.length])
  useEffect(() => (club ? be.watchClubPosts(club.id, setPosts) : undefined), [be, club?.id])
  const me = authUser?.uid || ''
  const clubDays = useMemo(() => {
    const cnt: Record<number, number> = {}
    events.forEach(e => { const d = parseDate(e.date).getDay(); cnt[d] = (cnt[d] || 0) + 1 })
    return Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([d]) => +d)
  }, [events])
  const mine = contracts.filter(k => club && k.clubId === club.id)
  // 求める条件：募集が出ていればその条件、なければチームの活動日から
  const need = useMemo(() => {
    const op = posts.find(p => p.status === 'open')
    return club ? { lat: club.lat, lon: club.lon, sport: club.sport, days: op?.days || clubDays, skills: op?.skills, ages: op?.ages, level: op?.level, fee: op?.fee } : { lat: 0, lon: 0, sport: '', days: [] }
  }, [club, posts, clubDays])
  const deck: Cand[] = useMemo(() => {
    if (!list || !club) return []
    return list
      .filter(p => p.uid !== me && !club.coachUids.includes(p.uid) && coachReady(p) && !passed.ids.includes(p.uid))
      .filter(p => !mine.some(k => k.coach === p.uid && (k.status === 'active' || (k.status === 'proposed' && initiator(k) === me))))
      .map(p => ({ ...p, id: p.uid, m: matchFit(p, need), app: mine.find(k => k.coach === p.uid && k.status === 'proposed' && initiator(k) === p.uid) }))
      .filter(c => c.app || ((!flt.f.maxKm || c.m.dist <= flt.f.maxKm) && (!flt.f.days.length || (c.days || []).some(d => flt.f.days.includes(d))) && (!flt.f.skill || (c.skills || []).includes(flt.f.skill))))
      .sort((a, b) => Number(!!b.app) - Number(!!a.app) || b.m.score - a.m.score)
  }, [list, club, mine, passed.ids, need, me, flt.f])
  // すでに依頼ずみ・指導中で候補から外れた人数。
  // これがあるのに候補が空なら「登録がない」のではなく「全員とやりとり済み」
  const engaged = useMemo(() => {
    if (!list || !club) return 0
    return list.filter(p => p.uid !== me && coachReady(p)
      && (club.coachUids.includes(p.uid) || mine.some(k => k.coach === p.uid && (k.status === 'active' || k.status === 'proposed')))).length
  }, [list, club, mine, me])
  if (sp.get('tab') === 'list') return <Navigate to="/talk" replace />
  if (!club || !profile || !authUser) return null
  const openPost = posts.find(p => p.status === 'open')

  const like = async (c: Cand) => {
    try {
      if (c.app) { // 指導者から応募が届いている → その場で成立
        await be.setContractStatus(c.app.id, 'active')
        await be.addCoach(club.id, c.uid)
        await be.sendMessage(c.app.id, { from: me, fromName: profile.name, text: 'ぜひお願いします。日程などの詳細はこのメッセージで相談させてください。', at: Date.now() })
        await be.notify(c.uid, `【マッチング成立】${club.name}に採用されました`, 'contract').catch(() => {})
        setMatched({ name: c.name, id: c.app.id, photo: c.photo }); setLast(null)
        return
      }
      const code = await be.createCoachInvite(club.id)
      const title = openPost?.title || `${clubDays.map(d => DOW[d] + '曜').join('・') || '週末'}の指導`
      const fee = openPost?.fee || c.rate || 6000
      const msg = `はじめまして。${club.name}の${profile.name}です。プロフィールを拝見し、ぜひ指導をお願いしたくご連絡しました。`
      const id = await be.createContract({ coach: c.uid, coachName: c.name, player: me, playerName: profile.name, clubId: club.id, clubName: club.name, clubCode: code, title: title.slice(0, 60), fee, message: msg, status: 'proposed', by: me, postId: openPost?.id, at: Date.now() })
      await be.sendMessage(id, { from: me, fromName: profile.name, text: msg, at: Date.now() })
      await be.notify(c.uid, `【指導の依頼】${club.name}から「${title}」の依頼が届きました`, 'contract').catch(() => {})
      setLast({ kind: 'like', id: c.uid, contractId: id })
      toast(`${c.name}さんに依頼を送りました`)
    } catch { toast('送れませんでした。時間をおいてお試しください') }
  }
  const pass = (c: Cand) => { passed.add(c.uid); setLast({ kind: 'pass', id: c.uid }) }
  const undo = async () => {
    if (!last) return
    if (last.kind === 'pass') passed.remove(last.id)
    else if (last.contractId) { await be.setContractStatus(last.contractId, 'withdrawn').catch(() => {}); toast('依頼を取り消しました') }
    setLast(null)
  }

  return (
    <>
      <PageHeader title="指導者をさがす" sub={`${club.sport}・${club.areaLabel}`} right={<HeadIcons count={flt.count} onFilter={() => setFOpen(true)} onPost={() => nav('/posts')} />} />
      <FirstTip coach={false} />
      {list === null ? <Skeleton className="h-[440px]" /> : (
        <SwipeDeck
          items={deck}
          likeLabel={'依頼'}
          likeText={c => (c.app ? '成立させる' : '依頼する')}
          reserve={290}
          passLabel="見送る"
          onLike={like}
          onPass={pass}
          onInfo={setInfo}
          canUndo={!!last}
          onUndo={undo}
          empty={<Empty icon={<Search />} title={passed.ids.length ? '条件に合う指導者はすべて見ました' : flt.count ? '絞り込みの条件に合う指導者がいません' : engaged ? 'いまは新しい候補がいません' : 'いま依頼できる指導者がまだいません'} text={passed.ids.length || flt.count ? '募集を出しておくと、条件の合う近くの指導者にお知らせが届き、応募を待てます' : engaged ? `条件に合う指導者${engaged}人とは、すでに依頼ずみか指導中です。やりとりの状況は「やりとり」で確認できます。募集を出しておくと、新しく登録した指導者から応募が届きます` : `${club.sport}・${club.areaLabel}周辺で、本人確認と安全研修を終えた指導者がまだ登録されていません。募集を出しておくと、登録した指導者から応募が届きます`} action={<div className="flex flex-col gap-2">{flt.count > 0 && <Button variant="soft" onClick={() => flt.save(NOF)}>絞り込みをクリア</Button>}{passed.ids.length > 0 && <Button variant="soft" onClick={passed.clear}>見送った指導者をもう一度見る</Button>}{engaged > 0 && <Button variant="soft" onClick={() => nav('/talk')}>やりとりを見る</Button>}<Button onClick={() => nav('/posts')}><Megaphone size={16} />募集を出す</Button></div>} />}
          render={c => (
            <div className="flex h-full flex-col">
              <div className="relative flex flex-1 flex-col items-center justify-center bg-gradient-to-br from-navy to-brand px-5 py-5 text-white">
                <div className="absolute right-4 top-4 rounded-full bg-white p-1"><Ring value={c.m.score} size={60} stroke={6}><div className="text-center leading-none text-ink"><div className="text-[18px] font-black">{c.m.score}</div><div className="text-[9px] text-ink-3">相性</div></div></Ring></div>
                <div className="rounded-full ring-4 ring-white/30"><Avatar name={c.name} size={84} photo={c.photo} /></div>
                <div className="mt-2 text-[24px] font-black">{c.name}</div>
                <div className="text-[13px] opacity-80">{(c.sports || []).join('・')}</div>
                {c.app && <div className="mt-2 inline-flex items-center gap-1 rounded-full bg-lime px-3 py-1 text-[12px] font-black text-navy"><Heart size={13} fill="currentColor" />相手もあなたに興味あり</div>}
              </div>
              <div className="space-y-2 p-5">
                <div className="flex items-center gap-1 text-[12px] font-bold text-emerald-600"><BadgeCheck size={14} />本人確認・安全研修 済み</div>
                <Meta parts={[`${c.m.dist.toFixed(1)}km`, (c.days || []).map(d => DOW[d]).join('') || '曜日未設定', c.rate ? `希望 ${yen(c.rate)}` : undefined]} />
                {c.bio && <p className="line-clamp-2 text-[13px] leading-relaxed text-ink-2">{c.bio}</p>}
              </div>
            </div>
          )}
        />
      )}
      <Sheet open={!!info} onClose={() => setInfo(null)} title={info?.name}>
        {info && <><div className="mb-4 rounded-2xl bg-canvas p-4"><FitBars parts={info.m.parts} score={info.m.score} /></div><div className="text-[13px] text-ink-2">{(info.sports || []).join('・')}／{info.areaLabel}／{km(club.lat, club.lon, info.lat ?? club.lat, info.lon ?? club.lon).toFixed(1)}km</div>{info.license && <p className="mt-2 text-[14px] font-bold">{info.license}</p>}<p className="mt-3 whitespace-pre-wrap text-[14px] leading-relaxed">{info.bio || '自己紹介はまだありません。'}</p>{(info.photos || []).filter(x => !!safePhoto(x)).length > 0 && <div className="-mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-1">{(info.photos || []).filter(x => !!safePhoto(x)).slice(0, 4).map((x, k) => <img key={k} src={x} alt={`${info.name}さんの活動の様子 ${k + 1}`} loading="lazy" className="h-28 w-40 shrink-0 rounded-xl border border-line object-cover" />)}</div>}<p className="mt-4 text-[12px] text-ink-3">カードを右にスワイプすると、{openPost ? `募集「${openPost.title}」の条件で` : ''}依頼を送れます。送ったあとはメッセージで条件を相談できます。</p><div className="mt-3 text-right"><ReportButton type="user" id={info.uid} name={info.name} /></div></>}
      </Sheet>
      <FilterSheet open={fOpen} onClose={() => setFOpen(false)} f={flt.f} save={flt.save} coach={false} />
      {matched && <MatchModal a={club.name} aPhoto={club.photo} b={matched.name} bPhoto={matched.photo} sub={`${matched.name}さんがチームの指導者になりました`} onChat={() => nav(`/requests/${matched.id}`)} onClose={() => setMatched(null)} />}
    </>
  )
}

export default function Match() {
  const { isAdmin, coachMode } = useApp()
  if (isAdmin) return <ClubMatch />
  if (coachMode) return <CoachMatch />
  return <><PageHeader title="マッチング" /><Empty icon={<Handshake />} title="マッチングはチームの運営者と指導者が使えます" /></>
}
