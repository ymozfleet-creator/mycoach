import { describe, expect, it } from 'vitest'
import { kindOf, TEAM_KINDS, cleanOrgName } from './teams'

describe('kindOf', () => {
  it('種類が無い既存チームは「その他」', () => expect(kindOf({})).toBe('その他'))
  it('許可した種類はそのまま', () => { for (const k of TEAM_KINDS) expect(kindOf({ kind: k })).toBe(k) })
  it('許可していない値は「その他」', () => expect(kindOf({ kind: 'プロ' as never })).toBe('その他'))
})

describe('cleanOrgName', () => {
  it('前後の空白を除き60文字までにする', () => {
    expect(cleanOrgName('  中野区地域クラブ運営協議会 ')).toBe('中野区地域クラブ運営協議会')
    expect(cleanOrgName('あ'.repeat(80))).toHaveLength(60)
  })
  it('空なら undefined', () => expect(cleanOrgName('   ')).toBeUndefined())
})
