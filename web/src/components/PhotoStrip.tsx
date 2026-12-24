import { useRef, useState } from 'react'
import { ImagePlus, Trash2 } from 'lucide-react'
import { shrinkImage, safePhoto } from '../lib/image'

/** 載せられる枚数の上限。Firestore の1件あたりの容量に収めるため、ここを増やすときはルールも直すこと */
export const PHOTOS_MAX = 4

/**
 * 活動の様子など、複数の写真を添付する部品。
 * 縮小と位置情報の除去はアプリ内で行い、選んだその場で並びを確かめられるようにする。
 */
export function PhotoStrip({ value, onChange, label, hint }: {
  value: string[]
  onChange: (v: string[]) => void
  label: string
  hint: string
}) {
  const input = useRef<HTMLInputElement>(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const photos = value.filter(p => !!safePhoto(p))
  const room = PHOTOS_MAX - photos.length

  const add = async (files: FileList | null) => {
    if (!files?.length) return
    setErr(''); setBusy(true)
    const next = [...photos]
    try {
      for (const f of Array.from(files).slice(0, room)) {
        next.push(await shrinkImage(f, { max: 1000, maxLen: 150_000 }))
      }
      onChange(next)
      if (files.length > room) setErr(`写真は${PHOTOS_MAX}枚までです。はじめの${room}枚を追加しました`)
    } catch (e) { setErr((e as Error).message) }
    setBusy(false)
  }

  return (
    <div className="mb-4">
      <span className="mb-1.5 block text-[13px] font-bold text-ink-2">
        {label}<span className="ml-2 font-normal text-ink-3">{photos.length}／{PHOTOS_MAX}枚</span>
      </span>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {photos.map((p, i) => (
          <div key={i} className="group relative aspect-[4/3] overflow-hidden rounded-2xl border border-line bg-canvas">
            <img src={p} alt={`活動の写真 ${i + 1}`} className="h-full w-full object-cover" />
            <button
              type="button"
              aria-label={`${i + 1}枚目を削除`}
              onClick={() => onChange(photos.filter((_, j) => j !== i))}
              className="absolute right-2 top-2 grid h-9 w-9 place-items-center rounded-full bg-white/90 text-ink-2 shadow-card transition active:scale-95"
            >
              <Trash2 size={16} />
            </button>
          </div>
        ))}

        {room > 0 && (
          <button
            type="button"
            onClick={() => input.current?.click()}
            className="grid aspect-[4/3] place-items-center gap-1 rounded-2xl border-2 border-dashed border-line bg-canvas text-ink-3 transition active:scale-[.98]"
          >
            {busy ? <span className="text-[13px] font-bold">変換中…</span> : (
              <>
                <ImagePlus size={30} />
                <span className="text-[13px] font-bold">写真を追加</span>
              </>
            )}
          </button>
        )}
      </div>

      <p className="mt-2 text-[12px] leading-relaxed text-ink-3">{hint}</p>
      {err && <p className="mt-1 text-[12px] font-bold text-red-600">{err}</p>}

      <input
        ref={input}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,image/heic"
        className="hidden"
        onChange={e => { add(e.target.files); e.target.value = '' }}
      />
    </div>
  )
}
