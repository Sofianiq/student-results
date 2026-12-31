import type { Shift, StudentRecord } from './types'

/** مسافة لا ينكسر السطر عندها */
const NB = '\u00a0'
/** يمنع الانكسار بعد الشرطة: المسافة الثابتة وحدها لا تمنعه */
const WJ = '\u2060'

/** صيغ المعدود: مفرد، مثنى، جمع (3–10)، تمييز (11 فأكثر) */
type Noun = readonly [one: string, two: string, few: string, many: string]
/** العدد مع المعدود في كل التطبيق: وحدة واحدة، وحدتان، 3 وحدات، 11 وحدة */
export const counted = (n: number, [one, two, few, many]: Noun) => (n === 1 ? one : n === 2 ? two : `${n}${NB}${n >= 3 && n <= 10 ? few : many}`)
export const NOUN = {
  unit: ['وحدة واحدة', 'وحدتان', 'وحدات', 'وحدة'],
  subject: ['مادة واحدة', 'مادتان', 'مواد', 'مادة'],
  /** بعد «من» و«في» */
  ofSubjects: ['مادة واحدة', 'مادتين', 'مواد', 'مادة'],
  exam: ['امتحان واحد', 'امتحانان', 'امتحانات', 'امتحاناً'],
  request: ['طلب واحد', 'طلبين', 'طلبات', 'طلباً'],
  minute: ['دقيقة', 'دقيقتين', 'دقائق', 'دقيقة'],
  hour: ['ساعة', 'ساعتين', 'ساعات', 'ساعة'],
  day: ['يوم', 'يومين', 'أيام', 'يوماً'],
} as const satisfies Record<string, Noun>

/** «الكيمياء السريرية 2»: لا ينفرد رقم المادة في سطر */
export const keepNumber = (name: string) => name.replace(/\s+(\d+)$/, `${NB}$1`)

const STAGES = ['الأولى', 'الثانية', 'الثالثة', 'الرابعة', 'الخامسة', 'السادسة']
export const stageLabel = (n: number) => `المرحلة${NB}${STAGES[n - 1] ?? n}`
export const SHIFT_LABEL: Record<Shift, string> = { morning: 'الدراسة الصباحية', evening: 'الدراسة المسائية' }
export const yearLabel = (y: string) => y.replace('-', `${NB}–${WJ}${NB}`)

const COMPOUND = /^(عبد|أبو|ابو|أم|ام|بنت|زين|نور|سيف|ضياء|شمس|عز|صلاح|علاء|بهاء|حسام|تقي|محيي|نجم|كمال|جمال)$/
/** اسم التحية: الاسم الأول، والمركّب كاملاً («عبد الرحمن»، «نور الهدى») */
export function firstName(full: string): string {
  const [a, b] = full.trim().split(/\s+/)
  return b && COMPOUND.test(a) && (b.startsWith('ال') || a === 'عبد') ? `${a}${NB}${b}` : a
}

export function fmtNum(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return '—'
  return Number(n.toFixed(2)).toString()
}

const dateFmt = new Intl.DateTimeFormat('ar-IQ-u-nu-latn', { year: 'numeric', month: 'long', day: 'numeric' })
const dayFmt = new Intl.DateTimeFormat('ar-IQ-u-nu-latn', { month: 'long', day: 'numeric' })
const timeFmt = new Intl.DateTimeFormat('ar-IQ-u-nu-latn', { hour: 'numeric', minute: '2-digit' })
export const fmtDate = (iso: string | Date) => dateFmt.format(new Date(iso))

/** «اليوم 10:08 م»، «أمس 9:30 ص»، «20 كانون الأول، 1:05 م» */
export function fmtWhen(iso: string, now = new Date()): string {
  const at = new Date(iso)
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const days = Math.round((midnight(now) - midnight(at)) / 86400_000)
  const time = timeFmt.format(at).replace(/\s/g, NB)
  return days === 0 ? `اليوم${NB}${time}` : days === 1 ? `أمس${NB}${time}` : `${dayFmt.format(at)}، ${time}`
}

/** «منذ يومين»، «قبل قليل»… */
export function timeAgo(iso: string, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000))
  if (s < 90) return 'قبل قليل'
  const m = Math.round(s / 60)
  if (m < 60) return `منذ ${counted(m, NOUN.minute)}`
  const h = Math.round(m / 60)
  if (h < 24) return `منذ ${counted(h, NOUN.hour)}`
  const d = Math.round(h / 24)
  if (d < 30) return d === 1 ? 'أمس' : `منذ ${counted(d, NOUN.day)}`
  return fmtDate(iso)
}

/** أرقام عربية/فارسية ← لاتينية (لحقول الدخول) */
export const latinDigits = (s: string) => s.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))

export const formatCode = (code: string) => code.replace(/(.{4})(?=.)/g, '$1-')

/** مفتاح فريد لعنصر منشور (لمعرفة الجديد الذي لم يره الطالب بعد) */
export const itemKey = (r: StudentRecord, it: { term: number; kind: string; published_at: string }) => `${r.student_id}|${it.kind}|${it.term}|${it.published_at}`

/** رسالة اللجنة في الرئيسية: نص جديد رسالة جديدة */
export const noticeKey = (text: string) => `notice:${[...text].reduce((h, c) => (Math.imul(h, 31) + c.codePointAt(0)!) >>> 0, 7).toString(36)}`

/** مفتاح الإعلان في قائمة ما رآه الطالب: النسخة المعدّلة التي نُبّه إليها إعلان جديد */
export const annKey = (a: { id: string; revision?: number }) => `ann:${a.id}${(a.revision ?? 1) > 1 ? `:${a.revision}` : ''}`
