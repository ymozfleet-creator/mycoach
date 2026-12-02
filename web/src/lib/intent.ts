/**
 * 紹介ページで選んだ立場（チーム／指導者）を、登録が終わるまで覚えておく。
 * app/#/?role=team または ?role=coach で来たときに保存する（この端末のこのタブだけ）。
 */
export type IntentRole = 'admin' | 'coach'
const KEY = 'mcmt_intent_role'

/** URLの ?role= を読み取り、保存する。保存されている立場を返す */
export function readIntent(): IntentRole | null {
  try {
    const q = new URLSearchParams(location.hash.split('?')[1] || '')
    const r = q.get('role')
    if (r === 'team' || r === 'coach') sessionStorage.setItem(KEY, r === 'team' ? 'admin' : 'coach')
    const v = sessionStorage.getItem(KEY)
    return v === 'admin' || v === 'coach' ? v : null
  } catch { return null }
}

/** 登録が終わったら消す */
export function clearIntent() { try { sessionStorage.removeItem(KEY) } catch { /* noop */ } }
