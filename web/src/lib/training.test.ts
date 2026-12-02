import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { TRAINING_ANSWERS, trainingPassed } from './trainingKey'

const root = path.resolve(__dirname, '../../..')
describe('安全研修の正解が3か所で一致している', () => {
  it('画面（Training.tsx）と一致', () => {
    const src = fs.readFileSync(path.join(root, 'web/src/screens/Training.tsx'), 'utf8')
    expect([...src.matchAll(/ok: (\d)/g)].map(m => +m[1])).toEqual(TRAINING_ANSWERS)
  })
  it('サーバー（completeTraining）と一致', () => {
    const src = fs.readFileSync(path.join(root, 'setup/functions/index.js'), 'utf8')
    const m = src.match(/const TRAINING_ANSWERS = \[([\d,\s]+)\]/)
    expect(m && m[1].split(',').map(x => +x.trim())).toEqual(TRAINING_ANSWERS)
  })
  it('採点：全問正解だけ合格', () => {
    expect(trainingPassed(TRAINING_ANSWERS)).toBe(true)
    expect(trainingPassed(TRAINING_ANSWERS.map((n, i) => (i === 0 ? n + 1 : n)))).toBe(false)
    expect(trainingPassed(TRAINING_ANSWERS.slice(1))).toBe(false)
  })
})
