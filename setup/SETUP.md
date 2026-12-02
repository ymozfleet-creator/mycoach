# MyCOACH 本番セットアップ手順

mycoach.html はそのまま開けばデモモードで動きます。

**STEP 1〜3（約30分）だけで、決済オンライン化を除く全機能が本番稼働します。**
マッチング・チャット・契約・支払い記録（手動）・レビュー・認証審査・通知・
管理画面まで、サーバー不要・Firebase無料枠の範囲で動作します。
STEP 4（Stripe決済）と STEP 5（メール通知）は任意の拡張で、後日で構いません。

本番モードのコードは、Firestore互換テストで全機能（登録／マッチ／チャット／
契約／通知／レビュー／認証審査／通報／退会）の動作検証済みです。

---

## STEP 1. Firebase プロジェクト（必須・無料枠でOK）

1. https://console.firebase.google.com で新規プロジェクト作成
2. **Authentication** → ログイン方法 →「メール / パスワード」を有効化
3. **Firestore Database** → データベース作成（ロケーション: asia-northeast1）
4. プロジェクト設定 → マイアプリ → Webアプリ追加 → 表示される `firebaseConfig` をコピー
5. `mycoach.html` をエディタで開き、冒頭の `FIREBASE_CONFIG = null;` を
   コピーした設定に書き換える：

```js
const FIREBASE_CONFIG = {
  apiKey: "...",
  authDomain: "...",
  projectId: "...",
  // 以下そのまま貼り付け
};
```

これだけで localStorage → Firebase Auth + Firestore に切り替わります。
コレクション（users / likes / matches / contracts / reports /
notifications / payments / reviews）は利用に応じて自動生成されます。

## STEP 2. セキュリティルール（必須）

Firestore → ルール タブに、同梱の **firestore.rules** の内容を貼り付けて公開。
（CLIなら `firebase deploy --only firestore:rules`）

- Stripe連携（STEP 4）まで完了したら、`payments` の `allow create` を
  `if false;` に変更するとより安全です（書き込みがWebhook＝Functions経由のみになるため）。
  手動記録（銀行振込など）を併用する場合は現状のままにしてください。

## STEP 3. 公開と管理者設定（必須）

1. `mycoach.html` を GitHub Pages / Firebase Hosting にドラッグ&ドロップで公開
2. 公開ページから管理者用アカウントを通常登録（受講者としてでOK）
3. Firestore → users → 該当ドキュメントに手動でフィールド追加：
   `isAdmin` : `true` （boolean）
4. 再ログインすると管理画面が表示されます

→ **ここまでで本番公開できます。** 決済は「支払いを記録する（銀行振込など）」の
手動記録モードで動作します。

## STEP 4. Stripe 決済（オンライン課金を有効化）

契約金額に連動したカード決済を有効にします。
お金の流れは「受講者 → Stripe → 運営（プラットフォーム）→（精算）→ コーチ」です。
手数料は両建てモデル：受講者はレッスン料+システム利用料10%を支払い、
コーチはレッスン料から事務手数料20%を控除した額を受け取ります
（例：レッスン料¥5,000 → 受講者支払 ¥5,500 / コーチ受取 ¥4,000 / 運営収益 ¥1,500）。
受講者の決済は自動記録され、コーチへの支払いは管理画面の「コーチ精算」で
未払い額を確認 → 銀行振込 → 精算済みボタン、で管理します。

### 4-1. デプロイ

```bash
npm i -g firebase-tools
firebase login
cd このセットアップフォルダ        # firebase.json がある場所
firebase use --add               # 対象のFirebaseプロジェクトを選択
cd functions && npm install && cd ..
firebase functions:secrets:set STRIPE_SECRET_KEY      # sk_test_... または sk_live_...
firebase deploy --only functions:createCheckoutSession
```

デプロイ完了時に表示される createCheckoutSession のURL
（https://asia-northeast1-～.cloudfunctions.net/createCheckoutSession）を
mycoach.html の `STRIPE_CHECKOUT_ENDPOINT` に貼って再アップロードします。

### 4-2. Webhook（決済完了の自動記録）

```bash
firebase deploy --only functions:stripeWebhook
```

Stripeダッシュボード → 開発者 → Webhook → エンドポイント追加：
- URL: stripeWebhook のURL
- イベント: `checkout.session.completed`

表示された署名シークレット（whsec_...）を登録して再デプロイ：

```bash
firebase functions:secrets:set STRIPE_WEBHOOK_SECRET
firebase deploy --only functions:stripeWebhook
```

※ Webhookは同一イベントの二重配信があっても二重記録されないよう
冪等化済みです（stripe_events コレクションで管理）。

### 4-3. テスト

Stripeのテストモード（sk_test）で、カード番号 4242 4242 4242 4242 /
任意の未来の有効期限 / 任意のCVC で一連の流れを確認できます：
受講者「Stripeで安全に支払う」→ 決済 → アプリに戻る →
契約カードに支払い記録 → コーチに通知 → 管理画面の決済管理・コーチ精算に反映。
問題なければ本番キー（sk_live）に差し替えて同じ手順を繰り返します。

### 4-4. 運用（コーチへの精算）

管理画面 → 決済管理 → コーチ精算 に、コーチ別の未払い受取額
（レッスン料から事務手数料20%を控除した額）が集計されます。
月末などに銀行振込を実施したら「精算済みにする」を押すと、
精算履歴に記録され、コーチへ自動通知されます。精算CSVも出力できます。

### 4-5. Stripe Connect（自動分配・任意）

振込作業を自動化したい場合は、Stripe Connect（Express）を有効化します。
コーチが自分でStripeの本人確認＋口座登録を行い、以後の決済は
「受講者 → Stripe →（受講者10%＋コーチ20%を運営へ / 残額をコーチへ）」と自動分配されます。
口座未設定のコーチは従来どおり事務局振込（コーチ精算）になる併用設計です。

1. Stripeダッシュボード → Connect → 有効化（Expressを選択。プラットフォーム
   情報の登録と審査があります。通常数日）
2. デプロイ：

```bash
firebase deploy --only functions:createConnectLink
```

3. 表示されたURLを mycoach.html の `STRIPE_CONNECT_ENDPOINT` に貼って再アップロード
4. Stripeダッシュボード → Webhook →「**Connectアプリケーションからのイベント**」で
   エンドポイントを追加（URLは stripeWebhook と同じ）
   - イベント: `account.updated`
   （コーチの口座審査が完了すると自動でアプリに反映され、コーチに通知されます）
5. コーチはマイページの「受取口座を設定する（Stripeへ移動）」から登録

自動分配された決済は、管理画面の決済一覧に「自動分配済」と表示され、
コーチ精算（手動振込）の対象から自動的に外れます。

**法務上の補足**：運営が資金を一旦預かって振り込む現行モデルは、規模や形態に
よっては資金移動業・収納代行の論点が生じ得ます。Connectでは資金の保持・分配を
Stripeが担うため、このリスクを大きく低減できます（最終的な整理は専門家への
確認を推奨します）。

## STEP 5. メール通知（推奨）

1. Firebaseコンソール → Extensions →「**Trigger Email from Firestore**」をインストール
   - ドキュメントコレクション: `mail`
   - SMTP接続情報: SendGrid / Gmail など任意のSMTP
2. `functions/index.js` 冒頭の `APP_URL` に公開URLを設定して再デプロイ：

```bash
firebase deploy --only functions:notifyMail
```

以降、アプリ内通知（いいね・マッチ・契約・支払い・レビュー・審査結果）が
自動でメールにも送信されます。

---

## 公開前チェックリスト

- [ ] FIREBASE_CONFIG を貼り付けた mycoach.html で新規登録→ログインできる
- [ ] firestore.rules を公開した（未公開だと誰でも読み書きできる状態になります）
- [ ] 管理者アカウントに isAdmin: true を設定し、管理画面に入れる
- [ ] コーチ登録→マイページから認証申請→管理画面で承認、の一連が通る
- [ ] 利用規約・プライバシーポリシー・特定商取引法に基づく表記を用意した

## コストの目安

読取コストを抑えるため、アプリ側で対策済みです（通知バッジのポーリングは
本番モードでは30秒間隔、ユーザー情報は30秒キャッシュ）。日常利用が
数百ユーザー規模までは Firestore 無料枠（読取5万/日）内に収まる想定です。

## 運用メモ

- **管理画面**: KPI / ユーザー停止・復帰 / コーチ審査（本人確認書類の閲覧・承認）/
  契約管理 / 決済管理（手数料収益集計・CSV）/ 通報対応
- **退会**: 論理削除（deleted フラグ）。Authアカウント自体の削除が必要な場合は
  Firebaseコンソールから手動削除してください
- **バックアップ**: Firestoreの定期エクスポート設定を推奨
- **特商法・利用規約**: 決済を伴うため、公開前に特定商取引法に基づく表記と
  利用規約・プライバシーポリシーのページをご用意ください


---

## STEP 7. メール通知を有効化する（Trigger Email拡張・推奨）

アプリ内通知（いいね・マッチ・メッセージ・契約・支払い）をメールでも届けます。
notifyMail関数はデプロイ済みのため、拡張の導入だけで動き始めます。

1. Firebaseコンソール → 構築 → Extensions →「Trigger Email from Firestore」をインストール
2. 設定値：Collection = `mail`／SMTP接続情報（例：Gmail のアプリパスワード、または SendGrid）
   - 差出人（FROM）：kanri@mycoach-myteam.com 推奨
3. インストール完了後、アプリで何か通知が発生すると `mail` コレクション経由でメールが送信されます
4. 確認：Firestore → mail に delivery.state = SUCCESS が付けば稼働

## STEP 8. Firebase Hostingへ移行する（独自オリジン・推奨）

github.io は他リポジトリとオリジンを共有するため、専用オリジンの Hosting への移行を推奨します。

1. Cloud Shell で: `cd ~/mycoach && git pull && firebase deploy --only hosting --project mycoach-c15ae`
2. 公開URL: https://mycoach-c15ae.web.app （authDomainのため認証はそのまま動作します）
3. 動作確認後、案内するURLをweb.app側へ切り替え。index.htmlの og:url も新URLへ更新
4. github.io側は当面残してOK（同じFirebaseに接続されるため、データは共通です）

## STEP 9. 写真をStorage保存に切り替える（任意）

1. Firebaseコンソール → 構築 → Storage →「始める」（本番モード）
2. ルールタブに リポジトリの storage.rules を貼り付け → 公開
3. index.html の `FIREBASE_STORAGE_ENABLED = false` を `true` に変更してコミット
4. 以後の写真アップロードはStorage保存（URL参照）になり、Firestoreの容量制限から解放されます

---

## STEP 10. 2026-11アップグレードの反映（予約カレンダー・リマインダー）

1. **新ルールの公開（必須）**：`setup/firestore.rules`（217行・`bookings` コレクション追加）の全文を
   Firebaseコンソール → Firestore → ルール に上書き → 公開。
   これを忘れると予約機能が全ユーザーで権限エラーになります。
2. **リマインダーFunctionのデプロイ（推奨）**：Cloud Shell で
   `cd ~/mycoach && git pull && firebase deploy --only functions:lessonReminder --project mycoach-c15ae`
   毎朝9時(JST)に、翌日のレッスン予約がある契約の両者へ通知します（Trigger Email導入済みならメールも送信）。
3. **本番サイトへの反映**：
   - GitHub Pages：コミットで自動反映
   - Firebase Hosting / 独自ドメイン（mycoach-myteam.com）：`firebase deploy --only hosting --project mycoach-c15ae`

## STEP 11. 自動公開の鍵の登録（2026-12 マッチング特化・必須）

main に push すると Firebase Hosting（https://mycoach-c15ae.web.app/、独自ドメインをつないだ後は https://mycoach-myteam.com/）へ自動で公開されます。そのための鍵がGitHubに未登録だったため、2026-11-15〜16の自動公開はすべて失敗していました。現在は、鍵が未登録なら公開をスキップする設定にしてあります。

1. Firebaseコンソール → プロジェクトの設定（歯車）→「サービスアカウント」→「新しい秘密鍵を生成」でJSONをダウンロード
   （または、パソコンで `firebase init hosting:github` を実行すると、鍵の作成と登録を自動で行えます）
2. GitHub のリポジトリ `ymozfleet-creator/mycoach` → Settings → Secrets and variables → Actions → New repository secret
3. Name に `FIREBASE_SERVICE_ACCOUNT_MYCOACH_C15AE`、Secret にJSONの中身をそのまま貼り付けて保存
4. ダウンロードしたJSONファイルはパソコンから削除する（鍵が漏れると本番を書き換えられるため）
5. Actions タブの「Deploy to Firebase Hosting」→ 最新の実行 → Re-run で公開されることを確認

### ルールの反映（今回 `kind`／`orgName` の検査を追加）
`firebase deploy --only firestore:rules` を実行する。反映前にエミュレーターで、許可していない種類（例：「プロ」）のチームが作れないことを確認する。

### GitHub Pages の停止（Firebase Hosting への一本化後）
Firebase Hosting で表示できることを確認したら、GitHub のリポジトリ → Settings → Pages → Source を「None」にして停止する。

### 機能スイッチ
予定・出欠・会費などの機能は `web/src/lib/features.ts` でオフにしています。`true` に戻して `cd web && npx vite build` すると、以前の画面に戻ります（データとルールは残してあります）。

## STEP 12. 独自ドメイン mycoach-myteam.com をつなぐ（2026-12）

コード側（紹介ページ・アプリの正式URL、通知メールのリンク、決済後の戻り先）は mycoach-myteam.com に切り替え済みです。決済の戻り先と、ブラウザからの呼び出しを許可するサイトにも、すでに mycoach-myteam.com と www.mycoach-myteam.com が入っています。

**現在 mycoach-myteam.com には、このリポジトリにない古い版（「部活動・スポーツチーム運営プラットフォーム」）が表示されています。** 次の手順で Firebase Hosting に向け直してください。

1. **ドメインの更新を確認する（最優先）**：ドメイン管理会社の画面で、mycoach-myteam.com の有効期限と自動更新の設定を確認する。2026年9月時点では「自動更新なし・2026/12/27 失効」の方針だったため、使い続けるなら失効前に更新する。失効するとサイトも kanri@mycoach-myteam.com 宛てのメールも止まる
2. Firebaseコンソール → Hosting →「カスタムドメインを追加」→ `mycoach-myteam.com` を入力
3. 表示された TXT レコード（所有確認）と A レコードを、ドメイン管理会社のDNS設定に登録する。今の向き先（古い版の配信元）のA／CNAMEレコードは削除する
4. 同じ画面で `www.mycoach-myteam.com` も追加し、「mycoach-myteam.com へリダイレクト」を選ぶ
5. 反映を待つ（数分〜最大24時間）。SSL証明書は Firebase が自動で発行する
6. Firebaseコンソール → Authentication → 設定 →「承認済みドメイン」に `mycoach-myteam.com` と `www.mycoach-myteam.com` を追加する（Googleログインに必要）
7. 通知メールのリンクを新ドメインにするため、Cloud Functions を再デプロイする：`firebase deploy --only functions`（手順3〜5で新ドメインが表示できるようになってから行う）
8. https://mycoach-myteam.com/ と https://mycoach-myteam.com/app/ を開いて、新しい紹介ページとアプリが出ることを確認する
