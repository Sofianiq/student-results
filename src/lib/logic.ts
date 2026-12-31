// قواعد البيانات المعروضة (دوال خالصة): ملخص السعي، آخر نتيجة منشورة، رابط التحقق، الدخول برمز QR، طلبات إعادة النظر
import { NOUN, annKey, counted, itemKey } from './format'
import type { Appeal, AppealKind, CourseworkSnapshot, Item, PortalData, Scope, StudentRecord, Term } from './types'

export interface CourseworkSummary {
  count: number
  recorded: number
  sum: number
  max: number
}

/** مجموع السعي المرصود (المواد التي لم يُرصد سعيها لا تدخل في المجموع) */
export function courseworkSummary(s: CourseworkSnapshot): CourseworkSummary {
  const done = s.subjects.filter((x) => x.cw != null)
  const sum = done.reduce((a, x) => a + (x.cw ?? 0), 0)
  const max = done.reduce((a, x) => a + x.max, 0)
  return { count: s.subjects.length, recorded: done.length, sum: Math.round(sum * 100) / 100, max }
}

/** رُصد سعي كل المواد: عندها فقط يُعرض المجموع */
export const courseworkComplete = (s: Pick<CourseworkSummary, 'recorded' | 'count'>) => s.count > 0 && s.recorded === s.count

/** ما يُعرض بدل المجموع قبل اكتمال الرصد: «رُصدت 1 من 9 مواد» */
export function recordedText({ recorded, count }: Pick<CourseworkSummary, 'recorded' | 'count'>): string {
  if (!recorded) return 'لم يُرصد سعي أي مادة بعد'
  if (count === 2) return `رُصدت مادة واحدة من ${counted(count, NOUN.ofSubjects)}`
  return `رُصدت ${recorded} من ${counted(count, NOUN.ofSubjects)}`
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

export type Notice = { kind: 'results'; term: Scope; record: string } | { kind: 'coursework'; term: Term; record: string } | { kind: 'appeals' }
const RECORD = '([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})'
/** ما يفتحه إشعار النشر أو رد اللجنة، من معرّفه في الرابط: ‎#/news/results-1-السجل و‎#/news/coursework-1-النشر-السجل و‎#/news/appeals-الطلب */
export function noticeOf(id: string): Notice | null {
  if (/^appeals-/.test(id)) return { kind: 'appeals' }
  const r = new RegExp(`^results-([012])-${RECORD}$`).exec(id)
  if (r) return { kind: 'results', term: Number(r[1]) as Scope, record: r[2] }
  const c = new RegExp(`^coursework-([12])-[0-9a-f]{8}-${RECORD}$`).exec(id)
  return c && { kind: 'coursework', term: Number(c[1]) as Term, record: c[2] }
}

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

const RECENT = 30 * 86400_000
/**
 * ما يُعد مقروءاً عند أول دخول على الجهاز: ما نُشر قبل أكثر من 30 يوماً.
 * وما نُشر بعدها جديد حتى يُفتح: فمن استلم بطاقته بعد إعلان نتيجته يجدها أول ما يراه.
 */
export function seenOnFirstVisit(data: PortalData): string[] {
  const now = Date.parse(data.server_time)
  const old = (iso: string | null) => !iso || now - Date.parse(iso) > RECENT
  return [
    ...data.records.flatMap((rec) => rec.items.filter((it) => old(it.published_at)).map((it) => itemKey(rec, it))),
    ...data.announcements.filter((a) => old(a.revised_at ?? a.created_at)).map(annKey),
    ...(data.appeals ?? []).filter((a) => old(a.handled_at)).map(appealKey),
  ]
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
