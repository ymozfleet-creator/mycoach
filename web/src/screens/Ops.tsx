import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Ban, Inbox, Mail, RotateCcw, Search, ShieldCheck, ShieldX } from 'lucide-react'
import { useApp } from '../lib/store'
import { Avatar, Badge, Button, Card, Empty, Field, inputCls, PageHeader, Section, Segmented, Sheet, Skeleton, cx } from '../components/ui'
import { MatchSteps, stepOf, STEPS } from '../components/MatchVisuals'
import type { AuditLog, Contract, OpsData, Profile } from '../lib/types'
import { relTime, yen } from '../lib/util'
import { kindOf } from '../lib/teams'
import { ReviewTab } from './OpsReview'

type Tab = 'home' | 'users' | 'review' | 'deals' | 'inbox'
const TABS: { value: Tab; label: string }[] = [
  { value: 'home', label: '概要' }, { value: 'users', label: '利用者' }, { value: 'review', label: '審査' },
  { value: 'deals', label: '取引' }, { value: 'inbox', label: '問合せ' },
]

/* ---------- 集計（画面に出す数字はすべてここで計算する） ---------- */
export function opsSummary(d: OpsData) {
  const live = d.users.filter(u => !u.deleted)
  const coaches = live.filter(u => u.role === 'coach')
  const k = (s: Contract['status']) => d.contracts.filter(c => c.status === s).length
  const paid = d.payments
  return {
    teams: d.clubs.length,
    teamAdmins: live.filter(u => u.role === 'admin').length,
    coaches: coaches.length,
    coachesReady: coaches.filter(u => u.verified === 'approved' && u.training).length,
    pendingVerify: live.filter(u => u.verified === 'pending').length,
    suspended: live.filter(u => u.suspended).length,
    postsOpen: d.posts.filter(p => p.status === 'open').length,
    proposed: k('proposed'), active: k('active'), completed: k('completed'),
    stopped: k('declined') + k('withdrawn'),
    reportsNew: d.reports.filter(r => r.status === 'new').length,
    inquiriesNew: d.inquiries.filter(q => q.status === 'new').length,
    payCount: paid.length,
    payTotal: paid.reduce((s, p) => s + (p.amount || 0), 0), // チームが支払った合計（システム利用料込み）
    netTotal: paid.reduce((s, p) => s + (p.net || 0), 0), // 指導者への支払い合計（事務手数料差し引き後）
    unreleased: paid.filter(p => !p.released).length,
    unreleasedNet: paid.filter(p => !p.released).reduce((s, p) => s + (p.net || 0), 0),
  }
}

const ROLE: Record<string, string> = { admin: 'チーム運営', coach: '指導者', member: '保護者・生徒', school: '学校' }
const ACTION: Record<string, string> = {
  verify_approve: '本人確認を承認', verify_reject: '本人確認を差し戻し', suspend: '利用停止', unsuspend: '利用停止を解除',
  moderate_post: '募集を非表示', moderate_user: 'プロフィール写真を非表示', moderate_club: 'チームの写真を非表示', inquiry_done: 'お問い合わせを対応済みに',
}

/** 運営事務局のコンソール。お金を動かす操作（返金・取り消し）は持たない（Stripeの管理画面で行う） */
export default function Ops() {
  const { be, isOps } = useApp()
  const [sp, setSp] = useSearchParams()
  const tab = (TABS.find(t => t.value === sp.get('tab'))?.value || 'home') as Tab
  const [d, setD] = useState<OpsData | null>(null)
  const [err, setErr] = useState('')
  const reload = useCallback(() => { setErr(''); be.opsLoad().then(setD).catch(e => setErr((e as Error).message)) }, [be])
  useEffect(() => { if (isOps) reload() }, [isOps, reload])
  if (!isOps) return <><PageHeader title="運営コンソール" back /><Empty icon={<ShieldX />} title="この画面は運営事務局専用です" /></>
  return (
    <>
      <PageHeader title="運営コンソール" back sub="運営事務局専用" right={<button aria-label="最新にする" onClick={reload} className="grid h-10 w-10 place-items-center rounded-full bg-white shadow-card"><RotateCcw size={18} /></button>} />
      <div className="mb-4"><Segmented value={tab} options={TABS} onChange={v => setSp({ tab: v }, { replace: true })} /></div>
      {err && <Card className="mb-3 text-[14px] text-red-600">読み込めませんでした：{err}</Card>}
      {tab === 'review' ? <ReviewTab onChange={reload} /> : !d ? <Skeleton className="h-40" /> :
        tab === 'home' ? <HomeTab d={d} go={t => setSp({ tab: t }, { replace: true })} /> :
        tab === 'users' ? <UsersTab d={d} onChange={reload} /> :
        tab === 'deals' ? <DealsTab d={d} /> : <InboxTab d={d} onChange={reload} />}
    </>
  )
}

/* ---------- 概要 ---------- */
function Num({ n, label, sub, tone, onClick }: { n: number | string; label: string; sub?: string; tone?: 'warn' | 'danger'; onClick?: () => void }) {
  return (
    <Card onClick={onClick} className={cx('!p-3', tone === 'danger' && Number(n) > 0 && 'ring-2 ring-red-300', tone === 'warn' && Number(n) > 0 && 'ring-2 ring-amber-300')}>
      <div className="text-[24px] font-black leading-none">{n}</div>
      <div className="mt-1 text-[12px] font-bold text-ink-2">{label}</div>
      {sub && <div className="text-[11px] text-ink-3">{sub}</div>}
    </Card>
  )
}
function HomeTab({ d, go }: { d: OpsData; go: (t: Tab) => void }) {
  const s = opsSummary(d)
  return (
    <>
      <Section title="対応が必要なこと">
        <div className="grid grid-cols-2 gap-2">
          <Num n={s.pendingVerify} label="本人確認の審査待ち" tone="warn" onClick={() => go('review')} />
          <Num n={s.reportsNew} label="未対応の通報" tone="danger" onClick={() => go('review')} />
          <Num n={s.inquiriesNew} label="未対応のお問い合わせ" tone="warn" onClick={() => go('inbox')} />
          <Num n={s.unreleased} label="送金待ちの謝金" sub={`指導者へ ${yen(s.unreleasedNet)}（7日で自動送金）`} onClick={() => go('deals')} />
        </div>
      </Section>
      <Section title="登録">
        <div className="grid grid-cols-3 gap-2">
          <Num n={s.teams} label="チーム" sub={`運営者 ${s.teamAdmins}人`} onClick={() => go('users')} />
          <Num n={s.coaches} label="指導者" sub={`応募できる ${s.coachesReady}人`} onClick={() => go('users')} />
          <Num n={s.suspended} label="利用停止中" onClick={() => go('users')} />
        </div>
      </Section>
      <Section title="マッチング">
        <div className="grid grid-cols-3 gap-2">
          <Num n={s.postsOpen} label="募集中" />
          <Num n={s.proposed} label="応募・依頼中" onClick={() => go('deals')} />
          <Num n={s.active} label="指導中（成立）" onClick={() => go('deals')} />
          <Num n={s.completed} label="終了" onClick={() => go('deals')} />
          <Num n={s.stopped} label="お断り・取り下げ" onClick={() => go('deals')} />
          <Num n={s.active + s.completed ? `${Math.round(((s.active + s.completed) / Math.max(1, s.active + s.completed + s.stopped + s.proposed)) * 100)}%` : '-'} label="成立率" sub="成立÷すべてのやりとり" />
        </div>
      </Section>
      <Section title="お金（これまでの合計）">
        <Card className="space-y-2 text-[14px]">
          <div className="flex justify-between"><span className="text-ink-2">支払い件数</span><b>{s.payCount}件</b></div>
          <div className="flex justify-between"><span className="text-ink-2">チームの支払い合計（システム利用料込み）</span><b>{yen(s.payTotal)}</b></div>
          <div className="flex justify-between"><span className="text-ink-2">指導者への支払い合計（事務手数料差し引き後）</span><b>{yen(s.netTotal)}</b></div>
          <div className="flex justify-between border-t border-line pt-2"><span className="font-bold">差額（運営の手数料収入）</span><b>{yen(s.payTotal - s.netTotal)}</b></div>
          <p className="text-[11px] text-ink-3">差額からStripeの決済手数料などが差し引かれます。正確な入金額はStripeの管理画面でご確認ください。返金・取り消しもStripeの管理画面で行います。</p>
        </Card>
      </Section>
    </>
  )
}

/* ---------- 利用者 ---------- */
function UsersTab({ d, onChange }: { d: OpsData; onChange: () => void }) {
  const { be, authUser, toast } = useApp()
  const [q, setQ] = useState('')
  const [f, setF] = useState<'all' | 'coach' | 'admin' | 'stop'>('all')
  const [sel, setSel] = useState<Profile | null>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const clubName = (id: string) => d.clubs.find(c => c.id === id)?.name || 'チーム'
  const rows = useMemo(() => d.users.filter(u => !u.deleted)
    .filter(u => f === 'all' || (f === 'stop' ? u.suspended : u.role === f))
    .filter(u => !q.trim() || (u.name || '').replace(/\s/g, '').includes(q.replace(/\s/g, '')) || (u.clubIds || []).some(id => clubName(id).includes(q.trim())))
    .sort((a, b) => Number(!!b.suspended) - Number(!!a.suspended) || (b.createdAt || 0) - (a.createdAt || 0)), [d, q, f])
  const stats = (u: Profile) => {
    const ks = d.contracts.filter(k => k.coach === u.uid || k.player === u.uid)
    return { deals: ks.length, active: ks.filter(k => k.status === 'active').length, earned: d.payments.filter(p => p.coach === u.uid).reduce((s, p) => s + (p.net || 0), 0) }
  }
  const toggle = async (on: boolean) => {
    if (!sel) return
    setBusy(true)
    try { await be.setSuspended(sel.uid, on, note.trim()); toast(on ? `${sel.name}さんの利用を停止しました` : `${sel.name}さんの利用停止を解除しました`); setSel(null); setNote(''); onChange() }
    catch { toast('更新できませんでした。権限をご確認ください') }
    setBusy(false)
  }
  const self = sel && sel.uid === authUser?.uid
  return (
    <>
      <div className="relative mb-2"><Search size={18} className="absolute left-3 top-3.5 text-ink-3" /><input className={cx(inputCls, 'pl-10')} value={q} onChange={e => setQ(e.target.value)} placeholder="名前・チーム名で検索" /></div>
      <Segmented value={f} options={[{ value: 'all', label: 'すべて' }, { value: 'coach', label: '指導者' }, { value: 'admin', label: 'チーム運営' }, { value: 'stop', label: '停止中' }]} onChange={setF} />
      <p className="my-2 text-[12px] text-ink-3">{rows.length}人</p>
      {!rows.length ? <Empty icon={<Search />} title="該当する利用者はいません" /> : (
        <Card className="divide-y divide-line !py-0">
          {rows.map(u => (
            <button key={u.uid} onClick={() => { setSel(u); setNote(u.suspendNote || '') }} className="flex w-full items-center gap-3 py-3 text-left">
              <Avatar name={u.name || '?'} size={40} photo={u.photo} />
              <span className="min-w-0 flex-1">
                <b className="block truncate text-[14px]">{u.name || '（名前未設定）'}</b>
                <span className="block truncate text-[12px] text-ink-2">{ROLE[u.role] || u.role}{u.clubIds?.length ? `・${u.clubIds.map(clubName).join('、')}` : ''}</span>
              </span>
              {u.suspended ? <Badge tone="danger">停止中</Badge> : u.isAdmin ? <Badge tone="info">事務局</Badge> : u.role === 'coach' ? (u.verified === 'approved' && u.training ? <Badge tone="ok">応募可</Badge> : u.verified === 'pending' ? <Badge tone="warn">審査待ち</Badge> : <Badge tone="none">準備中</Badge>) : null}
            </button>
          ))}
        </Card>
      )}
      <Sheet open={!!sel} onClose={() => setSel(null)} title={sel?.name || '利用者'} footer={sel && !self && !sel.isAdmin && (
        sel.suspended
          ? <Button block size="lg" loading={busy} onClick={() => toggle(false)}><ShieldCheck size={18} />利用停止を解除する</Button>
          : <Button block size="lg" variant="danger" loading={busy} disabled={!note.trim()} onClick={() => toggle(true)}><Ban size={18} />利用を停止する</Button>
      )}>
        {sel && (() => {
          const st = stats(sel)
          return (
            <>
              <div className="mb-3 flex items-center gap-3"><Avatar name={sel.name || '?'} size={56} photo={sel.photo} /><div><div className="text-[13px] text-ink-2">{ROLE[sel.role] || sel.role}{sel.isAdmin ? '・運営事務局' : ''}</div><div className="text-[12px] text-ink-3">{sel.createdAt ? `登録 ${new Date(sel.createdAt).toLocaleDateString('ja-JP')}` : ''}</div></div></div>
              <Card className="mb-3 space-y-1.5 !p-3 text-[13px]">
                {sel.role === 'coach' && <>
                  <div className="flex justify-between"><span className="text-ink-2">種目・地域</span><b className="text-right">{(sel.sports || []).join('・') || '-'}／{sel.areaLabel || '-'}</b></div>
                  <div className="flex justify-between"><span className="text-ink-2">本人確認</span><b>{sel.verified === 'approved' ? '確認済み' : sel.verified === 'pending' ? '審査待ち' : '未提出'}</b></div>
                  <div className="flex justify-between"><span className="text-ink-2">安全研修</span><b>{sel.training ? `修了${sel.trainingAt ? `（${new Date(sel.trainingAt).toLocaleDateString('ja-JP')}）` : ''}` : '未修了'}</b></div>
                  <div className="flex justify-between"><span className="text-ink-2">評価・指導回数</span><b>{sel.ratingCount ? `★${sel.ratingAvg}（${sel.ratingCount}件）` : '-'}・{sel.lessonCount || 0}回</b></div>
                  <div className="flex justify-between"><span className="text-ink-2">受け取った謝金の合計</span><b>{yen(st.earned)}</b></div>
                </>}
                <div className="flex justify-between"><span className="text-ink-2">所属チーム</span><b className="text-right">{sel.clubIds?.length ? sel.clubIds.map(clubName).join('、') : 'なし'}</b></div>
                <div className="flex justify-between"><span className="text-ink-2">やりとり（うち指導中）</span><b>{st.deals}件（{st.active}件）</b></div>
              </Card>
              {self ? <p className="text-[13px] text-ink-2">自分自身の利用停止はできません。</p> : sel.isAdmin ? <p className="text-[13px] text-ink-2">運営事務局のアカウントは、この画面から停止できません（Firebaseの管理画面で事務局の権限を外してから行ってください）。</p> : (
                <Field label={sel.suspended ? '停止の理由（記録）' : '停止する理由（必須・監査ログに残ります）'}>
                  <textarea className={cx(inputCls, 'h-24 py-2')} maxLength={300} value={note} disabled={!!sel.suspended} onChange={e => setNote(e.target.value)} placeholder="例：通報を受け、規約違反（不適切なメッセージ）を確認したため" />
                </Field>
              )}
              {!self && !sel.isAdmin && !sel.suspended && <p className="text-[12px] text-ink-3">停止すると、この利用者はアプリを開いても「ご利用いただけません」と表示され、データの閲覧・書き込み・決済ができなくなります。解除はいつでもできます。</p>}
            </>
          )
        })()}
      </Sheet>
    </>
  )
}

/* ---------- マッチング・支払い（閲覧のみ） ---------- */
function DealsTab({ d }: { d: OpsData }) {
  const [f, setF] = useState<'all' | 'proposed' | 'active' | 'done' | 'stop'>('all')
  const [sel, setSel] = useState<Contract | null>(null)
  const name = (uid: string) => d.users.find(u => u.uid === uid)?.name || '（退会など）'
  const rows = d.contracts.filter(k => k.clubId).filter(k => f === 'all' || (f === 'done' ? k.status === 'completed' : f === 'stop' ? k.status === 'declined' || k.status === 'withdrawn' : k.status === f))
  const waiting = d.payments.filter(p => !p.released)
  return (
    <>
      {waiting.length > 0 && (
        <Section title={`送金待ちの謝金（${waiting.length}件）`}>
          <Card className="divide-y divide-line !py-0">
            {waiting.map(p => (
              <div key={p.id} className="flex items-center justify-between py-2.5 text-[13px]">
                <span className="min-w-0 truncate">{name(p.coach)}<span className="text-ink-3">・{relTime(p.ts)}</span></span>
                <b>{yen(p.net)}</b>
              </div>
            ))}
          </Card>
          <p className="mt-1 text-[11px] text-ink-3">チームが確認するか、支払いから7日たつと自動で送金されます。</p>
        </Section>
      )}
      <Segmented value={f} options={[{ value: 'all', label: 'すべて' }, { value: 'proposed', label: STEPS[0] }, { value: 'active', label: '指導中' }, { value: 'done', label: '終了' }, { value: 'stop', label: 'お断り等' }]} onChange={setF} />
      <p className="my-2 text-[12px] text-ink-3">{rows.length}件（新しい順）</p>
      {!rows.length ? <Empty icon={<Inbox />} title="該当するやりとりはありません" /> : (
        <div className="space-y-2">
          {rows.map(k => (
            <Card key={k.id} onClick={() => setSel(k)} className="!p-3">
              <div className="flex items-center justify-between gap-2"><b className="truncate text-[14px]">{k.clubName || 'チーム'} × {k.coachName || name(k.coach)}</b><span className="shrink-0 text-[11px] text-ink-3">{relTime(k.at)}</span></div>
              <div className="mb-2 truncate text-[12px] text-ink-2">{k.title}・{yen(k.fee)}／回</div>
              <MatchSteps k={k} compact />
            </Card>
          ))}
        </div>
      )}
      <Sheet open={!!sel} onClose={() => setSel(null)} title={sel ? `${sel.clubName} × ${sel.coachName}` : ''}>
        {sel && (() => {
          const pays = d.payments.filter(p => p.contractId === sel.id)
          const club = d.clubs.find(c => c.id === sel.clubId)
          return (
            <>
              <div className="mb-4"><MatchSteps k={sel} /></div>
              <Card className="mb-3 space-y-1.5 !p-3 text-[13px]">
                <div className="flex justify-between"><span className="text-ink-2">内容</span><b className="text-right">{sel.title}</b></div>
                <div className="flex justify-between"><span className="text-ink-2">チーム</span><b className="text-right">{sel.clubName}{club ? `（${kindOf(club)}${club.orgName ? `・${club.orgName}` : ''}）` : ''}</b></div>
                <div className="flex justify-between"><span className="text-ink-2">指導者</span><b>{sel.coachName}</b></div>
                <div className="flex justify-between"><span className="text-ink-2">1回の謝金</span><b>{yen(sel.fee)}</b></div>
                <div className="flex justify-between"><span className="text-ink-2">はじめたのは</span><b>{sel.by === sel.coach ? '指導者（応募）' : 'チーム（依頼）'}</b></div>
                <div className="flex justify-between"><span className="text-ink-2">状況</span><b>{stepOf(sel).stopped || STEPS[Math.min(stepOf(sel).done, 3)]}</b></div>
              </Card>
              <div className="mb-1 text-[14px] font-black">支払い（{pays.length}件）</div>
              {!pays.length ? <p className="text-[13px] text-ink-3">まだ支払いはありません。</p> : (
                <Card className="divide-y divide-line !py-0 text-[13px]">
                  {pays.map(p => (
                    <div key={p.id} className="py-2.5">
                      <div className="flex justify-between"><span>{new Date(p.ts).toLocaleDateString('ja-JP')}</span>{p.released ? <Badge tone="ok">送金済み</Badge> : <Badge tone="warn">送金待ち</Badge>}</div>
                      <div className="mt-1 flex justify-between text-ink-2"><span>チームの支払い {yen(p.amount)}</span><span>指導者へ {yen(p.net)}</span></div>
                    </div>
                  ))}
                </Card>
              )}
              <p className="mt-3 text-[11px] text-ink-3">メッセージの内容は、プライバシー保護のためこの画面には表示しません。トラブルの確認でやりとりの内容が必要な場合は、当事者の同意を得て確認してください。返金・取り消しはStripeの管理画面で行います。</p>
            </>
          )
        })()}
      </Sheet>
    </>
  )
}

/* ---------- お問い合わせ・監査ログ ---------- */
function InboxTab({ d, onChange }: { d: OpsData; onChange: () => void }) {
  const { be, toast } = useApp()
  const [busy, setBusy] = useState('')
  const name = (uid: string) => d.users.find(u => u.uid === uid)?.name
  const target = (a: AuditLog) => name(a.target) || d.posts.find(p => p.id === a.target)?.title || d.clubs.find(c => c.id === a.target)?.name || d.inquiries.find(q => q.id === a.target)?.org || a.target
  const qs = [...d.inquiries].sort((a, b) => Number(b.status === 'new') - Number(a.status === 'new') || b.at - a.at)
  const done = async (id: string) => { setBusy(id); try { await be.setInquiryDone(id); toast('対応済みにしました'); onChange() } catch { toast('更新できませんでした') } setBusy('') }
  return (
    <>
      <Section title={`お問い合わせ（未対応 ${d.inquiries.filter(q => q.status === 'new').length}件）`}>
        {!qs.length ? <Empty icon={<Mail />} title="お問い合わせはありません" /> : (
          <div className="space-y-2">
            {qs.map(q => (
              <Card key={q.id} className={cx('!p-3', q.status === 'done' && 'opacity-60')}>
                <div className="flex items-center justify-between gap-2"><b className="truncate text-[14px]">{q.org}</b>{q.status === 'new' ? <Badge tone="warn">未対応</Badge> : <Badge tone="ok">対応済み</Badge>}</div>
                <div className="text-[12px] text-ink-2">{q.name}・{q.role}・{relTime(q.at)}</div>
                {q.msg && <p className="mt-1.5 whitespace-pre-wrap text-[13px]">{q.msg}</p>}
                <div className="mt-2 flex gap-2">
                  <a href={`mailto:${encodeURIComponent(q.email)}?subject=${encodeURIComponent('【MyCOACH-MyTEAM】お問い合わせへのご回答')}`} className="inline-flex h-9 items-center gap-1 rounded-xl bg-canvas px-3 text-[13px] font-bold"><Mail size={15} />メールで返信</a>
                  {q.status === 'new' && <Button size="sm" loading={busy === q.id} onClick={() => done(q.id)}>対応済みにする</Button>}
                </div>
              </Card>
            ))}
          </div>
        )}
      </Section>
      <Section title="操作の記録（監査ログ）">
        {!d.audit.length ? <Empty icon={<Inbox />} title="記録はまだありません" /> : (
          <Card className="divide-y divide-line !py-0">
            {d.audit.slice(0, 100).map(a => (
              <div key={a.id} className="py-2.5 text-[13px]">
                <div className="flex justify-between gap-2"><b>{ACTION[a.action] || a.action}</b><span className="shrink-0 text-[11px] text-ink-3">{new Date(a.at).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span></div>
                <div className="text-[12px] text-ink-2">対象：{target(a)}・操作：{name(a.by) || a.by}</div>
                {a.note && <div className="text-[12px] text-ink-3">{a.note}</div>}
              </div>
            ))}
          </Card>
        )}
        <p className="mt-1 text-[11px] text-ink-3">記録は追加のみで、変更・削除はできません（最新100件を表示）。</p>
      </Section>
    </>
  )
}
