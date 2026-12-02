import { describe, expect, it } from 'vitest'
import { enabledRoutes, tabsFor } from './nav'
import { FEATURES } from './features'

const none = { isAdmin: false, coachMode: false, isCoach: false, isSchool: false }
const allOn = Object.fromEntries(Object.keys(FEATURES).map(k => [k, true])) as unknown as typeof FEATURES

describe('tabsFor（マッチング特化）', () => {
  it('チーム運営：ホーム／指導者を探す／募集／お知らせ／その他', () => {
    expect(tabsFor({ ...none, isAdmin: true })).toEqual(['home', 'match', 'posts', 'news', 'more'])
  })
  it('指導者はチームに所属していても指導者用のタブのまま', () => {
    expect(tabsFor({ ...none, coachMode: true, isCoach: true })).toEqual(['home', 'match', 'news', 'more'])
    expect(tabsFor({ ...none, coachMode: true })).toEqual(['home', 'match', 'news', 'more'])
  })
  it('保護者・学校のアカウントは空にならない（ホームとマイページ）', () => {
    expect(tabsFor(none)).toEqual(['home', 'news', 'more'])
    expect(tabsFor({ ...none, isSchool: true })).toEqual(['home', 'news', 'more'])
  })
  it('全機能オンなら現行と同じ', () => {
    expect(tabsFor({ ...none, isAdmin: true }, allOn)).toEqual(['home', 'schedule', 'players', 'fees', 'more'])
    expect(tabsFor({ ...none, coachMode: true, isCoach: true }, allOn)).toEqual(['home', 'schedule', 'players', 'match', 'more'])
    expect(tabsFor({ ...none, coachMode: true }, allOn)).toEqual(['home', 'match', 'news', 'more'])
    expect(tabsFor({ ...none, isSchool: true }, allOn)).toEqual(['home', 'schedule', 'players', 'safety', 'more'])
    expect(tabsFor(none, allOn)).toEqual(['home', 'schedule', 'fees', 'news', 'more'])
  })
})

describe('enabledRoutes', () => {
  it('外した機能のURLは登録しない', () => {
    const r = enabledRoutes()
    for (const p of ['/fees', '/schedule', '/event/:id', '/players', '/player/:id', '/safety', '/report', '/facilities', '/menu', '/fee-requests']) expect(r).not.toContain(p)
  })
  it('マッチングに必要なURLは残す', () => {
    const r = enabledRoutes()
    for (const p of ['/', '/match', '/posts', '/requests', '/requests/:id', '/coaches', '/jobs', '/ops', '/verify', '/training', '/coach-profile', '/earnings', '/safeguard', '/consult', '/news', '/more']) expect(r).toContain(p)
  })
  it('全機能オンならすべて登録する', () => {
    expect(enabledRoutes(allOn)).toContain('/fees')
    expect(enabledRoutes(allOn)).toContain('/menu')
  })
})
