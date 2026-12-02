# MyCOACH マッチング特化 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 現行アプリを「コーチとチームのマッチング」に特化させ、外す機能は機能スイッチで残す。

**Architecture:** `web/src/lib/features.ts` の `FEATURES` と、純粋関数 `tabsFor()` / `enabledRoutes()`（`web/src/lib/nav.ts`）で、ナビゲーション・ルート・ホーム・メニュー・データ購読を一括で切り替える。チームに `kind`／`orgName` を追加し、運営者が複数チームを作成・切り替えできるようにする。紹介ページは全面的に書き直す。

**Tech Stack:** React 18 + TypeScript + Vite + Tailwind、Firebase（Auth/Firestore/Functions）、Stripe、テストは Vitest（新規導入）。

**Spec:** `docs/superpowers/specs/2026-12-02-matching-focus-design.md`

## Global Constraints

- 文言に「お見積もり」を使わない
- 料金：クラブ側システム利用料10%、指導者側事務手数料20%（変更しない）
- Firestoreのルールは `kind`／`orgName` の検査追加のみ。既存の権限は弱めない
- 支払い済みの記録はWebhookからのみ作成（変更しない）
- 外した機能のコード・データは削除しない
- `setup/firestore.rules` と ルート直下 `firestore.rules` は同じ内容を保つ

## Review Focus

- 機能オフの画面URL（例 `#/fees`）を直接開く → ホームが表示される（Task 1 のテスト `enabledRoutes`）
- 既存の `member` / `school` アカウントでログイン → 案内画面が出て、空のタブにならない（Task 2）
- 指導者がチームに所属済みでも、予定・選手タブに切り替わらず指導者用タブのまま（Task 1 のテスト `tabsFor`）
- `kind` が無い既存チーム → 「その他」として表示され、落ちない（Task 3 のテスト `kindOf`）
- 複数チームの運営者がチームを切り替え → 名前で表示され、ID断片にならない（Task 3）

---

### Task 1: 機能スイッチとナビゲーション

**Files:**
- Create: `web/src/lib/features.ts`、`web/src/lib/nav.ts`、`web/src/lib/nav.test.ts`
- Modify: `web/package.json`（`vitest` 追加、`"test": "vitest run"`）、`web/src/App.tsx`、`web/src/lib/store.tsx`

**Interfaces:**
- Produces: `FEATURES`（設計書 §6.1 のキーと値）、`type Feature = keyof typeof FEATURES`
- Produces: `tabsFor(s: { isAdmin: boolean; coachMode: boolean; isCoach: boolean; isSchool: boolean }, f?: typeof FEATURES): TabKey[]`（`TabKey = 'home'|'match'|'posts'|'news'|'more'|'schedule'|'players'|'fees'|'safety'`）
- Produces: `enabledRoutes(f?: typeof FEATURES): string[]`（ルートのパス一覧）

- [ ] Step 1: テスト `nav.test.ts`
  - `tabsFor({isAdmin:true,...false})` → `['home','match','posts','news','more']`
  - `tabsFor({coachMode:true,isCoach:true,...})` → `['home','match','news','more']`
  - 全機能オンの `FEATURES` を渡した admin → `['home','schedule','players','fees','more']`（現行どおり）
  - `enabledRoutes()` に `/fees` `/schedule` `/players` `/safety` `/report` `/facilities` `/menu` `/training` `/fee-requests` を含まず、`/match` `/posts` `/requests` `/coaches` `/ops` `/verify` `/safeguard` `/consult` `/news` を含む
- [ ] Step 2: `npm test` で失敗を確認
- [ ] Step 3: 実装。`App.tsx` の `Tabs` と `Routes` を `tabsFor`／`enabledRoutes` から組み立てる。`store.tsx` は `FEATURES` がオフの購読（events・players・conditions・incidents・fees・weather）を開始しない
- [ ] Step 4: `npm test`、`npx tsc --noEmit` 成功
- [ ] Step 5: Commit

### Task 2: ホーム・登録・メニュー

**Files:** Modify `web/src/screens/Home.tsx`、`Onboarding.tsx`、`More.tsx`

**Interfaces:** Consumes `FEATURES`。

- [ ] Step 1: `Home`：`schedule` オフなら、指導者は所属の有無にかかわらず `CoachHub`、運営は新しい `TeamHome`（返事待ち・応募数・出している募集・「指導者を探す」「募集を出す」・チームのプロフィール充足）、`member`/`school` は `MatchingOnlyNotice`
- [ ] Step 2: `Onboarding`：立場は `school`・`members` オフ時「チームの運営」「指導者」の2つのみ。チーム作成に「チームの種類」（必須）と「運営団体名」（任意・60文字）を追加。会費・屋内外の入力は `fees`・`heat` オフ時に隠す。早期 return の後にある `useState` を前に移す（フック順序の不具合修正）
- [ ] Step 3: `More`：オフの機能へのリンクを `FEATURES` で隠す。「チームを追加」を追加
- [ ] Step 4: `npx tsc --noEmit`、`npx vite build` 成功。デモで運営・指導者を一巡
- [ ] Step 5: Commit

### Task 3: チームの種類・運営団体・切り替え

**Files:** Modify `web/src/lib/types.ts`、`web/src/lib/teams.ts`（新規）、`web/src/lib/teams.test.ts`（新規）、`More.tsx`、`Match.tsx`／`Jobs.tsx`（募集表示）、`setup/firestore.rules`、`firestore.rules`

**Interfaces:**
- Produces: `TEAM_KINDS = ['地域クラブ','少年団','クラブチーム','社会人チーム','部活動','その他'] as const`、`type TeamKind`、`kindOf(c: Pick<Club,'kind'>): TeamKind`
- `Club` に `kind?: TeamKind; orgName?: string`、`Post` に `clubKind?: TeamKind; orgName?: string`

- [ ] Step 1: テスト：`kindOf({})` → `'その他'`、`kindOf({kind:'少年団'})` → `'少年団'`、不正値 → `'その他'`
- [ ] Step 2: 実装。募集カードに種類と「運営：{orgName}」を表示。チーム切り替えは各チーム名を `be.watchClub` で取得して表示
- [ ] Step 3: ルール：clubs の create/update で `kind` は `TEAM_KINDS` のいずれか（無い場合は可）、`orgName` は文字列60文字以内
- [ ] Step 4: `npm test`、`tsc`、`vite build` 成功
- [ ] Step 5: Commit

### Task 4: 紹介ページ・公開の仕組み

**Files:** Modify `index.html`、`.github/workflows/firebase-hosting.yml`（実ファイル名に合わせる）、`setup/SETUP.md`、`README.md`

- [ ] Step 1: `index.html` を設計書 §6.5 の構成で書き直す（現行の配色・書体を引き継ぐ）
- [ ] Step 2: ワークフローに「鍵が未登録ならスキップ」の条件を追加
- [ ] Step 3: `SETUP.md` に鍵の登録手順と GitHub Pages 停止手順を追記。README の機能表を更新
- [ ] Step 4: `npx vite build` で `app/` を更新
- [ ] Step 5: Commit
