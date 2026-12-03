import { Heart } from 'lucide-react'

/** 最初の画面用：チームの募集カードと指導者のカードが出会い「マッチング成立」する場面（紹介ページと同じ絵） */
export function MatchScene() {
  const sparks: [number, number][] = [[-62, -34], [62, -40], [-50, 38], [54, 34], [0, -64]]
  return (
    <div role="img" aria-label="チームの募集カードと指導者のカードが出会い、相性87でマッチングが成立するイメージ" className="relative mx-auto mt-5 h-[240px] max-w-[440px]">
      <style>{`@keyframes msL{from{transform:translateX(-70px) rotate(-16deg);opacity:0}}@keyframes msR{from{transform:translateX(70px) rotate(16deg);opacity:0}}@keyframes msPop{from{transform:scale(0);opacity:0}}@keyframes msUp{from{transform:translateY(8px);opacity:0}}@keyframes msSpark{0%{opacity:1;transform:translate(-50%,-50%)}100%{opacity:0;transform:translate(calc(-50% + var(--x)),calc(-50% + var(--y)))}}@media (prefers-reduced-motion:reduce){.ms-a{animation:none!important}.ms-s{display:none}}`}</style>
      {/* チームの募集 */}
      <div className="ms-a absolute left-[1%] top-3 w-[47%] -rotate-[7deg] overflow-hidden rounded-2xl bg-white text-ink shadow-[0_24px_48px_rgba(0,0,0,.4)]" style={{ animation: 'msL .8s cubic-bezier(.2,.9,.25,1.15) both' }}>
        <div className="relative flex h-[72px] items-end bg-gradient-to-br from-blue-700 to-navy p-2.5">
          <svg viewBox="0 0 64 64" className="absolute right-2.5 top-2.5 h-10 w-10" aria-hidden="true"><circle cx="32" cy="32" r="28" fill="#F07A2A" /><path d="M4 32h56M32 4v56M12 12q14 20 0 40M52 12q-14 20 0 40" stroke="#7A3A10" strokeWidth="3" fill="none" /></svg>
          <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-black text-white">指導者を募集中</span>
        </div>
        <div className="p-2.5">
          <div className="text-[10px] font-black text-brand">チーム</div>
          <div className="text-[13px] font-black leading-snug">土曜午前の練習を担当できる方</div>
          <div className="mt-1.5 flex flex-wrap gap-1 text-[10px] font-bold"><span className="rounded-md bg-slate-100 px-1.5 py-0.5">土 9:00〜</span><span className="rounded-md bg-slate-100 px-1.5 py-0.5">1回 ¥6,000</span></div>
        </div>
      </div>
      {/* 指導者 */}
      <div className="ms-a absolute right-[1%] top-3 w-[47%] rotate-[7deg] overflow-hidden rounded-2xl bg-white text-ink shadow-[0_24px_48px_rgba(0,0,0,.4)]" style={{ animation: 'msR .8s cubic-bezier(.2,.9,.25,1.15) .12s both' }}>
        <div className="grid h-[72px] place-items-center bg-gradient-to-br from-green-600 to-navy">
          <div className="h-[54px] w-[54px] overflow-hidden rounded-full border-[3px] border-white">
            <svg viewBox="0 0 120 120" aria-hidden="true"><rect width="120" height="120" fill="#DBEAFE" /><path d="M18 120c4-24 20-34 42-34s38 10 42 34z" fill="#2563EB" /><rect x="52" y="70" width="16" height="18" rx="6" fill="#F2C9A5" /><circle cx="60" cy="54" r="22" fill="#F2C9A5" /><path d="M37 52c0-16 10-26 23-26s23 10 23 26c-6-8-14-12-23-12s-17 4-23 12z" fill="#2B2B2B" /><circle cx="52" cy="56" r="2.4" fill="#2b2b2b" /><circle cx="68" cy="56" r="2.4" fill="#2b2b2b" /><path d="M53 65q7 5 14 0" stroke="#b55" strokeWidth="2.4" fill="none" strokeLinecap="round" /></svg>
          </div>
        </div>
        <div className="p-2.5">
          <div className="text-[10px] font-black text-emerald-600">指導者</div>
          <div className="text-[13px] font-black leading-snug">指導歴8年・基礎と守備が得意</div>
          <div className="mt-1.5 flex flex-wrap gap-1 text-[10px] font-bold"><span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-emerald-700">本人確認済み</span></div>
        </div>
      </div>
      {sparks.map(([x, y], i) => <span key={i} className="ms-a ms-s absolute left-1/2 top-[132px] h-2 w-2 rounded-full bg-lime opacity-0" style={{ ['--x' as string]: `${x}px`, ['--y' as string]: `${y}px`, animation: 'msSpark .9s ease-out .85s both' }} />)}
      {/* 成立 */}
      <div className="absolute left-1/2 top-[78px] z-10 grid -translate-x-1/2 justify-items-center gap-1.5">
        <div className="ms-a whitespace-nowrap rounded-full bg-white px-3 py-1 text-[13px] font-black text-navy shadow-[0_10px_24px_rgba(0,0,0,.3)]" style={{ animation: 'msUp .5s ease 1.15s both' }}>マッチング成立！</div>
        <div className="ms-a grid h-[58px] w-[58px] place-items-center rounded-full bg-lime text-navy shadow-[0_0_0_7px_rgba(183,240,60,.2),0_14px_30px_rgba(0,0,0,.35)]" style={{ animation: 'msPop .6s cubic-bezier(.2,1.6,.4,1) .75s both' }}><Heart size={26} fill="currentColor" /></div>
        <div className="ms-a flex items-center gap-1.5 rounded-xl border border-white/20 bg-navy/90 py-1 pl-1 pr-2.5 text-[11px] font-bold text-white" style={{ animation: 'msUp .5s ease 1.4s both' }}>
          <span className="grid h-7 w-7 place-items-center rounded-full" style={{ background: 'conic-gradient(#B7F03C 0 87%, rgba(255,255,255,.15) 0)' }}><span className="grid h-[22px] w-[22px] place-items-center rounded-full bg-navy text-[11px]">87</span></span>相性
        </div>
      </div>
      <p className="absolute inset-x-0 bottom-0 text-center text-[10px] text-white/50">画面はイメージです（架空のデータ）</p>
    </div>
  )
}
