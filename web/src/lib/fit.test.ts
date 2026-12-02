import { describe, expect, it } from 'vitest'
import { matchFit } from './util'
import type { Profile } from './types'

const coach = { uid: 'c', name: 'テスト', role: 'coach', clubIds: [], sports: ['バスケットボール'], lat: 35.7, lon: 139.66, days: [6, 0], skills: ['基礎・ドリル'], ages: ['中学生'], levels: ['楽しく'], years: 8, verified: 'approved', training: true, licenseVerified: true, ratingAvg: 4.8, ratingCount: 20 } as unknown as Profile
const need = { lat: 35.7, lon: 139.66, days: [6], sport: 'バスケットボール', skills: ['基礎・ドリル'], ages: ['中学生'], level: '楽しく', fee: 6000 }

describe('相性の内訳（parts）', () => {
  it('5項目で、満点の合計は105（表示は100点で頭打ち）', () => {
    const r = matchFit(coach, need)
    expect(r.parts.map(p => p.label)).toEqual(['距離', '活動日', '得意分野', '年代・方針', '実績・信頼'])
    expect(r.parts.reduce((s, p) => s + p.max, 0)).toBe(105)
  })
  it('内訳の合計が点数と一致する（100点未満のとき）', () => {
    const far = { ...need, lat: 35.8, lon: 139.8, days: [6, 3] }
    const r = matchFit(coach, far)
    expect(r.score).toBeLessThan(100)
    expect(Math.abs(r.parts.reduce((s, p) => s + p.got, 0) - r.score)).toBeLessThanOrEqual(1)
  })
  it('各項目の点は 0〜満点 の範囲', () => {
    for (const r of [matchFit(coach, need), matchFit({ ...coach, sports: ['サッカー'] } as Profile, need)]) for (const p of r.parts) { expect(p.got).toBeGreaterThanOrEqual(0); expect(p.got).toBeLessThanOrEqual(p.max) }
  })
  it('種目が違うと内訳も同じ割合で下がる', () => {
    const a = matchFit(coach, need), b = matchFit({ ...coach, sports: ['サッカー'] } as Profile, need)
    expect(b.parts[0].got).toBeCloseTo(a.parts[0].got * 0.4, 0)
  })
})
