import { describe, expect, it } from 'vitest'
import { pushState, type PushEnv } from './push'

const env = (o: Partial<PushEnv> = {}): PushEnv => ({ key: 'K', supported: true, ios: false, standalone: false, permission: 'default', saved: false, ...o })
describe('pushState', () => {
  it('لا تُعرض قبل أن تفتحها اللجنة، ولا في متصفح لا يدعمها', () => {
    expect(pushState(env({ key: null, ios: true }))).toBe('none')
    expect(pushState(env({ key: undefined }))).toBe('none')
    expect(pushState(env({ supported: false }))).toBe('none')
  })
  it('آيفون يحتاج إلى إضافة التطبيق أولاً', () => {
    expect(pushState(env({ ios: true, supported: false }))).toBe('install')
    expect(pushState(env({ ios: true, standalone: true }))).toBe('off')
  })
  it('مفعّلة بموافقة الطالب والجهاز معاً', () => {
    expect(pushState(env({ permission: 'granted' }))).toBe('off')
    expect(pushState(env({ saved: true }))).toBe('off')
    expect(pushState(env({ permission: 'granted', saved: true }))).toBe('on')
    expect(pushState(env({ permission: 'denied', saved: true }))).toBe('blocked')
  })
})
