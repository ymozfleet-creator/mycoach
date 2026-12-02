import { Check, Heart, MessageCircle, PartyPopper, X } from 'lucide-react'
import type { Contract } from '../lib/types'
import type { FitPart } from '../lib/util'
import { Avatar, Button, cx, stagger } from './ui'

/* ---------- 相性の内訳（棒グラフ） ---------- */
const tone = (r: number) => (r >= 0.75 ? 'bg-emerald-500' : r >= 0.4 ? 'bg-brand' : 'bg-amber-400')

/** カード用：5本の小さな棒（項目名つき） */
export function FitMini({ parts }: { parts: FitPart[] }) {
  return (
    <div className="grid grid-cols-5 gap-1.5" aria-label="相性の内訳">
      {parts.map(p => {
        const r = p.max ? p.got / p.max : 0
        return (
          <div key={p.label} className="min-w-0">
            <div className="h-1.5 overflow-hidden rounded-full bg-slate-200"><div className={cx('h-full rounded-full', tone(r))} style={{ width: `${Math.round(r * 100)}%` }} /></div>
            <div className="mt-1 truncate text-center text-[10px] font-bold text-ink-3">{p.label}</div>
          </div>
        )
      })}
    </div>
  )
}

/** 詳しく見る用：項目ごとの点数つきの棒グラフ */
export function FitBars({ parts, score }: { parts: FitPart[]; score: number }) {
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between"><span className="text-[14px] font-black">相性の内訳</span><span className="text-[13px] font-bold text-ink-2">合計 <b className="text-[18px] text-ink">{score}</b> / 100点</span></div>
      <div className="space-y-2.5">
        {parts.map((p, i) => {
          const r = p.max ? p.got / p.max : 0
          return (
            <div key={p.label} style={stagger(i)} className="animate-up">
              <div className="mb-1 flex justify-between text-[12px]"><span className="font-bold">{p.label}</span><span className="text-ink-2">{Math.round(p.got)} / {p.max}点</span></div>
              <div className="h-2.5 overflow-hidden rounded-full bg-slate-200"><div className={cx('h-full rounded-full transition-[width] duration-700', tone(r))} style={{ width: `${Math.round(r * 100)}%` }} /></div>
            </div>
          )
        })}
      </div>
      <p className="mt-2 text-[11px] text-ink-3">距離・活動日・得意分野・年代と指導方針・指導歴や本人確認・評価から計算しています。</p>
    </div>
  )
}

/* ---------- マッチングの進み具合（ステップ表示） ---------- */
export const STEPS = ['応募・依頼', 'マッチング成立', '指導中', '終了・評価'] as const

/** 今どこまで進んでいるか。done = 終わったステップ数、stopped = お断り・取り下げで止まった */
export function stepOf(k: Pick<Contract, 'status' | 'reviewed'>): { done: number; stopped?: string } {
  switch (k.status) {
    case 'proposed': return { done: 0 }
    case 'active': return { done: 2 }
    case 'completed': return { done: k.reviewed ? 4 : 3 }
    case 'declined': return { done: 0, stopped: 'お断り' }
    case 'withdrawn': return { done: 0, stopped: '取り下げ' }
    default: return { done: 0 }
  }
}

/** compact：やりとり一覧のカード用（ドットと線）。full：やりとり画面の上部用（項目名つき） */
export function MatchSteps({ k, compact }: { k: Pick<Contract, 'status' | 'reviewed'>; compact?: boolean }) {
  const { done, stopped } = stepOf(k)
  return (
    <div className={cx('flex items-start', compact ? 'gap-0' : 'gap-0')} aria-label={stopped ? `マッチング：${stopped}` : `マッチングの進み具合：${STEPS[Math.min(done, 3)]}`}>
      {STEPS.map((label, i) => {
        const isDone = i < done
        const now = !stopped && i === done
        const dot = compact ? 'h-4 w-4' : 'h-7 w-7'
        return (
          <div key={label} className="flex min-w-0 flex-1 flex-col items-center">
            <div className="flex w-full items-center">
              <div className={cx('h-[3px] flex-1', i === 0 ? 'bg-transparent' : isDone || now ? 'bg-brand' : 'bg-slate-200')} />
              <div className={cx('grid shrink-0 place-items-center rounded-full', dot,
                stopped && i === 0 ? 'bg-slate-400 text-white' : isDone ? 'bg-brand text-white' : now ? 'bg-white text-brand ring-[3px] ring-brand' : 'bg-slate-200 text-slate-400')}>
                {stopped && i === 0 ? <X size={compact ? 10 : 15} strokeWidth={3} /> : isDone ? (i === 1 ? <Heart size={compact ? 9 : 14} fill="currentColor" /> : <Check size={compact ? 10 : 15} strokeWidth={3} />) : !compact && <span className="text-[12px] font-black">{i + 1}</span>}
              </div>
              <div className={cx('h-[3px] flex-1', i === STEPS.length - 1 ? 'bg-transparent' : isDone && i + 1 <= done ? 'bg-brand' : 'bg-slate-200')} />
            </div>
            <div className={cx('mt-1 text-center leading-tight', compact ? 'text-[9px]' : 'text-[11px]', now ? 'font-black text-brand' : isDone ? 'font-bold text-ink-2' : 'text-ink-3')}>
              {stopped && i === 0 ? stopped : label}
            </div>
          </div>
        )
      })}
    </div>
  )
}

/* ---------- マッチング成立の演出 ---------- */
export function MatchModal({ a, b, aPhoto, bPhoto, sub, onChat, onClose }: { a: string; b: string; aPhoto?: string; bPhoto?: string; sub: string; onChat: () => void; onClose: () => void }) {
  return (
    <div role="dialog" aria-label="マッチング成立" className="fixed inset-0 z-[80] grid place-items-center bg-navy/90 p-6 backdrop-blur-sm animate-fade" onClick={onClose}>
      <div className="w-full max-w-sm text-center text-white" onClick={e => e.stopPropagation()}>
        <PartyPopper size={44} className="mx-auto text-lime animate-pop" />
        <div className="mt-3 text-[30px] font-black tracking-wide animate-up">マッチング成立！</div>
        <p className="mt-1 text-[14px] opacity-80 animate-up" style={stagger(1)}>{sub}</p>
        <div className="my-8 flex items-center justify-center">
          <div className="animate-[slideL_.5s_cubic-bezier(.2,.8,.2,1)_both] rounded-full ring-4 ring-white"><Avatar name={a} size={84} photo={aPhoto} /></div>
          <Heart size={34} className="z-10 -mx-3 fill-lime text-lime animate-pop" />
          <div className="animate-[slideR_.5s_cubic-bezier(.2,.8,.2,1)_both] rounded-full ring-4 ring-white"><Avatar name={b} size={84} photo={bPhoto} /></div>
        </div>
        <div className="mb-6 rounded-2xl bg-white/10 p-3 text-left text-[13px] leading-relaxed">
          <b className="text-lime">次にやること</b><br />メッセージで初回の日時と場所を決めましょう。謝金はやりとりの画面から支払えます。
        </div>
        <Button block size="lg" className="!bg-lime !text-navy" onClick={onChat}><MessageCircle size={18} />メッセージを送る</Button>
        <button onClick={onClose} className="mt-3 w-full py-2 text-[14px] font-bold opacity-80">閉じる</button>
      </div>
      <style>{`@keyframes slideL{from{transform:translateX(-90px);opacity:0}}@keyframes slideR{from{transform:translateX(90px);opacity:0}}`}</style>
    </div>
  )
}
