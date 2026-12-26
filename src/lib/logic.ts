// منطق العرض الخالص (قابل للاختبار): ملخص السعي، رسالة النتيجة، رابط التحقق، الدخول المباشر من رمز QR
import { itemKey } from './format'
import type { Appeal, AppealKind, CourseworkSnapshot, Item, ResultSnapshot, Scope, StudentRecord } from './types'

export interface CourseworkSummary {
  count: number
  recorded: number
  sum: number
  max: number
  ratio: number | null
}

/** مجموع السعي المرصود ونسبته (المواد التي لم يُرصد سعيها لا تدخل في المجموع) */
export function courseworkSummary(s: CourseworkSnapshot): CourseworkSummary {
  const done = s.subjects.filter((x) => x.cw != null)
  const sum = done.reduce((a, x) => a + (x.cw ?? 0), 0)
  const max = done.reduce((a, x) => a + x.max, 0)
  return { count: s.subjects.length, recorded: done.length, sum: Math.round(sum * 100) / 100, max, ratio: max ? sum / max : null }
}

/** رُصد سعي كل المواد: عندها فقط يُعرض المجموع والنسبة */
export const courseworkComplete = (s: Pick<CourseworkSummary, 'recorded' | 'count'>) => s.count > 0 && s.recorded === s.count

/** ما يُعرض بدل المجموع والنسبة قبل اكتمال الرصد: «رُصدت 1 من 9 مواد» */
export function recordedText({ recorded, count }: Pick<CourseworkSummary, 'recorded' | 'count'>): string {
  if (!recorded) return 'لم يُرصد سعي أي مادة بعد'
  if (count === 2) return 'رُصدت مادة واحدة من مادتين'
  return `رُصدت ${recorded} من ${count} ${count <= 10 ? 'مواد' : 'مادة'}`
}

export type Mood = 'celebrate' | 'pass' | 'carry' | 'fail' | 'neutral'

export interface ResultMessage {
  mood: Mood
  /** العنوان الكبير */
  headline: string
  /** سطر التهنئة أو التشجيع */
  line: string
}

/** رسالة النتيجة: تهنئة مميزة للناجح، وتشجيع للمكمل، وعبارة محترمة للراسب */
export function resultMessage(r: ResultSnapshot): ResultMessage {
  const byDecision = r.statusText.includes('بقرار')
  switch (r.status) {
    case 'pass':
      return byDecision
        ? { mood: 'pass', headline: 'مبارك النجاح', line: 'تهنئك اللجنة الامتحانية بالنجاح، وتتمنى لك مزيداً من الاجتهاد والتفوق.' }
        : { mood: 'celebrate', headline: 'ألف مبارك النجاح', line: 'تهنئك عمادة الكلية واللجنة الامتحانية بنجاحك، وتتمنى لك دوام التفوق.' }
    case 'pass_r2':
      return { mood: 'celebrate', headline: 'ألف مبارك النجاح', line: 'اجتهدتَ فنلتَ؛ نبارك لك نجاحك في الدور الثاني ونتمنى لك دوام التوفيق.' }
    case 'pass_carry':
      // الانتقال إلى المرحلة التالية يُقرَّر في النتيجة السنوية؛ نتيجة الفصل تذكر التحميل فقط
      return r.scope === 0
        ? { mood: 'pass', headline: 'مبارك الانتقال إلى المرحلة التالية', line: 'نجحتَ بالتحميل؛ نتمنى لك التوفيق في اجتياز المواد المحمّلة.' }
        : { mood: 'pass', headline: 'ناجح بالتحميل', line: 'اجتزتَ الفصل مع مواد محمّلة؛ نتمنى لك التوفيق في اجتيازها.' }
    case 'carry':
      return { mood: 'carry', headline: 'مكمل', line: 'ما زالت الفرصة أمامك؛ نتمنى لك التوفيق في امتحانات الدور الثاني.' }
    case 'fail':
      return { mood: 'fail', headline: 'لم يحالفك الحظ هذه المرة', line: 'النجاح يبدأ بمحاولة جديدة؛ نتمنى لك التوفيق في العام القادم.' }
    case 'undecided':
      // المرحلة الرابعة لا تحميل فيها: حالة الطالب قرار تتخذه اللجنة الامتحانية
      return { mood: 'neutral', headline: 'بانتظار قرار اللجنة الامتحانية', line: 'لم تجتز مادة أو أكثر، ولا تحميل في المرحلة الرابعة؛ ستُعلن حالتك بعد قرار اللجنة الامتحانية.' }
    case 'withdrawn':
      return { mood: 'neutral', headline: 'منسحب', line: '' }
    case 'postponed':
      return { mood: 'neutral', headline: 'مؤجل', line: '' }
    default:
      return { mood: 'neutral', headline: 'النتيجة غير مكتملة', line: 'ستظهر نتيجتك كاملة بعد اعتماد كل المواد.' }
  }
}

const GRADE_ORDER = ['امتياز', 'جيد جداً', 'جيد', 'متوسط', 'مقبول', 'ضعيف']

/** عدد المواد لكل تقدير (من الأعلى إلى الأدنى) لعرض ملخص سريع أسفل النتيجة */
export function gradeTally(r: ResultSnapshot): { label: string; count: number }[] {
  const counts = new Map<string, number>()
  for (const sec of r.sections)
    for (const row of sec.rows) {
      const label = row.label?.trim()
      if (!label || /^[—–-]+$/.test(label)) continue
      counts.set(label, (counts.get(label) ?? 0) + 1)
    }
  const rank = (l: string) => {
    const i = GRADE_ORDER.indexOf(l)
    return i < 0 ? GRADE_ORDER.length : i
  }
  return [...counts].map(([label, count]) => ({ label, count })).sort((a, b) => rank(a.label) - rank(b.label))
}

export const isPassing = (status: string) => status === 'pass' || status === 'pass_r2' || status === 'pass_carry'

/** رابط صفحة التحقق العامة في نظام اللجنة (يُشفَّر في رمز QR على النتيجة) */
export function verifyUrl(examUrl: string | null, code: string | null | undefined): string | null {
  if (!examUrl || !code) return null
  const base = examUrl.replace(/#.*$/, '')
  return `${base}#/verify/${code}`
}

/** يقرأ رقم الدخول والرمز من رابط البطاقة: ‎#/login?u=1234567&c=11112222 */
export function parseLoginHash(hash: string): { login: string; code: string } | null {
  const m = /^#\/login\?(.*)$/.exec(hash)
  if (!m) return null
  const q = new URLSearchParams(m[1])
  const login = (q.get('u') ?? '').trim()
  if (!login) return null
  return { login, code: (q.get('c') ?? '').trim() }
}

/** السجل المعروض افتراضياً: الأحدث (الخادم يرتبها من الأحدث إلى الأقدم) */
export const currentRecord = (records: StudentRecord[]): StudentRecord | undefined => records[0]

/** أحدث نتيجة منشورة في السجل: السنوية ثم الفصل الثاني ثم الأول */
export function latestResult(r: StudentRecord) {
  const res = r.items.filter((x) => x.kind === 'results')
  return res.find((x) => x.term === 0) ?? res.find((x) => x.term === 2) ?? res.find((x) => x.term === 1)
}

export interface LatestPublished {
  /** موضع سجل السنة في سجلات الطالب */
  index: number
  rec: StudentRecord
  item: Extract<Item, { kind: 'results' }>
  /** لم يفتحها الطالب بعد */
  fresh: boolean
}

/**
 * آخر نتيجة منشورة للطالب في أي عام: ما لم يفتحه يتقدم، ثم العام الأحدث (السجلات مرتبة من الأحدث).
 * لا يُرتَّب بتاريخ النشر: قد تنشر اللجنة نتائج سنوات سابقة بعد نتيجة العام الحالي أو تعيد نشرها.
 */
export function latestPublished(records: StudentRecord[], seen: Set<string>): LatestPublished | undefined {
  const all = records.flatMap<LatestPublished>((rec, index) => {
    const item = latestResult(rec)
    return item?.kind === 'results' ? [{ index, rec, item, fresh: !seen.has(itemKey(rec, item)) }] : []
  })
  return all.find((x) => x.fresh) ?? all[0]
}

// ---------- طلبات إعادة النظر ----------

export const APPEAL_STATUS_TEXT: Record<Appeal['status'], string> = {
  pending: 'بانتظار اللجنة',
  reviewing: 'قيد المراجعة',
  accepted: 'مقبول',
  rejected: 'مرفوض',
}

/** الحد الأدنى لطول سبب الطلب (يطابق التحقق في الخادم) */
export const APPEAL_MIN_REASON = 10

export const isOpenAppeal = (a: Pick<Appeal, 'status'>) => a.status === 'pending' || a.status === 'reviewing'

/** المواد التي يمكن الاعتراض عليها في عنصر منشور: مواد السعي، أو مواد النتيجة (بفصليها في السنوية) */
export function appealSubjects(item: Item): string[] {
  const names = item.kind === 'coursework' ? item.data.subjects.map((s) => s.name) : item.data.sections.flatMap((sec) => sec.rows.map((r) => r.name))
  return [...new Set(names)]
}

/** الطلب المفتوح لنفس المادة في نفس العنصر (لا يُسمح بطلب ثانٍ حتى ترد اللجنة) */
export function openAppealFor(appeals: Appeal[] | undefined, k: { student_id: string; term: Scope; kind: AppealKind }, subject: string): Appeal | undefined {
  return (appeals ?? []).find((a) => a.student_id === k.student_id && a.term === k.term && a.kind === k.kind && a.subject_name === subject && isOpenAppeal(a))
}

/** مفتاح «رأى الطالب هذا الرد»: يتغير مع كل تغيير في الحالة حتى يُنبَّه للرد الجديد */
export const appealKey = (a: Pick<Appeal, 'id' | 'status'>) => `appeal:${a.id}:${a.status}`

/** الطلبات التي ردّت عليها اللجنة ولم يطّلع الطالب على ردها بعد */
export const unseenAnswers = (appeals: Appeal[] | undefined, seen: Set<string>) => (appeals ?? []).filter((a) => a.status !== 'pending' && !seen.has(appealKey(a)))
