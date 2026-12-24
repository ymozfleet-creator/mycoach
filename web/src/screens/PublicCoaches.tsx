import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, BadgeCheck, MapPin, Search, Star } from 'lucide-react'
import { Avatar, Badge, Button, Card, Empty, Skeleton, cx, inputCls, stagger } from '../components/ui'
import { safePhoto } from '../lib/image'
import { SPORTS } from '../lib/places'
import type { PublicCoach } from '../lib/types'

const DAYS = ['日', '月', '火', '水', '木', '金', '土']

/** 謝金は「1回いくら」。0 は未設定なので出さない */
function feeLabel(c: PublicCoach) {
  return c.rate ? `1回 ¥${c.rate.toLocaleString('ja-JP')}` : '謝金は相談'
}

function CoachCard({ c, i, onPick }: { c: PublicCoach; i: number; onPick: () => void }) {
  const days = (c.days ?? []).map(d => DAYS[d]).filter(Boolean)
  return (
    <Card className="animate-up p-4" style={stagger(i)}>
      <div className="flex gap-3">
        <Avatar name={c.name} photo={c.photo} size={56} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="truncate text-[15px] font-bold text-ink">{c.name}</p>
            {!!c.ratingCount && (
              <span className="flex shrink-0 items-center gap-1 text-[13px] font-bold text-ink-2">
                <Star size={13} className="fill-lime-600 text-lime-600" />
                {c.ratingAvg?.toFixed(1)}
                <span className="font-normal text-ink-3">({c.ratingCount})</span>
              </span>
            )}
          </div>
          <p className="mt-0.5 truncate text-[13px] text-ink-2">
            {(c.sports ?? []).join('・') || '競技は相談'}
            {c.areaLabel && <span className="text-ink-3">・{c.areaLabel}</span>}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-ink-2">
            <span className="font-bold text-ink">{feeLabel(c)}</span>
            {!!days.length && <span>{days.join('・')}</span>}
            {!!c.years && <span>指導歴{c.years}年</span>}
          </div>
        </div>
      </div>

      {c.bio && <p className="mt-3 line-clamp-2 text-[13px] leading-relaxed text-ink-2">{c.bio}</p>}

      {/* 活動の様子。JPEG以外は safePhoto で弾く */}
      {(() => {
        const shots = (c.photos ?? []).filter(p => !!safePhoto(p)).slice(0, 4)
        if (!shots.length) return null
        return (
          <div className="-mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-1">
            {shots.map((p, k) => (
              <img
                key={k}
                src={p}
                alt={`${c.name}さんの活動の様子 ${k + 1}`}
                loading="lazy"
                className="h-24 w-32 shrink-0 rounded-xl border border-line object-cover"
              />
            ))}
          </div>
        )
      })()}

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <Badge tone="ok">
          <BadgeCheck size={12} className="mr-1 inline" />本人確認・研修ずみ
        </Badge>
        {c.licenseVerified && <Badge tone="none">資格を事務局が確認</Badge>}
      </div>

      <Button block className="mt-3" onClick={onPick}>この方にお願いする</Button>
    </Card>
  )
}

/**
 * 登録していない人が最初に見る画面。指導者の一覧だけを見せ、
 * 登録をお願いするのは「この方にお願いする」を押したときだけにする。
 */
export default function PublicCoaches({ onBack, onRequest }: { onBack: () => void; onRequest: () => void }) {
  const [all, setAll] = useState<PublicCoach[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [sport, setSport] = useState('')
  const [q, setQ] = useState('')

  useEffect(() => {
    let alive = true
    import('../lib/fireBackend')
      .then(m => m.fetchPublicCoaches())
      .then(v => { if (alive) setAll(v) })
      .catch(() => { if (alive) { setAll([]); setFailed(true) } })
    return () => { alive = false }
  }, [])

  // 競技で絞ったあと、名前・紹介文・地域・得意分野を言葉で探す
  const shown = useMemo(() => {
    const k = q.trim().toLowerCase()
    return (all ?? []).filter(c => {
      if (sport && !(c.sports ?? []).includes(sport)) return false
      if (!k) return true
      const hay = [c.name, c.bio, c.areaLabel, c.org, ...(c.skills ?? [])].join(' ').toLowerCase()
      return hay.includes(k)
    })
  }, [all, sport, q])

  // 登録済みの指導者がいる競技だけを選択肢に出す（空振りする絞り込みを見せない）
  const sports = useMemo(() => {
    const has = new Set((all ?? []).flatMap(c => c.sports ?? []))
    return SPORTS.filter(s => has.has(s))
  }, [all])

  return (
    <div className="min-h-dvh bg-canvas">
      <header className="sticky top-0 z-10 border-b border-line bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center gap-2 px-4 py-3">
          <button onClick={onBack} aria-label="戻る" className="rounded-full p-2 text-ink-2 transition hover:bg-canvas">
            <ArrowLeft size={20} />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="text-[17px] font-bold text-ink">指導者をさがす</h1>
            <p className="text-[12px] text-ink-3">登録しなくても見られます</p>
          </div>
        </div>

        <div className="mx-auto max-w-3xl px-4 pb-3">
          <div className="relative">
            <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-3" />
            <input
              className={cx(inputCls, 'pl-10')}
              placeholder="地域・競技・得意なことで探す"
              value={q}
              onChange={e => setQ(e.target.value)}
            />
          </div>
          {sports.length > 1 && (
            <div className="-mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-1">
              {['', ...sports].map(s => (
                <button
                  key={s || 'all'}
                  onClick={() => setSport(s)}
                  className={cx(
                    'shrink-0 rounded-full border px-3.5 py-1.5 text-[13px] font-bold transition',
                    sport === s ? 'border-navy bg-navy text-white' : 'border-line bg-white text-ink-2 hover:border-ink-3',
                  )}
                >
                  {s || 'すべて'}
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-3 p-4">
        {all === null ? (
          <>
            <Skeleton className="h-40 rounded-xl2" />
            <Skeleton className="h-40 rounded-xl2" />
          </>
        ) : shown.length ? (
          <>
            <p className="px-1 text-[13px] text-ink-3">{shown.length}人の指導者</p>
            {shown.map((c, i) => <CoachCard key={c.uid} c={c} i={i} onPick={onRequest} />)}
          </>
        ) : failed ? (
          <Empty
            icon={<Search size={22} />}
            title="一覧を読み込めませんでした"
            text="通信の状態を確かめて、画面を開き直してください"
          />
        ) : all.length ? (
          <Empty
            icon={<Search size={22} />}
            title="条件に合う指導者がいません"
            text="競技や言葉を変えて探してみてください"
            action={<Button variant="ghost" onClick={() => { setSport(''); setQ('') }}>条件を外す</Button>}
          />
        ) : (
          <Empty
            icon={<MapPin size={22} />}
            title="いま公開中の指導者がいません"
            text="チームとして登録しておくと、指導者が登録したときに募集が届きます"
            action={<Button onClick={onRequest}>チームとして登録する</Button>}
          />
        )}
      </main>

      <footer className="mx-auto max-w-3xl px-4 pb-10 pt-2">
        <p className="text-center text-[12px] leading-relaxed text-ink-3">
          掲載しているのは、本人確認と安全研修を終えた指導者だけです。<br />
          やりとりと謝礼の支払いは、登録後にこのサービス上で行います。
        </p>
      </footer>
    </div>
  )
}
