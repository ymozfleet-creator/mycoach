/**
 * 機能スイッチ（2026-12 マッチング特化）
 * false の機能は、タブ・URL・ホームのカード・メニューから外れ、データの読み込みもしない。
 * コード・データ・Firestoreのルールは残してあるので、true に戻せば以前の画面に戻る。
 */
export const FEATURES = {
  schedule: false,    // 予定・出欠（Schedule, EventDetail, EventEditor, BulkAttendance）
  members: false,     // 会員・選手（Players, PlayerDetail）
  fees: false,        // 会費・減免（Fees, FeeRequests）
  conditions: false,  // 体調・練習記録・AI練習メニュー（Menu）
  heat: false,        // 暑さ指数（天気の取得を含む）
  school: false,      // 学校・教育委員会の立場
  safety: false,      // ケガ・ヒヤリハット、実績報告（Safety, Report）
  facilities: false,  // 施設の利用申請（Facilities）
  news: true,         // お知らせ（マッチングの通知に使う）
  safeguard: true,    // 相談窓口・日本版DBS（指導者の安全確認に関わる）
} as const

export type Features = { readonly [K in keyof typeof FEATURES]: boolean }
export type Feature = keyof Features

/** 運営アプリ時代の機能（予定・会員）が使えるか。指導者が所属後に予定タブへ切り替わるかどうかの判定に使う */
export const opsMode = (f: Features = FEATURES) => f.schedule || f.members
