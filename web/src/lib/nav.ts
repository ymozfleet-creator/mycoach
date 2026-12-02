import { FEATURES, opsMode, type Feature, type Features } from './features'

export type TabKey = 'home' | 'match' | 'posts' | 'news' | 'more' | 'schedule' | 'players' | 'fees' | 'safety'
export interface NavState { isAdmin: boolean; coachMode: boolean; isCoach: boolean; isSchool: boolean }

/** 立場ごとの下のタブ */
export function tabsFor(s: NavState, f: Features = FEATURES): TabKey[] {
  if (!opsMode(f)) {
    if (s.isAdmin) return ['home', 'match', 'posts', 'news', 'more']
    if (s.coachMode || s.isCoach) return ['home', 'match', 'news', 'more']
    return ['home', 'news', 'more']
  }
  // 以下は運営アプリ時代の構成（全機能オンのとき）
  if (s.coachMode && !s.isCoach && !s.isAdmin) return ['home', 'match', 'news', 'more']
  if (s.isAdmin) return ['home', 'schedule', 'players', 'fees', 'more']
  if (s.isCoach) return ['home', 'schedule', 'players', 'match', 'more']
  if (s.isSchool) return ['home', 'schedule', 'players', 'safety', 'more']
  return ['home', 'schedule', 'fees', 'news', 'more']
}

/** URLと、それが属する機能（null は常に有効） */
export const ROUTES: [string, Feature | null][] = [
  ['/', null],
  ['/schedule', 'schedule'],
  ['/event/:id', 'schedule'],
  ['/players', 'members'],
  ['/player/:id', 'members'],
  ['/fees', 'fees'],
  ['/fee-requests', 'fees'],
  ['/news', 'news'],
  ['/coaches', null],
  ['/requests', null],
  ['/requests/:id', null],
  ['/menu', 'conditions'],
  ['/report', 'safety'],
  ['/safety', 'safety'],
  ['/more', null],
  ['/jobs', null],
  ['/match', null],
  ['/posts', null],
  ['/coach-profile', null],
  ['/verify', null],
  ['/training', null], // 指導者の安全研修（マッチングの前提なので常に有効）
  ['/ops', null],
  ['/earnings', null],
  ['/facilities', 'facilities'],
  ['/safeguard', 'safeguard'],
  ['/consult', 'safeguard'],
]

export function enabledRoutes(f: Features = FEATURES): string[] {
  return ROUTES.filter(([, k]) => k === null || f[k]).map(([p]) => p)
}
