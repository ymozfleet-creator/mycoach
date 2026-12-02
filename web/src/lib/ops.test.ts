import { describe, expect, it } from 'vitest'
import { opsSummary } from '../screens/Ops'
import type { OpsData } from './types'

const d = {
  users: [
    { uid: 'a', role: 'admin', isAdmin: true }, { uid: 'c1', role: 'coach', verified: 'approved', training: true },
    { uid: 'c2', role: 'coach', verified: 'pending' }, { uid: 'c3', role: 'coach', suspended: true }, { uid: 'x', role: 'coach', deleted: true, verified: 'pending' },
  ],
  clubs: [{ id: 't1' }, { id: 't2' }],
  posts: [{ status: 'open' }, { status: 'closed' }],
  contracts: [{ status: 'proposed' }, { status: 'active' }, { status: 'completed' }, { status: 'declined' }, { status: 'withdrawn' }],
  payments: [{ amount: 6600, net: 4800, released: true }, { amount: 5500, net: 4000 }],
  inquiries: [{ status: 'new' }, { status: 'done' }], audit: [], reports: [{ status: 'new' }, { status: 'done' }],
} as unknown as OpsData

describe('運営コンソールの集計', () => {
  const s = opsSummary(d)
  it('登録の数（退会者は数えない）', () => {
    expect([s.teams, s.teamAdmins, s.coaches, s.coachesReady, s.pendingVerify, s.suspended]).toEqual([2, 1, 3, 1, 1, 1])
  })
  it('マッチングの数', () => {
    expect([s.postsOpen, s.proposed, s.active, s.completed, s.stopped]).toEqual([1, 1, 1, 1, 2])
  })
  it('お金の合計（チームの支払い・指導者への支払い・送金待ち）', () => {
    expect([s.payCount, s.payTotal, s.netTotal, s.unreleased, s.unreleasedNet]).toEqual([2, 12100, 8800, 1, 4000])
  })
  it('未対応の数', () => { expect([s.reportsNew, s.inquiriesNew]).toEqual([1, 1]) })
})
