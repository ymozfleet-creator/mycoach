import { useState } from 'react'
import { Building2, ChevronDown, ChevronRight, GraduationCap, Plus, Trash2, UserRound, Users, Whistle } from './icons'
import { Button, Field, inputCls, cx } from '../components/ui'
import { useApp } from '../lib/store'
import { AREAS, SPORTS } from '../lib/places'
import type { Role } from '../lib/types'
import { DOW, uid6 } from '../lib/util'
import { FEATURES, opsMode } from '../lib/features'
import { TEAM_KINDS, cleanOrgName, type TeamKind } from '../lib/teams'
import { readIntent, clearIntent } from '../lib/intent'


export default function Onboarding() {
  const { be, authUser, profile, toast } = useApp()
  const [step, setStep] = useState(profile?.role ? 1 : 0)
  const [role, setRole] = useState<Role>(profile?.role || readIntent() || (FEATURES.members ? 'member' : 'admin'))
  const [name, setName] = useState(profile?.name || authUser?.displayName || '')
  const [code, setCode] = useState('')
  const [kids, setKids] = useState([{ name: '', grade: '中学1年' }])
  const [club, setClub] = useState({ name: '', sport: 'バスケットボール', area: '東京都中野区', fee: FEATURES.fees ? 3000 : 0, venue: '', indoor: true, kind: '地域クラブ' as TeamKind, orgName: '' })
  const [coach, setCoach] = useState({ sports: opsMode() ? ['バスケットボール'] : [] as string[], days: [6, 0], license: '', area: '東京都中野区' })
  const [more, setMore] = useState(false) // 「あとで設定できる項目」を開く
  const [allSports, setAllSports] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [org, setOrg] = useState(profile?.org || '')
  const [agree, setAgree] = useState(!!profile?.agreedAt)
  if (!authUser) return null
  const uid = authUser.uid

  const finish = async () => {
    setErr(''); setBusy(true)
    try {
      if (!name.trim()) throw new Error('お名前を入力してください')
      if (role === 'admin') {
        if (!club.name.trim()) throw new Error('チーム名を入力してください')
        if (opsMode() && !club.venue.trim()) throw new Error('主な活動場所を入力してください')
        await be.saveProfile({ uid, name: name.trim(), role, clubIds: profile?.clubIds || [], agreedAt: Date.now() })
        const [lat, lon] = AREAS[club.area]
        await be.createClub({ name: club.name.trim(), sport: club.sport, areaLabel: club.area, lat, lon, venues: club.venue.trim() ? [{ name: club.venue.trim(), indoor: club.indoor }] : [], fee: Number(club.fee) || 0, ownerUid: uid, kind: club.kind, ...(cleanOrgName(club.orgName) ? { orgName: cleanOrgName(club.orgName) } : {}) })
        clearIntent(); location.hash = '#/match'
        toast('チームを登録しました。条件の合う指導者を探しましょう')
      } else {
        if (!code.trim() && role !== 'coach') throw new Error('招待コードを入力してください')
        if (role === 'coach' && !coach.sports.length) throw new Error('指導できる種目を1つ以上選んでください')
        const [lat, lon] = AREAS[coach.area]
        await be.saveProfile(role === 'coach'
          ? { uid, name: name.trim(), role, clubIds: profile?.clubIds || [], agreedAt: Date.now(), sports: coach.sports, days: coach.days, license: coach.license, areaLabel: coach.area, lat, lon, verified: 'none', training: false }
          : role === 'school' ? { uid, name: name.trim(), role, clubIds: profile?.clubIds || [], agreedAt: Date.now(), org: org.trim() }
          : { uid, name: name.trim(), role, clubIds: profile?.clubIds || [], agreedAt: Date.now() })
        if (role === 'coach' && !code.trim()) { clearIntent(); location.hash = '#/match'; toast('登録しました。募集を見ながら、応募の準備を進めましょう'); return }
        const clubId = await be.joinClub(code, uid)
        if (role === 'member') {
          // 運営が先に登録した同名の会員がいれば、その会員にご家庭をひも付ける
          const existing = await new Promise<import('../lib/types').Player[]>(res => { let u: () => void = () => {}; u = be.watchPlayers(clubId, null, ps => { res(ps); setTimeout(() => u()) }) })
          for (const k of kids.filter(k => k.name.trim())) {
            const same = existing.find(p => p.name.replace(/\s/g, '') === k.name.replace(/\s/g, ''))
            if (same) await be.savePlayer(clubId, { ...same, guardianUids: [...new Set([...same.guardianUids, uid])] })
            else await be.savePlayer(clubId, { id: 'p' + uid6(), name: k.name.trim(), grade: k.grade, guardianUids: [uid], discount: 0 })
          }
        }
        toast('クラブに参加しました')
      }
    } catch (e) { setErr((e as Error).message) } finally { setBusy(false) }
  }

  const roles: { r: Role; icon: React.ReactNode; t: string; d: string }[] = ([
    { r: 'admin', icon: <Building2 />, t: 'チームの運営（指導者を探す）', d: FEATURES.schedule ? '予定・会員・会費の管理、指導者探し（学校の顧問も）' : '地域クラブ・少年団・クラブチーム・部活動などの運営者、自治体・運営団体の方' },
    { r: 'coach', icon: <Whistle />, t: '指導者（チームを探す）', d: 'チームの募集に応募、依頼への返事、謝金の受け取り' },
    { r: 'member', icon: <Users />, t: '保護者・生徒', d: '予定の確認、出欠、会費の支払い' },
    { r: 'school', icon: <GraduationCap />, t: '学校・教育委員会', d: '生徒の活動状況・安全・ガイドラインの確認' },
  ] as { r: Role; icon: React.ReactNode; t: string; d: string }[]).filter(x => (x.r !== 'member' || FEATURES.members) && (x.r !== 'school' || FEATURES.school))

  // マッチング特化：1画面・必須は最小限（チーム：名前・チーム名・種目・地域／指導者：名前・種目・地域）
  if (!opsMode()) {
    const isCoach = role === 'coach'
    const ok = name.trim() && (isCoach ? coach.sports.length > 0 : club.name.trim())
    const sports = allSports ? SPORTS : SPORTS.slice(0, 10)
    const chip = (on: boolean) => cx('rounded-full border px-3 py-2 text-[14px] font-bold', on ? 'border-brand bg-brand text-white' : 'border-line bg-white text-ink-2')
    return (
      <div className="mx-auto min-h-[100dvh] max-w-md px-5 pb-16 pt-[calc(env(safe-area-inset-top)+24px)] animate-up">
        <p className="text-[13px] font-bold text-brand">かんたん登録・約1分・無料</p>
        <h1 className="mt-1 text-[26px] font-black leading-tight">{isCoach ? '指導者として登録' : 'チームを登録'}</h1>
        <p className="mt-1 text-[14px] text-ink-2">{isCoach ? '登録後すぐに、近くのチームの募集を見られます。' : '登録後すぐに、近くの指導者を探せます。'}</p>
        <div className="mt-5 grid grid-cols-2 gap-2" role="radiogroup" aria-label="登録する立場">
          {([['admin', 'チーム', '指導者を探す', <Building2 key="b" size={22} />], ['coach', '指導者', 'チームを探す', <Whistle key="w" size={22} />]] as const).map(([r, t, d, icon]) => (
            <button key={r} role="radio" aria-checked={role === r} aria-label={`${t}として登録（${d}）`} onClick={() => { setRole(r); setErr('') }} className={cx('flex items-center gap-2.5 rounded-2xl border-2 bg-white p-3 text-left shadow-card transition active:scale-[.98]', role === r ? 'border-brand' : 'border-transparent')}>
              <span className={cx('grid h-10 w-10 shrink-0 place-items-center rounded-xl', role === r ? 'bg-brand text-white' : 'bg-brand-50 text-brand')}>{icon}</span>
              <span className="min-w-0"><b className="block text-[15px]">{t}</b><span className="text-[12px] text-ink-2">{d}</span></span>
            </button>
          ))}
        </div>
        <div className="mt-5">
          <Field label="お名前"><input className={inputCls} value={name} onChange={e => setName(e.target.value)} placeholder="例：加藤 由美" autoComplete="name" /></Field>
          {isCoach ? (
            <>
              <Field label="指導できる種目（複数選べます）">
                <div className="flex flex-wrap gap-2">{sports.map(x => <button key={x} onClick={() => setCoach({ ...coach, sports: coach.sports.includes(x) ? coach.sports.filter(y => y !== x) : [...coach.sports, x] })} className={chip(coach.sports.includes(x))}>{x}</button>)}
                  {!allSports && <button onClick={() => setAllSports(true)} className="rounded-full px-3 py-2 text-[14px] font-bold text-brand">ほかの種目 ＋</button>}</div>
              </Field>
              <Field label="活動できる地域"><select className={inputCls} value={coach.area} onChange={e => setCoach({ ...coach, area: e.target.value })}>{Object.keys(AREAS).map(a => <option key={a}>{a}</option>)}</select></Field>
            </>
          ) : (
            <>
              <Field label="チーム名"><input className={inputCls} maxLength={60} value={club.name} onChange={e => setClub({ ...club, name: e.target.value })} placeholder="例：中野区 地域バスケットボールクラブ" /></Field>
              <div>
                <Field label="種目"><select className={inputCls} value={club.sport} onChange={e => setClub({ ...club, sport: e.target.value })}>{SPORTS.map(x => <option key={x}>{x}</option>)}</select></Field>
                <Field label="活動地域"><select className={inputCls} value={club.area} onChange={e => setClub({ ...club, area: e.target.value })}>{Object.keys(AREAS).map(a => <option key={a}>{a}</option>)}</select></Field>
              </div>
            </>
          )}
          <button onClick={() => setMore(!more)} aria-expanded={more} className="mb-3 flex w-full items-center justify-between rounded-xl bg-white px-4 py-3 text-left text-[14px] font-bold text-ink-2 shadow-card">
            <span>あとで設定できる項目（任意）<span className="block text-[12px] font-normal text-ink-3">{isCoach ? '指導できる曜日・資格・招待コード' : 'チームの種類・運営団体名・活動場所'}</span></span>
            <ChevronDown size={18} className={cx('transition', more && 'rotate-180')} />
          </button>
          {more && (isCoach ? (
            <div className="animate-up">
              <Field label="指導できる曜日" hint="はじめは土日になっています"><div className="flex gap-1.5">{[1, 2, 3, 4, 5, 6, 0].map(d => <button key={d} onClick={() => setCoach({ ...coach, days: coach.days.includes(d) ? coach.days.filter(x => x !== d) : [...coach.days, d] })} className={cx('h-10 flex-1 rounded-xl border text-[14px] font-bold', coach.days.includes(d) ? 'border-brand bg-brand text-white' : 'border-line bg-white text-ink-2')}>{DOW[d]}</button>)}</div></Field>
              <Field label="資格・経歴"><input className={inputCls} value={coach.license} onChange={e => setCoach({ ...coach, license: e.target.value })} placeholder="例：JSPO公認コーチ1" /></Field>
              <Field label="招待コード（チームから届いている方のみ）"><input className={cx(inputCls, 'text-center text-[18px] font-black uppercase tracking-[.3em]')} maxLength={10} value={code} onChange={e => setCode(e.target.value.toUpperCase())} placeholder="なし" /></Field>
            </div>
          ) : (
            <div className="animate-up">
              <Field label="チームの種類"><select className={inputCls} value={club.kind} onChange={e => setClub({ ...club, kind: e.target.value as TeamKind })}>{TEAM_KINDS.map(k => <option key={k}>{k}</option>)}</select></Field>
              <Field label="運営団体名" hint="自治体・協議会などが運営している場合"><input className={inputCls} maxLength={60} value={club.orgName} onChange={e => setClub({ ...club, orgName: e.target.value })} placeholder="例：中野区地域クラブ運営協議会" /></Field>
              <Field label="主な活動場所"><input className={inputCls} value={club.venue} onChange={e => setClub({ ...club, venue: e.target.value })} placeholder="例：江原小学校 体育館" /></Field>
            </div>
          ))}
        </div>
        {err && <p className="mb-3 rounded-xl bg-red-50 px-3 py-2 text-[13px] text-red-600">{err}</p>}
        <p className="mb-3 text-center text-[12px] leading-relaxed text-ink-3"><a href="../legal.html#terms" target="_blank" rel="noopener" className="font-bold text-brand underline">利用規約</a>と<a href="../legal.html#privacy" target="_blank" rel="noopener" className="font-bold text-brand underline">プライバシーポリシー</a>をご確認のうえ、ボタンを押してください</p>
        <Button block size="lg" loading={busy} disabled={!ok} onClick={finish}>同意して登録する（無料）</Button>
        {!ok && <p className="mt-2 text-center text-[12px] text-ink-3">{!name.trim() ? 'お名前を入力してください' : isCoach ? '指導できる種目を1つ以上選んでください' : 'チーム名を入力してください'}</p>}
      </div>
    )
  }

  return (
    <div className="mx-auto min-h-[100dvh] max-w-md px-5 pb-16 pt-[calc(env(safe-area-inset-top)+28px)]">
      <div className="mb-6 flex gap-1.5">{[0, 1].map(i => <div key={i} className={cx('h-1.5 flex-1 rounded-full', i <= step ? 'bg-brand' : 'bg-slate-200')} />)}</div>
      {step === 0 ? (
        <div className="animate-up">
          <h1 className="text-[26px] font-black">ようこそ</h1>
          <p className="mt-1 text-ink-2">あなたの立場を選んでください。立場に合わせて、使う画面が変わります。</p>
          <div className="mt-6 space-y-3">
            {roles.map(x => (
              <button key={x.r} onClick={() => setRole(x.r)} className={cx('flex w-full items-center gap-4 rounded-xl2 border-2 bg-white p-4 text-left shadow-card transition active:scale-[.99]', role === x.r ? 'border-brand' : 'border-transparent')}>
                <div className={cx('grid h-12 w-12 place-items-center rounded-2xl', role === x.r ? 'bg-brand text-white' : 'bg-brand-50 text-brand')}>{x.icon}</div>
                <div className="flex-1"><div className="text-[16px] font-bold">{x.t}</div><div className="text-[13px] text-ink-2">{x.d}</div></div>
                <div className={cx('h-5 w-5 rounded-full border-2', role === x.r ? 'border-[6px] border-brand' : 'border-slate-300')} />
              </button>
            ))}
          </div>
          <p className="mt-4 rounded-2xl bg-brand-50 px-4 py-3 text-[13px] leading-relaxed text-ink-2 animate-fade" key={role}>
            <b className="text-ink">次にやること：</b>{{
              member: 'クラブから届いた招待コード（6〜8文字）と、お子さまの名前・学年を入力します。',
              coach: '指導できる種目・曜日・地域を入力します。招待コードがなくても登録でき、そのあと本人確認と安全研修に進みます。',
              admin: FEATURES.fees ? 'クラブ名・種目・活動場所・月会費を入力します。保護者・指導者・学校に送る招待コードが自動で発行されます。' : 'チーム名・種類・種目・活動場所を入力します。登録後すぐに、指導者を探したり募集を出したりできます。',
              school: 'クラブの運営から届いた「学校用」の招待コードを入力します。生徒の活動状況を閲覧できるようになります。',
            }[role]}
          </p>
          <div className="mt-6" /><Field label="お名前"><input className={inputCls} value={name} onChange={e => setName(e.target.value)} placeholder="例：加藤 由美" /></Field>
          <label className="mb-3 flex items-start gap-2 text-[13px] leading-relaxed text-ink-2"><input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-[#2563EB]" checked={agree} onChange={e => setAgree(e.target.checked)} /><span><a href="../legal.html#terms" target="_blank" rel="noopener" className="font-bold text-brand underline">利用規約</a>と<a href="../legal.html#privacy" target="_blank" rel="noopener" className="font-bold text-brand underline">プライバシーポリシー</a>に同意します</span></label>
          <Button block size="lg" onClick={() => setStep(1)} disabled={!name.trim() || !agree}>次へ <ChevronRight size={18} /></Button>
        </div>
      ) : (
        <div className="animate-up">
          {role === 'admin' ? (
            <>
              <h1 className="text-[24px] font-black">チームを登録</h1>
              <p className="mt-1 mb-6 text-ink-2">{FEATURES.members ? '登録後に表示される招待コードを、保護者や指導者に伝えてください。' : '指導者がチームを選ぶときに表示されます。複数のチームを運営している場合は、あとから追加できます。'}</p>
              <Field label="チーム名"><input className={inputCls} maxLength={60} value={club.name} onChange={e => setClub({ ...club, name: e.target.value })} placeholder="例：中野区 地域バスケットボールクラブ" /></Field>
              <Field label="チームの種類"><select className={inputCls} value={club.kind} onChange={e => setClub({ ...club, kind: e.target.value as TeamKind })}>{TEAM_KINDS.map(k => <option key={k}>{k}</option>)}</select></Field>
              <Field label="運営団体名（任意）" hint="自治体・協議会などが運営している場合に入力してください"><input className={inputCls} maxLength={60} value={club.orgName} onChange={e => setClub({ ...club, orgName: e.target.value })} placeholder="例：中野区地域クラブ運営協議会" /></Field>
              <Field label="種目"><select className={inputCls} value={club.sport} onChange={e => setClub({ ...club, sport: e.target.value })}>{SPORTS.map(s => <option key={s}>{s}</option>)}</select></Field>
              <Field label="活動地域" hint={FEATURES.heat ? '暑さ指数の計算と、指導者探しに使います' : '近くの指導者を探すのに使います'}><select className={inputCls} value={club.area} onChange={e => setClub({ ...club, area: e.target.value })}>{Object.keys(AREAS).map(a => <option key={a}>{a}</option>)}</select></Field>
              <Field label="主な活動場所"><input className={inputCls} value={club.venue} onChange={e => setClub({ ...club, venue: e.target.value })} placeholder="例：江原小学校 体育館" /></Field>
              {FEATURES.heat && <div className="mb-4 flex gap-2">{[true, false].map(v => <button key={String(v)} onClick={() => setClub({ ...club, indoor: v })} className={cx('h-10 flex-1 rounded-xl border text-[14px] font-bold', club.indoor === v ? 'border-brand bg-brand-50 text-brand' : 'border-line bg-white text-ink-2')}>{v ? '屋内' : '屋外'}</button>)}</div>}
              {FEATURES.fees && <Field label="月会費（円）"><input className={inputCls} type="number" inputMode="numeric" value={club.fee} onChange={e => setClub({ ...club, fee: Number(e.target.value) })} /></Field>}
            </>
          ) : (
            <>
              <h1 className="text-[24px] font-black">{role === 'coach' ? '指導者として登録' : 'クラブに参加'}</h1>
              <p className="mt-1 mb-6 text-ink-2">{role === 'coach' ? 'チームに所属していなくても登録できます。登録後、地域のチームの募集を探して応募できます。' : role === 'school' ? '学校・教育委員会の方は、クラブの運営から届いた「学校用」のコードを入力してください。' : '運営の方から届いた招待コード（6文字）を入力してください。'}</p>
              {role !== 'coach' && <>              <Field label="招待コード"><input className={cx(inputCls, 'text-center text-[22px] font-black uppercase tracking-[.3em]')} maxLength={10} value={code} onChange={e => setCode(e.target.value.toUpperCase())} placeholder="ABC123" /></Field>
              <p className="-mt-2 mb-4 text-[12px] text-ink-3">招待コードがわからない場合は、クラブの運営の方にご確認ください。</p>
</>}
              {role === 'school' && <Field label="学校名・所属"><input className={inputCls} value={org} onChange={e => setOrg(e.target.value)} placeholder="例：中野区立第五中学校／中野区教育委員会" /></Field>}
              {role === 'member' && (
                <div className="mb-4">
                  <span className="mb-1.5 block text-[13px] font-bold text-ink-2">お子さま（生徒ご本人の場合はご自身）</span>
                  {kids.map((k, i) => (
                    <div key={i} className="mb-2 flex gap-2">
                      <input className={cx(inputCls, 'flex-1')} value={k.name} onChange={e => setKids(kids.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} placeholder="氏名" />
                      <select className={cx(inputCls, 'w-32')} value={k.grade} onChange={e => setKids(kids.map((x, j) => j === i ? { ...x, grade: e.target.value } : x))}>{['小学5年', '小学6年', '中学1年', '中学2年', '中学3年', '高校1年', '高校2年', '高校3年'].map(g => <option key={g}>{g}</option>)}</select>
                      {kids.length > 1 && <button onClick={() => setKids(kids.filter((_, j) => j !== i))} className="px-2 text-ink-3" aria-label="削除"><Trash2 size={18} /></button>}
                    </div>
                  ))}
                  <button onClick={() => setKids([...kids, { name: '', grade: '中学1年' }])} className="mt-1 flex items-center gap-1 text-[14px] font-bold text-brand"><Plus size={16} />もう1人追加</button>
                </div>
              )}
              {role === 'coach' && (
                <>
                  <Field label="指導できる種目"><div className="flex flex-wrap gap-2">{SPORTS.map(s => <button key={s} onClick={() => setCoach({ ...coach, sports: coach.sports.includes(s) ? coach.sports.filter(x => x !== s) : [...coach.sports, s] })} className={cx('rounded-full border px-3 py-1.5 text-[13px] font-bold', coach.sports.includes(s) ? 'border-brand bg-brand text-white' : 'border-line bg-white text-ink-2')}>{s}</button>)}</div></Field>
                  <Field label="指導できる曜日"><div className="flex gap-1.5">{[1, 2, 3, 4, 5, 6, 0].map(d => <button key={d} onClick={() => setCoach({ ...coach, days: coach.days.includes(d) ? coach.days.filter(x => x !== d) : [...coach.days, d] })} className={cx('h-10 flex-1 rounded-xl border text-[14px] font-bold', coach.days.includes(d) ? 'border-brand bg-brand text-white' : 'border-line bg-white text-ink-2')}>{DOW[d]}</button>)}</div></Field>
                  <Field label="活動できる地域"><select className={inputCls} value={coach.area} onChange={e => setCoach({ ...coach, area: e.target.value })}>{Object.keys(AREAS).map(a => <option key={a}>{a}</option>)}</select></Field>
                  <Field label="資格・経歴（任意）"><input className={inputCls} value={coach.license} onChange={e => setCoach({ ...coach, license: e.target.value })} placeholder="例：JSPO公認コーチ1" /></Field>
                  <Field label="招待コード（チームから届いている方のみ）" hint="ほとんどの方は空欄のままで大丈夫です"><input className={cx(inputCls, 'text-center text-[18px] font-black uppercase tracking-[.3em]')} maxLength={10} value={code} onChange={e => setCode(e.target.value.toUpperCase())} placeholder="なし" /></Field>
                </>
              )}
            </>
          )}
          {err && <p className="mb-3 rounded-xl bg-red-50 px-3 py-2 text-[13px] text-red-600">{err}</p>}
          <div className="flex gap-2">
            <Button variant="ghost" size="lg" onClick={() => setStep(0)}><UserRound size={18} />戻る</Button>
            <Button size="lg" className="flex-1" loading={busy} onClick={finish}>{role === 'admin' ? 'チームを登録' : role === 'coach' && !code.trim() ? '登録する' : '参加する'}</Button>
          </div>
        </div>
      )}
    </div>
  )
}
