import type { Club } from './types'

/** チームの種類（Firestoreのルールでも同じ値だけを許可している） */
export const TEAM_KINDS = ['地域クラブ', '少年団', 'クラブチーム', '社会人チーム', '部活動', 'その他'] as const
export type TeamKind = (typeof TEAM_KINDS)[number]

/** 種類が無い・不正な値のチームは「その他」として扱う */
export const kindOf = (c: Pick<Club, 'kind'>): TeamKind => (TEAM_KINDS as readonly string[]).includes(c.kind || '') ? (c.kind as TeamKind) : 'その他'

/** 運営団体名：前後の空白を除いて60文字まで。空なら未設定 */
export const cleanOrgName = (s: string): string | undefined => {
  const t = s.trim().slice(0, 60)
  return t || undefined
}
