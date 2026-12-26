import { describe, expect, it } from 'vitest'
import { demoData } from './demo'
import { formatCode, itemKey, latinDigits, shortName, timeAgo } from './format'
import { appealKey, appealSubjects, courseworkComplete, courseworkSummary, gradeTally, latestPublished, latestResult, openAppealFor, recordedText, parseLoginHash, resultMessage, unseenAnswers, verifyUrl } from './logic'
import type { Appeal, ResultSnapshot } from './types'

const result = (status: string, statusText = ''): ResultSnapshot => ({ v: 1, scope: 1, sections: [], overallLabel: null, units: 0, status, statusText, failedTitle: '', failed: [], round: 'الأول', rank: null })

describe('portal logic', () => {
  it('sums only the recorded coursework', () => {
    const s = courseworkSummary({ v: 1, subjects: [{ name: 'أ', units: 3, cw: 32, max: 40 }, { name: 'ب', units: 2, cw: 27, max: 30 }, { name: 'ج', units: 2, cw: null, max: 30 }] })
    expect(s).toEqual({ count: 3, recorded: 2, sum: 59, max: 70, ratio: 59 / 70 })
    expect(courseworkSummary({ v: 1, subjects: [] }).ratio).toBeNull()
  })

  it('السعي غير المكتمل يُذكر بعدد مواده لا بمجموع ولا نسبة', () => {
    const cw = (recorded: number, count: number) => courseworkSummary({ v: 1, subjects: Array.from({ length: count }, (_, i) => ({ name: `${i}`, units: 1, cw: i < recorded ? 38 : null, max: 40 })) })
    expect(recordedText(cw(1, 9))).toBe('رُصدت 1 من 9 مواد')
    expect(recordedText(cw(3, 12))).toBe('رُصدت 3 من 12 مادة')
    expect(recordedText(cw(1, 2))).toBe('رُصدت مادة واحدة من مادتين')
    expect(recordedText(cw(0, 9))).toBe('لم يُرصد سعي أي مادة بعد')
    expect([cw(8, 9), cw(0, 9), cw(0, 0)].map(courseworkComplete)).toEqual([false, false, false])
    expect(courseworkComplete(cw(9, 9))).toBe(true)
  })

  it('آخر نتيجة منشورة في أي عام: غير المفتوحة أولاً ثم العام الأحدث', () => {
    const none = new Set<string>()
    const keys = (d: ReturnType<typeof demoData>) => new Set(d.records.flatMap((r) => r.items.map((it) => itemKey(r, it))))
    // العام الحالي بلا نتيجة: نتيجة العام السابق، وهي جديدة حتى يفتحها، ثم تبقى معروضة
    const prev = demoData('5555555')
    expect(latestPublished(prev.records, none)).toMatchObject({ index: 1, fresh: true, item: { term: 0 } })
    expect(latestPublished(prev.records, keys(prev))).toMatchObject({ index: 1, fresh: false })
    // العام الحالي له نتيجة: لا يتغير ما كان يُعرض
    const both = demoData('1234567')
    expect(latestPublished(both.records, keys(both))).toMatchObject({ index: 0, item: { term: 1 } })
    // نُشرت نتيجة عام سابق بعد أن اطّلع الطالب على نتيجة العام الحالي: الجديدة تتقدم
    const seen = keys(both)
    seen.delete(itemKey(both.records[1], both.records[1].items[0]))
    expect(latestPublished(both.records, seen)).toMatchObject({ index: 1, fresh: true })
    // نُشرت كل السنوات السابقة دفعة واحدة: الأحدث عاماً أولاً
    expect(latestPublished(demoData('4444444').records.slice(1), none)?.rec.year).toBe('2025-2026')
    // لا نتيجة في أي عام
    expect(latestPublished(demoData('1112223').records, none)).toBeUndefined()
  })

  it('congratulates passers and encourages the rest', () => {
    expect(resultMessage(result('pass', 'ناجح'))).toMatchObject({ mood: 'celebrate', headline: 'ألف مبارك النجاح' })
    expect(resultMessage(result('pass', 'ناجح بقرار')).mood).toBe('pass')
    expect(resultMessage(result('pass_r2')).mood).toBe('celebrate')
    expect(resultMessage(result('pass_carry')).mood).toBe('pass')
    // المرحلة الرابعة: لا تحميل، والحالة بانتظار قرار اللجنة (ليست «غير مكتملة»)
    expect(resultMessage(result('undecided'))).toMatchObject({ mood: 'neutral', headline: 'بانتظار قرار اللجنة الامتحانية' })
    // الانتقال إلى المرحلة التالية في النتيجة السنوية فقط؛ نتيجة الفصل تذكر التحميل
    expect(resultMessage(result('pass_carry')).headline).toBe('ناجح بالتحميل')
    expect(resultMessage({ ...result('pass_carry'), scope: 0 }).headline).toBe('مبارك الانتقال إلى المرحلة التالية')
    expect(resultMessage(result('carry'))).toMatchObject({ mood: 'carry', headline: 'مكمل' })
    expect(resultMessage(result('fail')).mood).toBe('fail')
    expect(resultMessage(result('incomplete')).mood).toBe('neutral')
  })

  it('reads the direct sign-in link printed on the access card', () => {
    expect(parseLoginHash('#/login?u=1234567&c=11112222')).toEqual({ login: '1234567', code: '11112222' })
    expect(parseLoginHash('#/login?u=1234567')).toEqual({ login: '1234567', code: '' })
    expect(parseLoginHash('#/results')).toBeNull()
    expect(parseLoginHash('#/login?c=1')).toBeNull()
  })

  it('builds the public verification link', () => {
    expect(verifyUrl('https://x.github.io/Exam/', 'ABCD')).toBe('https://x.github.io/Exam/#/verify/ABCD')
    expect(verifyUrl('https://x.github.io/Exam/#/portal', 'ABCD')).toBe('https://x.github.io/Exam/#/verify/ABCD')
    expect(verifyUrl(null, 'ABCD')).toBeNull()
  })

  it('formats names, codes, digits and relative time', () => {
    expect(shortName('علي حسين كاظم الموسوي')).toBe('علي حسين')
    expect(formatCode('8843DAD56288CB68')).toBe('8843-DAD5-6288-CB68')
    expect(latinDigits('١٢٣۴۵')).toBe('12345')
    const now = Date.parse('2026-11-09T12:00:00Z')
    expect(timeAgo('2026-11-09T11:59:30Z', now)).toBe('قبل قليل')
    expect(timeAgo('2026-11-07T12:00:00Z', now)).toBe('منذ يومين')
    // العدد والمعدود: 5 دقائق، 15 دقيقة، 4 أيام، 12 يوماً
    expect(timeAgo('2026-11-09T11:55:00Z', now)).toBe('منذ 5 دقائق')
    expect(timeAgo('2026-11-09T11:45:00Z', now)).toBe('منذ 15 دقيقة')
    expect(timeAgo('2026-11-05T12:00:00Z', now)).toBe('منذ 4 أيام')
    expect(timeAgo('2026-10-28T12:00:00Z', now)).toBe('منذ 12 يوماً')
  })

  it('never carries exam marks in the demo payload (same contract as the database)', () => {
    const d = demoData('1234567')
    expect(JSON.stringify(d)).not.toMatch(/final_theory|cw_theory|"total"|"average"/)
    expect(latestResult(d.records[0])?.data.status).toBe('pass')
    expect(latestResult(d.records[1])?.term).toBe(0)
  })

  it('gradeTally يعدّ التقديرات من الأعلى إلى الأدنى ويتجاهل الفارغ', () => {
    const row = (label: string) => ({ name: label + Math.random(), units: 2, label, note: 'ناجح', tone: 'ok' as const })
    const r = {
      sections: [
        { term: 1, label: null, units: 6, rows: [row('جيد'), row('امتياز'), row('—')] },
        { term: 2, label: null, units: 6, rows: [row('جيد'), row('ضعيف'), row('')] },
      ],
    } as unknown as ResultSnapshot
    expect(gradeTally(r)).toEqual([
      { label: 'امتياز', count: 1 },
      { label: 'جيد', count: 2 },
      { label: 'ضعيف', count: 1 },
    ])
  })

  it('lists appealable subjects and blocks a second open appeal for the same subject', () => {
    const d = demoData('7654321')
    const rec = d.records[0]
    const res = rec.items.find((x) => x.kind === 'results')!
    const cw = rec.items.find((x) => x.kind === 'coursework')!
    expect(appealSubjects(res)).toContain('علم الأمراض')
    expect(appealSubjects(cw)).toHaveLength(7)
    const a: Appeal = { id: 'x', student_id: rec.student_id, term: 1, kind: 'results', subject_name: 'علم الأمراض', reason: 'سبب', status: 'pending', response: null, created_at: '', handled_at: null }
    const k = { student_id: rec.student_id, term: 1 as const, kind: 'results' as const }
    expect(openAppealFor([a], k, 'علم الأمراض')).toBe(a)
    expect(openAppealFor([a], { ...k, kind: 'coursework' }, 'علم الأمراض')).toBeUndefined()
    expect(openAppealFor([{ ...a, status: 'rejected' }], k, 'علم الأمراض')).toBeUndefined()
  })

  it('flags committee answers the student has not seen yet', () => {
    const answered = demoData('7654321').appeals!
    expect(unseenAnswers(answered, new Set())).toHaveLength(1)
    expect(unseenAnswers(answered, new Set(answered.map(appealKey)))).toHaveLength(0)
    // تغيّر الحالة بعد الاطلاع (قيد المراجعة ← مقبول) يُنبّه الطالب من جديد
    const reviewing = { ...answered[0], status: 'reviewing' as const }
    expect(unseenAnswers([answered[0]], new Set([appealKey(reviewing)]))).toHaveLength(1)
    expect(unseenAnswers([{ ...answered[0], status: 'pending' }], new Set())).toHaveLength(0)
  })
})
