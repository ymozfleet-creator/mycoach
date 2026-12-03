# 利用者画面のシンプル化 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** チーム・指導者の画面を「さがす／やりとり／マイページ」の3タブに絞り、カードを主役にする。
**Architecture:** nav.ts のタブ定義を変え、Match.tsx から周辺要素を外し、やりとり一覧を /talk に独立させる。Home は matching モードでは /match へ移す。
**Tech Stack:** React 18 + TS + Vite + Tailwind、Vitest、playwright-core の通しテスト。
**Spec:** docs/superpowers/specs/2026-12-03-simple-user-screens-design.md

## Global Constraints
- 変えるのは opsMode() が false のチーム運営者・指導者だけ。全機能オンの構成は現行のまま（nav.test の「全機能オン」ケースは不変）。
- 「マッチングサービス」の文言は改行で分けない。「お見積もり」は使わない。

## Review Focus
- 旧URL `/match?tab=list` を開いた人（通知・ブックマーク）→ /talk に移る。
- `/` を開いたチーム・指導者 → /match に移る（戻るでアプリ外に出ない）。
- 未読のお知らせがあるとき → さがす画面のベルとマイページに件数が出る。
- 初回の使い方を閉じたあと → 再表示されない。
- 指導者が準備未完了 → マイページ先頭に準備カード、さがす画面に帯1本。

---

### Task 1: タブとURL
**Files:** Modify `web/src/lib/nav.ts`, `web/src/lib/nav.test.ts`, `web/src/App.tsx`, `web/src/screens/Home.tsx`
**Interfaces:** Produces `TabKey` に `'talk'`、ROUTES に `['/talk', null]`。
- [ ] nav.test：チーム運営・指導者とも `['match','talk','more']`、enabledRoutes に `/talk`。
- [ ] 失敗を確認 → nav.ts を直す → 合格を確認。
- [ ] App.tsx：talk タブ（やりとり・未返事数バッジ）、match タブのラベル「さがす」、more は常に「マイページ」。Home は matching モードのチーム・指導者で `<Navigate to="/match" replace />`。

### Task 2: やりとり画面（/talk）
**Files:** Create `web/src/screens/Talk.tsx`; Modify `Match.tsx`(ContractBoard から MatchSteps を外す), `Requests.tsx`, `News.tsx`, `Thread.tsx`(MatchSteps 行を外す)
- [ ] `/match?tab=list` と Requests のリダイレクト先、通知のリンク先を `/talk` に。

### Task 3: さがす画面とカード
**Files:** Modify `Match.tsx`, `SwipeDeck.tsx`
- [ ] 件数チップ・Segmented・FilterBar・HowItWorks を外し、ヘッダー右に（チーム）＋・絞り込み・ベル、（指導者）絞り込み・ベル。
- [ ] FirstTip をカード上の重ね表示に。カードを3要素＋紹介2行に。

### Task 4: マイページ
**Files:** Modify `More.tsx`, `Home.tsx`(TeamAlerts を export)
- [ ] 先頭に TeamAlerts（チーム）／CoachSetup compact（指導者）。重複する「マッチング」メニューを外す。

### Task 5: 検証
- [ ] `npm test`、build、通しテスト（flows を新画面に合わせて更新）、crawl、画面撮影で目視。commit・push。
