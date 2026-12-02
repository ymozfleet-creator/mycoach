/** 安全研修の確認テストの正解（デモでの採点用）。本番はサーバー（setup/functions/index.js の TRAINING_ANSWERS）で採点する。
 *  3か所（Training.tsx の QUIZ・この配列・サーバー）が一致していることを training.test.ts で確認している */
export const TRAINING_ANSWERS = [1, 0, 2, 1, 0, 1]
export const trainingPassed = (ans: number[]) => ans.length === TRAINING_ANSWERS.length && ans.every((n, i) => n === TRAINING_ANSWERS[i])
