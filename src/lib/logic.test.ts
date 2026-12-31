import { describe, expect, it } from 'vitest'
import { demoData } from './demo'
import { NOUN, counted, firstName, fmtWhen, formatCode, itemKey, keepNumber, latinDigits, timeAgo, yearLabel } from './format'
import { appealKey, appealSubjects, courseworkComplete, courseworkSummary, latestPublished, latestResult, noticeOf, openAppealFor, parseLoginHash, recordedText, seenOnFirstVisit, unseenAnswers, verifyUrl } from './logic'
import type { Appeal } from './types'

/** المسافة التي لا ينكسر السطر عندها تُقارن مسافةً عادية */
const plain = (s: string) => s.replace(/\u2060/g, '').replace(/\u00a0/g, ' ')

describe('portal logic', () => {
  it('sums only the recorded coursework', () => {
    const s = courseworkSummary({ v: 1, subjects: [{ name: 'أ', units: 3, cw: 32, max: 40 }, { name: 'ب', units: 2, cw: 27, max: 30 }, { name: 'ج', units: 2, cw: null, max: 30 }] })
    expect(s).toEqual({ count: 3, recorded: 2, sum: 59, max: 70 })
  })

  it('السعي غير المكتمل يُذكر بعدد مواده لا بمجموع ولا نسبة', () => {
    const cw = (recorded: number, count: number) => courseworkSummary({ v: 1, subjects: Array.from({ length: count }, (_, i) => ({ name: `${i}`, units: 1, cw: i < recorded ? 38 : null, max: 40 })) })
    expect(plain(recordedText(cw(1, 9)))).toBe('رُصدت 1 من 9 مواد')
    expect(plain(recordedText(cw(3, 12)))).toBe('رُصدت 3 من 12 مادة')
    expect(plain(recordedText(cw(1, 2)))).toBe('رُصدت مادة واحدة من مادتين')
    expect(plain(recordedText(cw(0, 9)))).toBe('لم يُرصد سعي أي مادة بعد')
    expect([cw(8, 9), cw(0, 9), cw(0, 0)].map(courseworkComplete)).toEqual([false, false, false])
    expect(courseworkComplete(cw(9, 9))).toBe(true)
  })

  it('ما يفتحه إشعار النشر ورد اللجنة: السجل والفصل كما أرسلتهما قاعدة البيانات', () => {
    const id = '0f8c1c2e-1d2f-4a7b-9c55-2b6d1f0a9e11'
    expect(noticeOf(`results-0-${id}`)).toEqual({ kind: 'results', term: 0, record: id })
    expect(noticeOf(`results-1-${id}`)).toEqual({ kind: 'results', term: 1, record: id })
    expect(noticeOf(`coursework-2-1a2b3c4d-${id}`)).toEqual({ kind: 'coursework', term: 2, record: id })
    expect(noticeOf(`appeals-${id}`)).toEqual({ kind: 'appeals' })
    // معرّف إعلان عادي، أو رابط ناقص
    for (const x of [id, 'demo-exams', 'results-1', `results-3-${id}`, `coursework-0-1a2b3c4d-${id}`, `coursework-1-${id}`]) expect(noticeOf(x)).toBeNull()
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

  it('أول دخول على الجهاز: ما نُشر حديثاً جديد حتى يُفتح، والقديم مقروء', () => {
    const now = Date.parse('2026-12-26T09:00:00Z')
    const day = (n: number) => new Date(now - n * 86400_000).toISOString()
    const base = { ...demoData('4444444'), appeals: demoData('7654321').appeals }
    const [cur, prev] = base.records
    // استلم الطالب بطاقته بعد يوم من إعلان نتيجته: نتيجته جديدة، ونتيجة العام السابق ليست كذلك
    const d = {
      ...base,
      server_time: day(0),
      records: [
        { ...cur, items: cur.items.map((it) => ({ ...it, published_at: it.kind === 'results' ? day(1) : day(60) })) },
        { ...prev, items: prev.items.map((it) => ({ ...it, published_at: day(400) })) },
      ],
      announcements: base.announcements.map((a, i) => ({ ...a, created_at: day(i ? 90 : 2) })),
      appeals: base.appeals!.map((a) => ({ ...a, handled_at: day(3) })),
    } as typeof base
    const seen = new Set(seenOnFirstVisit(d))
    expect(latestPublished(d.records, seen)).toMatchObject({ index: 0, fresh: true })
    expect(d.records.flatMap((r) => r.items.filter((it) => !seen.has(itemKey(r, it))).map((it) => it.kind))).toEqual(['results'])
    expect(unseenAnswers(d.appeals, seen)).toHaveLength(1)
    expect(d.announcements.filter((a) => !seen.has(`ann:${a.id}`))).toHaveLength(1)
    // بعد شهر ونصف: لا شيء جديد
    const later = new Set(seenOnFirstVisit({ ...d, server_time: day(-45) }))
    expect(latestPublished(d.records, later)?.fresh).toBe(false)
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
    expect(firstName('علي حسين كاظم الموسوي')).toBe('علي')
    // الاسم المركّب لا يُقطع
    expect(['عبد الرحمن عبد الكريم السامرائي', 'نور الهدى سعد كريم', 'عبد الله جاسم', 'نور حسين علي'].map((x) => plain(firstName(x)))).toEqual(['عبد الرحمن', 'نور الهدى', 'عبد الله', 'نور'])
    expect(formatCode('8843DAD56288CB68')).toBe('8843-DAD5-6288-CB68')
    expect(latinDigits('١٢٣۴۵')).toBe('12345')
    const now = Date.parse('2026-11-09T12:00:00Z')
    expect(plain(timeAgo('2026-11-09T11:59:30Z', now))).toBe('قبل قليل')
    expect(plain(timeAgo('2026-11-07T12:00:00Z', now))).toBe('منذ يومين')
    // العدد والمعدود: 5 دقائق، 15 دقيقة، 4 أيام، 12 يوماً
    expect(plain(timeAgo('2026-11-09T11:55:00Z', now))).toBe('منذ 5 دقائق')
    expect(plain(timeAgo('2026-11-09T11:45:00Z', now))).toBe('منذ 15 دقيقة')
    expect(plain(timeAgo('2026-11-05T12:00:00Z', now))).toBe('منذ 4 أيام')
    expect(plain(timeAgo('2026-10-28T12:00:00Z', now))).toBe('منذ 12 يوماً')
  })

  it('وقت آخر نسخة محفوظة: اليوم وأمس بالكلمة، وما قبلهما بتاريخه', () => {
    const now = new Date(2026, 11, 26, 22, 30)
    const at = (d: number, h: number) => plain(fmtWhen(new Date(2026, 11, d, h, 5).toISOString(), now))
    expect(at(26, 9)).toMatch(/^اليوم 0?9:05 ص$/)
    expect(at(25, 23)).toMatch(/^أمس 11:05 م$/)
    expect(at(20, 13)).toMatch(/^20 كانون الأول، 0?1:05 م$/)
  })

  it('العدد مع المعدود بدالة واحدة: مفرد ومثنى وجمع وتمييز', () => {
    expect([1, 2, 3, 10, 11, 40].map((n) => plain(counted(n, NOUN.unit)))).toEqual(['وحدة واحدة', 'وحدتان', '3 وحدات', '10 وحدات', '11 وحدة', '40 وحدة'])
    expect([1, 2, 5, 12].map((n) => plain(counted(n, NOUN.subject)))).toEqual(['مادة واحدة', 'مادتان', '5 مواد', '12 مادة'])
  })

  it('رقم المادة والعام الدراسي لا ينكسران بين سطرين', () => {
    expect(keepNumber('علم الأحياء المجهرية الطبية 2')).toBe('علم الأحياء المجهرية الطبية\u00a02')
    expect(keepNumber('فيزياء عامة')).toBe('فيزياء عامة')
    expect(yearLabel('2025-2026')).toBe('2025\u00a0–\u2060\u00a02026')
  })

  it('never carries exam marks in the demo payload (same contract as the database)', () => {
    const d = demoData('1234567')
    expect(JSON.stringify(d)).not.toMatch(/final_theory|cw_theory|"total"|"average"/)
    expect(latestResult(d.records[0])?.data.status).toBe('pass')
    expect(latestResult(d.records[1])?.term).toBe(0)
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
