import { describe, expect, it } from 'vitest'
import { demoData } from './demo'
import { annKey, itemKey } from './format'
import { appealKey } from './logic'
import type { PortalData, ResultSnapshot } from './types'
import { awaiting, courseworkView, freshOf, newsOf, resultStatus, resultView, rowNote, thisYear } from './view'

const plain = (s: string | null | undefined) => (s ?? '').replace(/\u2060/g, '').replace(/\u00a0/g, ' ')
const all = (d: PortalData) => new Set([...d.records.flatMap((r) => r.items.map((it) => itemKey(r, it))), ...d.announcements.map(annKey), ...(d.appeals ?? []).map(appealKey)])
const none = new Set<string>()
const without = (s: Set<string>, part: string) => new Set([...s].filter((k) => !k.includes(part)))
const snap = (o: Partial<ResultSnapshot>): ResultSnapshot => ({ v: 1, scope: 0, sections: [], overallLabel: null, units: 40, status: 'pass', statusText: 'ناجح', failedTitle: '', failed: [], round: 'الأول', rank: null, ...o })

describe('ما يقوله القوس في الرئيسية', () => {
  it('نتيجة عام سابق لم تُفتح تتقدم على سعي العام الحالي، ولا يُذكر فيها نجاح ولا رسوب', () => {
    for (const id of ['5555555', '6666666', '8888888']) {
      const n = newsOf(demoData(id), none)
      expect(n).toMatchObject({ kind: 'result', action: 'عرض النتيجة' })
      expect(plain(n.headline)).toBe('نتيجة المرحلة الأولى جاهزة')
      expect(plain(n.meta)).toContain('2025 – 2026 · أُعلنت في')
      expect(plain(`${n.eyebrow} ${n.headline} ${n.meta}`)).not.toMatch(/ناجح|راسب|محمل|لم تُعلن/)
    }
  })

  it('بعد فتحها: السعي الجديد، ثم «لا جديد» مع آخر ما نُشر وما يُنتظر', () => {
    const d = demoData('5555555')
    const n = newsOf(d, without(all(d), '|coursework|'))
    expect(n).toMatchObject({ kind: 'coursework', headline: 'نُشر سعي الفصل الأول' })
    expect(plain(n.meta)).toBe('رُصدت 1 من 9 مواد · 2026 – 2027')
    const quiet = newsOf(d, all(d))
    expect(quiet).toMatchObject({ kind: 'none', headline: 'بانتظار نتيجة الفصل الأول', action: 'عرض آخر نتيجة' })
    expect(plain(quiet.meta)).toBe('آخر ما نُشر: نتيجة المرحلة الأولى 2025 – 2026')
  })

  it('الحجب ورد اللجنة يتقدمان على السعي، والنتيجة الجديدة على الجميع', () => {
    const held = demoData('1112223')
    expect(newsOf(held, none)).toMatchObject({ kind: 'withheld', meta: 'يرجى مراجعة اللجنة الامتحانية.' })
    const d = demoData('7654321')
    expect(newsOf(d, without(all(d), 'appeal:'))).toMatchObject({ kind: 'appeal', headline: 'وصل رد على طلب إعادة النظر', meta: 'الفيزياء الشعاعية: مقبول' })
    expect(newsOf(d, none).kind).toBe('result')
  })

  it('نقاط الشريط السفلي من المصدر نفسه: لا نقطة على «النتائج» والقوس يقول «لا جديد»', () => {
    for (const id of ['1234567', '7654321', '1112223', '4444444', '5555555']) {
      const d = demoData(id)
      const seen = all(d)
      expect(freshOf(d, seen)).toMatchObject({ result: null, coursework: null, answers: [], announcements: [] })
      // نقطة على النتائج إذا وفقط إذا كان القوس يعرض نتيجة جديدة
      for (const s of [none, seen, without(seen, '|results|'), without(seen, '|coursework|')]) expect(!!freshOf(d, s).result).toBe(newsOf(d, s).kind === 'result')
    }
  })

  it('وضع العام الحالي: السعي ونتيجة كل فصل، والسنوية حين تُنشر', () => {
    expect(thisYear(demoData('5555555').records[0], none).map((r) => plain(`${r.label}: ${r.value}`))).toEqual(['سعي الفصل الأول: رُصدت 1 من 9 مواد', 'نتيجة الفصل الأول: بانتظار الإعلان', 'نتيجة الفصل الثاني: بانتظار الإعلان'])
    expect(thisYear(demoData('1112223').records[0], none).map((r) => r.value)).toEqual(['رُصدت 6 من 7\u00a0مواد', 'محجوبة مؤقتاً', 'محجوبة مؤقتاً'])
    const d = demoData('5555555')
    expect(thisYear(d.records[1], all(d)).at(-1)).toMatchObject({ id: 0, label: 'النتيجة السنوية', value: 'ناجح', secret: true })
  })

  it('نتيجة لم تُفتح لا تُكشف حالتها في أي شاشة أخرى', () => {
    for (const id of ['1234567', '7654321', '8888888']) {
      const d = demoData(id)
      const shown = (seen: Set<string>) => d.records.flatMap((r) => [...thisYear(r, seen).map((x) => x.value), ...r.items.flatMap((it) => (it.kind === 'results' ? [resultStatus(r, it, seen).text] : []))]).join(' ')
      expect(shown(none)).not.toMatch(/ناجح|راسب|مكمل|محمل/)
      expect(shown(none)).toContain('جاهزة للعرض')
      expect(shown(all(d))).toMatch(/ناجح|راسب|مكمل/)
    }
  })

  it('المؤجل والمنسحب لا يُوعد أي منهما بنتيجة هذا العام', () => {
    const d = demoData('5555555')
    const rec = { ...d.records[0], status: 'postponed' as const }
    const off = { ...d, records: [rec, d.records[1]] }
    expect(newsOf(off, all(d))).toMatchObject({ kind: 'none', headline: 'الدراسة مؤجلة هذا العام' })
    expect(thisYear(rec, none).slice(1).map((r) => r.value)).toEqual(['مؤجل', 'مؤجل'])
    expect(awaiting({ ...rec, status: 'withdrawn' })).toBe('منسحب')
  })
})

describe('شاشة النتيجة', () => {
  const rec = { stage: 1 }
  const of = (id: string) => resultView(demoData(id).records[1].items[0].data as ResultSnapshot, rec)

  it('الحالات الثلاث بالهيكل نفسه: كلمة، وتكملة، وسطر، وما لم يُجتز أولاً', () => {
    expect(of('5555555')).toMatchObject({ tone: 'pass', passed: true, word: 'ناجح', qualifier: null, grade: 'جيد', failed: [], next: null })
    const carry = of('6666666')
    expect(carry).toMatchObject({ tone: 'carry', passed: true, word: 'ناجح', qualifier: 'بالتحميل', failedTitle: 'المواد المحملة', next: 'يُؤدّى امتحانها في العام الدراسي اللاحق.' })
    expect(plain(carry.line)).toBe('مبارك الانتقال إلى المرحلة الثانية')
    expect(carry.failed.map((x) => [x.name, x.term])).toEqual([['الكيمياء العامة', 1], ['فيزياء الذرة', 2]])
    const fail = of('8888888')
    expect(fail).toMatchObject({ tone: 'fail', passed: false, word: 'راسب', grade: null, failedTitle: 'مواد لم تُجتز' })
    expect(plain(fail.line)).toBe('لم تُجتز 5 مواد هذا العام')
    // كل مادة تظهر مرة واحدة: في ما لم يُجتز أو في فصلها
    for (const v of [carry, fail]) expect(v.failed.length + v.sections.reduce((a, s) => a + s.rows.length, 0)).toBe(16)
  })

  it('بقية الحالات بنصها كما نُشرت', () => {
    expect(resultView(snap({ status: 'pass_r2', statusText: 'ناجح (الدور الثاني)' }), rec)).toMatchObject({ word: 'ناجح', qualifier: 'الدور الثاني', passed: true })
    expect(resultView(snap({ statusText: 'ناجح بقرار' }), rec)).toMatchObject({ word: 'ناجح', qualifier: 'بقرار' })
    expect(resultView(snap({ statusText: 'ناجح (كان محملاً)' }), rec)).toMatchObject({ word: 'ناجح', qualifier: 'كان محملاً' })
    expect(resultView(snap({ status: 'incomplete', statusText: 'النتيجة غير مكتملة' }), rec)).toMatchObject({ tone: 'open', passed: false, word: 'النتيجة غير مكتملة', qualifier: null, line: 'تكتمل النتيجة بعد اعتماد كل المواد' })
    expect(resultView(snap({ status: 'withdrawn', statusText: 'منسحب' }), rec)).toMatchObject({ tone: 'open', word: 'منسحب' })
    expect(resultView(snap({ rank: 1 }), rec).line).toBe('مبارك، الأول على المرحلة')
    expect(resultView(snap({ rank: 3 }), rec).line).toBe('مبارك، من الأوائل: الترتيب 3 على المرحلة')
    // نتيجة فصل: لا يُفهم منها الانتقال إلى المرحلة التالية
    expect(resultView(snap({ scope: 1, status: 'pass_carry', statusText: 'ناجح بالتحميل' }), rec).line).not.toContain('الانتقال')
  })

  it('لا تتكرر «ناجح» لكل مادة؛ يُذكر ما يختلف وحده', () => {
    const note = (n: string) => rowNote({ name: '', units: 1, label: 'جيد', note: n, tone: 'ok' })
    expect(['ناجح', 'ناجح (د2)', 'ناجح بقرار', 'ناجح (تحميل)', '—'].map(note)).toEqual([null, 'في الدور الثاني', 'بقرار', 'كانت محملة', null])
  })
})

describe('شاشة السعي', () => {
  it('المرصودة أولاً، ولا مجموع قبل اكتمال المواد', () => {
    const start = courseworkView(demoData('5555555').records[0].items[0].data as never)
    expect(plain(start.headline)).toBe('رُصدت 1 من 9 مواد')
    expect(start.meta).toBeNull()
    expect(start.recorded.map((x) => x.name)).toEqual(['تطبيقات الحاسوب'])
    expect(start.waiting).toHaveLength(8)
    const full = courseworkView({ v: 1, subjects: [{ name: 'أ', units: 1, cw: 32, max: 40 }, { name: 'ب', units: 1, cw: 27.5, max: 30 }] })
    expect(full).toMatchObject({ headline: 'رُصدت كل المواد', meta: 'المجموع 59.5 من 70', waiting: [] })
  })
})
