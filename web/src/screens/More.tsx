import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Wallet, Bell, Building, Building2, FileText, HandCoins, LifeBuoy, ChevronRight, ClipboardList, CreditCard, GraduationCap, Handshake, IdCard, LogOut, Megaphone, Plus, Search, ShieldCheck, Smartphone, Sparkles, UserCheck, UserRound, Users } from 'lucide-react'
import { useApp } from '../lib/store'
import { Avatar, Badge, Button, Card, Field, inputCls, PageHeader, Section, Sheet, cx } from '../components/ui'
import { InviteCard } from './Players'
import { PhotoPicker } from '../components/PhotoPicker'
import { uid6 } from '../lib/util'
import { FEATURES, opsMode } from '../lib/features'
import { TeamAlerts } from './Home'
import { CoachSetup } from '../components/CoachSetup'
import { TEAM_KINDS, kindOf, cleanOrgName, type TeamKind } from '../lib/teams'
import { AREAS, SPORTS } from '../lib/places'
import type { Club } from '../lib/types'

function Item({ icon, label, onClick, badge }: { icon: React.ReactNode; label: string; onClick: () => void; badge?: React.ReactNode }) {
  return (
    <button onClick={onClick} className="flex w-full items-center gap-3 py-3.5 text-left active:opacity-60">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-50 text-brand">{icon}</span>
      <span className="flex-1 text-[15px] font-bold">{label}</span>
      {badge}
      <ChevronRight size={18} className="text-ink-3" />
    </button>
  )
}

export default function More() {
  const { be, profile, club, isAdmin, isCoach, isSchool, coachMode, isOps, notices, myPlayers, authUser, toast, switchMode, selectClub } = useApp()
  const nav = useNavigate()
  const [sheet, setSheet] = useState<'' | 'club' | 'coach' | 'kids' | 'name' | 'join' | 'invite' | 'addTeam'>('')
  const [code, setCode] = useState('')
  const [joinErr, setJoinErr] = useState('')
  const [clubForm, setClubForm] = useState({ name: club?.name || '', fee: club?.fee || 0, venue: '', indoor: true, photo: club?.photo || '', insName: club?.insurance?.name || 'スポーツ安全保険', insUntil: club?.insurance?.until || '', kind: club ? kindOf(club) : 'その他' as TeamKind, orgName: club?.orgName || '' })
  const [team, setTeam] = useState({ name: '', kind: '地域クラブ' as TeamKind, sport: club?.sport || 'バスケットボール', area: club?.areaLabel || '東京都中野区', orgName: club?.orgName || '' })
  const [teamErr, setTeamErr] = useState('')
  const [kid, setKid] = useState({ name: '', grade: '中学1年' })
  const [name, setName] = useState(profile?.name || '')
  if (!profile || !authUser || (!club && !coachMode)) return null
  const unread = notices.filter(n => !n.read).length
  const roleLabel = isAdmin ? 'チームの運営' : isCoach || coachMode ? '指導者' : isSchool ? `学校・教育委員会${profile.org ? `（${profile.org}）` : ''}` : '保護者・生徒'
  return (
    <>
      <PageHeader title={isAdmin && opsMode() ? 'その他' : 'マイページ'} />
      {isAdmin && !opsMode() && <TeamAlerts />}
      {coachMode && !opsMode() && <div className="mb-3"><CoachSetup compact /></div>}
      <Card className="flex items-center gap-4">
        <Avatar name={profile.name} size={56} photo={profile.photo} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[18px] font-black">{profile.name}</div>
          <div className="text-[13px] text-ink-2">{roleLabel}{club ? `・${club.name}` : '（チーム未所属）'}</div>
          {coachMode && <div className="mt-1"><Badge tone={profile.verified === 'approved' ? 'ok' : profile.verified === 'pending' ? 'warn' : 'none'}>{profile.verified === 'approved' ? '審査済み' : profile.verified === 'pending' ? '審査中' : '審査未申請'}</Badge></div>}
        </div>
        <button onClick={() => (coachMode ? nav('/coach-profile') : setSheet('name'))} className="text-[13px] font-bold text-brand">編集</button>
      </Card>

      {profile.clubIds.length > 1 && (
        <Section title="表示するチーム">
          <Card className="divide-y divide-line !py-0">
            {profile.clubIds.map(id => <button key={id} onClick={() => { selectClub(id); toast('チームを切り替えました') }} className={cx('flex w-full items-center justify-between py-3.5 text-left text-[15px] font-bold', id === club?.id && 'text-brand')}><ClubName id={id} current={id === club?.id ? club : null} />{id === club?.id && <Badge tone="info">表示中</Badge>}</button>)}
          </Card>
        </Section>
      )}

      <MenuGroup title="お知らせ">
          <Item icon={<Bell size={18} />} label="お知らせ・通知" onClick={() => nav('/news')} badge={unread ? <Badge tone="danger">{unread}</Badge> : undefined} />
      </MenuGroup>
      <MenuGroup title="毎日の運営">
          {isAdmin && <Item icon={<Users size={18} />} label={opsMode() ? '会員・指導者・学校を招待する' : '知り合いの指導者をチームに招待する'} onClick={() => setSheet('invite')} />}
          {isAdmin && FEATURES.fees && <Item icon={<HandCoins size={18} />} label="会費の減免の申請" onClick={() => nav('/fee-requests')} />}
          {(isAdmin || isSchool) && FEATURES.facilities && <Item icon={<Building size={18} />} label={isSchool ? '施設の利用申請の確認' : '施設（学校の体育館など）の利用申請'} onClick={() => nav('/facilities')} />}
          {(isAdmin || isCoach || isSchool) && FEATURES.safety && <Item icon={<ShieldCheck size={18} />} label="ケガ・ヒヤリハットの記録" onClick={() => nav('/safety')} />}
          {isCoach && FEATURES.conditions && <Item icon={<Sparkles size={18} />} label="練習メニューを作る" onClick={() => nav('/menu')} />}
      </MenuGroup>
      <MenuGroup title={coachMode ? 'マッチング' : '指導者の募集・謝金'}>
          {(isAdmin || coachMode) && opsMode() && <Item icon={<Handshake size={18} />} label={isAdmin ? '指導者を探す（スワイプ・やりとり）' : 'マッチング（募集を探す・やりとり）'} onClick={() => nav('/match')} />}
          {isAdmin && <Item icon={<Megaphone size={18} />} label="指導者の募集を出す・管理する" onClick={() => nav('/posts')} />}
          {isAdmin && <Item icon={<Wallet size={18} />} label="指導者への謝金の支払い記録" onClick={() => nav('/earnings')} />}
      </MenuGroup>
      <MenuGroup title="指導者として">
          {coachMode && <Item icon={<UserRound size={18} />} label="指導者プロフィール" onClick={() => nav('/coach-profile')} />}
          {coachMode && <Item icon={<IdCard size={18} />} label="本人確認" onClick={() => nav('/verify')} badge={<Badge tone={profile.verified === 'approved' ? 'ok' : profile.verified === 'pending' ? 'warn' : 'none'}>{profile.verified === 'approved' ? '完了' : profile.verified === 'pending' ? '確認中' : '未提出'}</Badge>} />}
          {coachMode && <Item icon={<GraduationCap size={18} />} label="安全研修" onClick={() => nav('/training')} badge={<Badge tone={profile.training ? 'ok' : 'none'}>{profile.training ? '修了' : '未受講'}</Badge>} />}
          {coachMode && <Item icon={<CreditCard size={18} />} label="謝金の受取口座" onClick={() => nav('/coach-profile#payout')} badge={<Badge tone={profile.stripeChargesEnabled ? 'ok' : 'none'}>{profile.stripeChargesEnabled ? '設定済み' : '未設定'}</Badge>} />}
          {coachMode && <Item icon={<Wallet size={18} />} label="謝金の記録（預かり中・送金済み）" onClick={() => nav('/earnings')} />}
      </MenuGroup>
      <MenuGroup title={coachMode || isAdmin ? '相談' : 'ご家庭・相談'}>
          {club && FEATURES.members && !isAdmin && !isCoach && !isSchool && !coachMode && <Item icon={<Users size={18} />} label={`お子さまの登録（${myPlayers.length}人）`} onClick={() => setSheet('kids')} />}
          {club && FEATURES.fees && !isAdmin && !isCoach && !isSchool && !coachMode && <Item icon={<HandCoins size={18} />} label="会費の減免を申請する" onClick={() => nav('/fee-requests')} />}
          {club && FEATURES.safeguard && !isAdmin && !isSchool && <Item icon={<LifeBuoy size={18} />} label="相談窓口（匿名でも相談できます）" onClick={() => nav('/consult')} />}
      </MenuGroup>
      <MenuGroup title="安全・報告">
          {isAdmin && FEATURES.safeguard && <Item icon={<ShieldCheck size={18} />} label="こどもを守る体制（日本版DBS・相談窓口）" onClick={() => nav('/safeguard')} />}
          {(isAdmin || isSchool) && FEATURES.safety && <Item icon={<ClipboardList size={18} />} label="実績報告（自治体・学校向け）" onClick={() => nav('/report')} />}
          {(isAdmin || isSchool) && FEATURES.safety && <Item icon={<ShieldCheck size={18} />} label="認定地域クラブの要件を確認する" onClick={() => nav('/report#cert')} />}
      </MenuGroup>
      <MenuGroup title="設定">
          {isAdmin && <Item icon={<Building2 size={18} />} label="チームの設定" onClick={() => setSheet('club')} />}
          {isAdmin && <Item icon={<Plus size={18} />} label="チームを追加する（複数チームの運営・運営団体向け）" onClick={() => { setTeamErr(''); setSheet('addTeam') }} />}
          {isOps && <Item icon={<UserCheck size={18} />} label="運営コンソール（事務局）" onClick={() => nav('/ops')} />}
      </MenuGroup>

      <Section title="アプリ">
        <Card className="divide-y divide-line !py-0">
          <Item icon={<Smartphone size={18} />} label="ホーム画面に追加する方法" onClick={() => toast('iPhone：共有ボタン→「ホーム画面に追加」／Android：メニュー→「アプリをインストール」')} />
          <Item icon={<FileText size={18} />} label="利用規約・プライバシー・特定商取引法" onClick={() => window.open('../legal.html', '_blank', 'noopener')} />
          <Item icon={<Plus size={18} />} label="招待コードでほかのチームに参加する" onClick={() => { setJoinErr(''); setSheet('join') }} />
        </Card>
      </Section>

      <div className="mt-6 space-y-2">
        {be.mode === 'demo' ? (
          <Button block variant="ghost" onClick={async () => { await be.signOut(); switchMode('firebase') }}><LogOut size={18} />デモを終了する</Button>
        ) : (
          <Button block variant="ghost" onClick={() => be.signOut()}><LogOut size={18} />ログアウト</Button>
        )}
      </div>

      <Sheet open={sheet === 'join'} onClose={() => setSheet('')} title="ほかのクラブに参加" footer={<Button block size="lg" disabled={code.length < 4} onClick={async () => {
        try { const id = await be.joinClub(code, authUser.uid); selectClub(id); setSheet(''); setCode(''); toast('参加しました') } catch (e) { setJoinErr((e as Error).message) }
      }}>参加する</Button>}>
        <Field label="招待コード"><input className={cx(inputCls, 'text-center text-[22px] font-black uppercase tracking-[.3em]')} maxLength={10} value={code} onChange={e => setCode(e.target.value.toUpperCase())} /></Field>
        {joinErr && <p className="rounded-xl bg-red-50 px-3 py-2 text-[13px] text-red-600">{joinErr}</p>}
      </Sheet>

      <Sheet open={sheet === 'name'} onClose={() => setSheet('')} title="お名前の変更" footer={<Button block size="lg" onClick={async () => { await be.saveProfile({ uid: authUser.uid, name: name.trim() }); setSheet(''); toast('変更しました') }} disabled={!name.trim()}>保存する</Button>}>
        <Field label="お名前"><input className={inputCls} value={name} onChange={e => setName(e.target.value)} /></Field>
      </Sheet>

      <Sheet open={sheet === 'kids'} onClose={() => setSheet('')} title="お子さまの登録" footer={<Button block size="lg" disabled={!kid.name.trim() || !club} onClick={async () => { if (!club) return; await be.savePlayer(club.id, { id: 'p' + uid6(), name: kid.name.trim(), grade: kid.grade, guardianUids: [authUser.uid], discount: 0 }); setKid({ name: '', grade: kid.grade }); toast('登録しました') }}>追加する</Button>}>
        {myPlayers.map(p => <div key={p.id} className="flex items-center gap-3 border-b border-line py-2.5"><Avatar name={p.name} size={34} /><div className="flex-1 font-bold">{p.name}</div><span className="text-[13px] text-ink-2">{p.grade}</span></div>)}
        <div className="mt-4 grid grid-cols-[1fr_8rem] gap-2">
          <input className={inputCls} placeholder="氏名" value={kid.name} onChange={e => setKid({ ...kid, name: e.target.value })} />
          <select className={inputCls} value={kid.grade} onChange={e => setKid({ ...kid, grade: e.target.value })}>{['小学5年', '小学6年', '中学1年', '中学2年', '中学3年', '高校1年', '高校2年', '高校3年'].map(g => <option key={g}>{g}</option>)}</select>
        </div>
      </Sheet>

      <Sheet open={sheet === 'addTeam'} onClose={() => setSheet('')} title="チームを追加" footer={<Button block size="lg" disabled={!team.name.trim()} onClick={async () => {
        setTeamErr('')
        try {
          const [lat, lon] = AREAS[team.area]
          const id = await be.createClub({ name: team.name.trim().slice(0, 60), sport: team.sport, areaLabel: team.area, lat, lon, venues: [], fee: 0, ownerUid: authUser.uid, kind: team.kind, ...(cleanOrgName(team.orgName) ? { orgName: cleanOrgName(team.orgName) } : {}) })
          selectClub(id); setSheet(''); setTeam({ ...team, name: '' }); toast('チームを追加しました')
        } catch (e) { setTeamErr((e as Error).message) }
      }}>追加する</Button>}>
        <p className="mb-4 text-[13px] leading-relaxed text-ink-2">自治体・運営団体の方は、運営するチームをここから追加できます。チームごとに募集を出し、指導者を探せます。</p>
        <Field label="チーム名"><input className={inputCls} maxLength={60} value={team.name} onChange={e => setTeam({ ...team, name: e.target.value })} placeholder="例：中野区 地域バスケットボールクラブ" /></Field>
        <Field label="チームの種類"><select className={inputCls} value={team.kind} onChange={e => setTeam({ ...team, kind: e.target.value as TeamKind })}>{TEAM_KINDS.map(k => <option key={k}>{k}</option>)}</select></Field>
        <Field label="種目"><select className={inputCls} value={team.sport} onChange={e => setTeam({ ...team, sport: e.target.value })}>{SPORTS.map(x => <option key={x}>{x}</option>)}</select></Field>
        <Field label="活動地域"><select className={inputCls} value={team.area} onChange={e => setTeam({ ...team, area: e.target.value })}>{Object.keys(AREAS).map(a => <option key={a}>{a}</option>)}</select></Field>
        <Field label="運営団体名（任意）"><input className={inputCls} maxLength={60} value={team.orgName} onChange={e => setTeam({ ...team, orgName: e.target.value })} placeholder="例：中野区地域クラブ運営協議会" /></Field>
        {teamErr && <p className="rounded-xl bg-red-50 px-3 py-2 text-[13px] text-red-600">{teamErr}</p>}
      </Sheet>

      <Sheet open={sheet === 'invite'} onClose={() => setSheet('')} title="チームに招待する"><InviteCard /></Sheet>
      {club && (
      <Sheet open={sheet === 'club'} onClose={() => setSheet('')} title="チームの設定" footer={<Button block size="lg" onClick={async () => {
        const venues = clubForm.venue.trim() ? [...club.venues, { name: clubForm.venue.trim(), indoor: clubForm.indoor }] : club.venues
        await be.updateClub(club.id, { name: (clubForm.name.trim() || club.name).slice(0, 60), fee: Number(clubForm.fee), venues, photo: clubForm.photo, kind: clubForm.kind, orgName: cleanOrgName(clubForm.orgName) || '', ...(clubForm.insUntil ? { insurance: { name: clubForm.insName.trim().slice(0, 40) || 'スポーツ保険', until: clubForm.insUntil } } : {}) })
        // 募集中の募集にもクラブの写真を反映する
        if (clubForm.photo !== (club.photo || '') || clubForm.kind !== kindOf(club) || clubForm.orgName.trim() !== (club.orgName || '')) { let done = false; const un = be.watchClubPosts(club.id, list => { if (done) return; done = true; list.filter(p => p.status === 'open').forEach(p => be.savePost({ ...p, photo: clubForm.photo, clubKind: clubForm.kind, orgName: cleanOrgName(clubForm.orgName) || '' }).catch(() => {})); setTimeout(() => un(), 0) }) }
        setSheet(''); toast('保存しました')
      }}>保存する</Button>}>
        <PhotoPicker label="チームの写真" value={clubForm.photo} onChange={v => setClubForm({ ...clubForm, photo: v })} hint="指導者がクラブを選ぶときに表示されます。ロゴ、活動場所、用具などの写真がおすすめです。子どもの顔が写った写真は使わないでください。" />
        <Field label="チーム名"><input className={inputCls} value={clubForm.name} onChange={e => setClubForm({ ...clubForm, name: e.target.value })} /></Field>
        <Field label="チームの種類"><select className={inputCls} value={clubForm.kind} onChange={e => setClubForm({ ...clubForm, kind: e.target.value as TeamKind })}>{TEAM_KINDS.map(k => <option key={k}>{k}</option>)}</select></Field>
        <Field label="運営団体名（任意）" hint="自治体・協議会などが運営している場合。募集に「運営：〇〇」と表示されます"><input className={inputCls} maxLength={60} value={clubForm.orgName} onChange={e => setClubForm({ ...clubForm, orgName: e.target.value })} placeholder="例：中野区地域クラブ運営協議会" /></Field>
        {FEATURES.fees && <Field label="月会費（円）" hint="変更は次の請求から反映されます"><input type="number" className={inputCls} value={clubForm.fee} onChange={e => setClubForm({ ...clubForm, fee: Number(e.target.value) })} /></Field>}
        <div className="grid grid-cols-[1fr_9rem] gap-2">
          <Field label="加入している保険"><input className={inputCls} maxLength={40} value={clubForm.insName} onChange={e => setClubForm({ ...clubForm, insName: e.target.value })} /></Field>
          <Field label="有効期限"><input type="date" className={inputCls} value={clubForm.insUntil} onChange={e => setClubForm({ ...clubForm, insUntil: e.target.value })} /></Field>
        </div>
        <Field label="活動場所">{club.venues.map(v => <div key={v.name} className="mb-1 text-[14px]">・{v.name}（{v.indoor ? '屋内' : '屋外'}）</div>)}</Field>
        <div className="grid grid-cols-[1fr_6rem] gap-2">
          <input className={inputCls} placeholder="場所を追加" value={clubForm.venue} onChange={e => setClubForm({ ...clubForm, venue: e.target.value })} />
          <select className={inputCls} value={clubForm.indoor ? '1' : '0'} onChange={e => setClubForm({ ...clubForm, indoor: e.target.value === '1' })}><option value="1">屋内</option><option value="0">屋外</option></select>
        </div>
      </Sheet>
      )}
    </>
  )
}

/** メニューのまとまり：中身が1つもない立場では表示しない */
function MenuGroup({ title, children }: { title: string; children: React.ReactNode }) {
  const kids = (Array.isArray(children) ? children : [children]).filter(Boolean)
  if (!kids.length) return null
  return (
    <Section title={title || 'メニュー'}>
      <Card className="divide-y divide-line !py-0">{kids}</Card>
    </Section>
  )
}

/** チームの切り替え：表示中以外のチームも名前で出す（読めない場合だけIDの先頭を出す） */
function ClubName({ id, current }: { id: string; current: Club | null }) {
  const { be } = useApp()
  const [c, setC] = useState<Club | null>(current)
  useEffect(() => { if (current) { setC(current); return } return be.watchClub(id, setC) }, [be, id, current])
  return <span className="min-w-0 flex-1 truncate">{c ? c.name : `チーム（${id.slice(0, 6)}）`}{c && <span className="ml-2 text-[12px] font-normal text-ink-3">{kindOf(c)}</span>}</span>
}
