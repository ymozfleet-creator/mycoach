/** Cloud Functions のURL（東京リージョン）。未デプロイの関数は呼び出し時に失敗し、アプリ側の代替処理に切り替わる */
/** Firebase App Check（reCAPTCHA Enterprise）のサイトキー。設定すると、このアプリ以外からのデータベース・関数への不正アクセスを遮断できる */
export const APP_CHECK_SITE_KEY = ''

export const FUNCTIONS_BASE = 'https://asia-northeast1-mycoach-c15ae.cloudfunctions.net'

/** 画面確認用のプレビュー版（デモ専用）。`VITE_PREVIEW=1` でビルドしたときだけ true。本番のビルドには影響しない */
export const PREVIEW = import.meta.env.VITE_PREVIEW === '1'
