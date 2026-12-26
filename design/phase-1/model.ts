// ما تعرضه الشاشتان، مأخوذاً من بيانات البوابة كما تصل من الخادم (src/lib). لا احتساب هنا: صياغة وترتيب فقط
import { fmtDate, itemKey } from '../../src/lib/format'
import { courseworkComplete, courseworkSummary, isPassing, latestPublished, recordedText } from '../../src/lib/logic'
import type { PortalData, ResultRow, ResultSnapshot, Scope, StudentRecord, Term } from '../../src/lib/types'

const NB = '\u00a0'
type Forms = readonly [one: string, two: string, few: string, many: string]
/** العدد مع المعدود: وحدة واحدة، وحدتان، 3 وحدات، 11 وحدة */
export const counted = (n: number, [one, two, few, many]: Forms) => (n === 1 ? one : n === 2 ? two : `${n}${NB}${n >= 3 && n <= 10 ? few : many}`)
export const UNITS: Forms = ['وحدة واحدة', 'وحدتان', 'وحدات', 'وحدة']
export const SUBJECTS: Forms = ['مادة واحدة', 'مادتان', 'مواد', 'مادة']

/** «الكيمياء السريرية 2»: لا ينفرد الرقم في سطر */
export const keepNumber = (s: string) => s.replace(/\s+(\d+)$/, `${NB}$1`)
export const yearText = (y: string) => y.replace('-', `${NB}–${NB}`)
const STAGE = ['الأولى', 'الثانية', 'الثالثة', 'الرابعة']
export const stageText = (n: number) => `المرحلة${NB}${STAGE[n - 1] ?? n}`
export const SCOPE_TEXT: Record<Scope, string> = { 0: 'النتيجة السنوية', 1: 'نتيجة الفصل الأول', 2: 'نتيجة الفصل الثاني' }
/** للزاوية الضيقة بجانب رأس البوابة (الاتجاه ج) */
export const SCOPE_SHORT: Record<Scope, string> = { 0: 'السنوية', 1: 'الفصل الأول', 2: 'الفصل الثاني' }
const TERM_TEXT: Record<Term, string> = { 1: 'الفصل الأول', 2: 'الفصل الثاني' }

export interface News {
  kind: 'result' | 'coursework' | 'none'
  label: string
  /** أسطر العنوان: كل عنصر لا ينكسر داخله إلا إذا ضاق المكان */
  title: string[]
  meta: string
  action: string
}

/** أحدث ما نُشر للطالب في أي عام: نتيجة لم تُفتح، ثم سعي جديد، ثم آخر ما نُشر وما يُنتظر */
export function newsOf(data: PortalData, seen: Set<string>): News {
  const latest = latestPublished(data.records, seen)
  const title = (l: NonNullable<typeof latest>) => (l.item.term === 0 ? ['نتيجة', stageText(l.rec.stage)] : [SCOPE_TEXT[l.item.term]])
  if (latest?.fresh) return { kind: 'result', label: 'نتيجة جديدة', title: [...title(latest), 'جاهزة'], meta: `${yearText(latest.rec.year)} · أُعلنت في ${fmtDate(latest.item.published_at)}`, action: 'عرض النتيجة' }
  const rec = data.records[0]
  const cw = [...rec.items].reverse().find((x) => x.kind === 'coursework')
  if (cw?.kind === 'coursework' && !seen.has(itemKey(rec, cw))) {
    const s = courseworkSummary(cw.data)
    return { kind: 'coursework', label: 'سعي جديد', title: ['نُشر', `سعي ${TERM_TEXT[cw.term]}`], meta: courseworkComplete(s) ? 'رُصدت كل المواد' : recordedText(s), action: 'عرض السعي' }
  }
  const waiting = rec.items.some((x) => x.kind === 'results' && x.term === 1) ? 'نتيجة الفصل الثاني' : 'نتيجة الفصل الأول'
  return latest
    ? { kind: 'none', label: 'لا جديد منذ آخر زيارة', title: ['بانتظار', waiting], meta: `آخر ما نُشر: ${title(latest).join(' ')} ${yearText(latest.rec.year)}`, action: 'عرض آخر نتيجة' }
    : { kind: 'none', label: 'لا جديد', title: ['بانتظار', waiting], meta: 'تظهر هنا فور إعلانها', action: '' }
}

export interface YearRow {
  label: string
  value: string
  open: boolean
}
/** وضع العام الحالي: السعي المرصود، ونتيجة كل فصل */
export function thisYear(rec: StudentRecord): YearRow[] {
  const cw = [...rec.items].reverse().find((x) => x.kind === 'coursework')
  const s = cw?.kind === 'coursework' ? courseworkSummary(cw.data) : null
  const rows: YearRow[] = [{ label: `سعي ${TERM_TEXT[(cw?.term as Term) ?? 1]}`, value: s ? (courseworkComplete(s) ? `${s.sum} من ${s.max}` : recordedText(s)) : 'بانتظار النشر', open: !!s }]
  for (const t of [1, 2] as Term[]) {
    const it = rec.items.find((x) => x.kind === 'results' && x.term === t)
    rows.push({ label: SCOPE_TEXT[t], value: it?.kind === 'results' ? it.data.statusText : 'بانتظار الإعلان', open: !!it })
  }
  return rows
}

export type Tone = 'pass' | 'carry' | 'fail' | 'open'
export interface ResultView {
  tone: Tone
  /** تُضاء البوابة لكل ناجح، ومنه الناجح بالتحميل */
  passed: boolean
  word: string
  qualifier: string | null
  line: string
  grade: string | null
  round: string
  units: string
  failed: (ResultRow & { term: string })[]
  failedTitle: string
  next: string | null
  sections: { title: string; label: string | null; rows: ResultRow[] }[]
}

/** النتيجة بترتيب أسئلة الطالب: الحالة، ثم التقدير والدور والوحدات، ثم ما لم يُجتز، ثم بقية المواد */
export function resultView(r: ResultSnapshot, rec: StudentRecord): ResultView {
  const tone: Tone = r.status === 'fail' ? 'fail' : r.status === 'carry' || r.status === 'pass_carry' ? 'carry' : r.status.startsWith('pass') ? 'pass' : 'open'
  const [word, ...rest] = r.statusText.replace(/[()]/g, '').split(' ')
  const all = r.sections.flatMap((s) => s.rows.map((x) => ({ ...x, term: TERM_TEXT[s.term] })))
  const failed = all.filter((x) => x.tone === 'fail' || x.tone === 'carry')
  const n = counted(failed.length, SUBJECTS)
  return {
    tone,
    passed: isPassing(r.status),
    word: tone === 'open' ? r.statusText : word,
    qualifier: tone === 'open' || !rest.length ? null : rest.join(' '),
    line: {
      pass: r.rank ? `مبارك النجاح. الترتيب ${r.rank} على المرحلة` : 'مبارك النجاح في كل المواد',
      pass_r2: 'مبارك النجاح في الدور الثاني',
      pass_carry: r.scope === 0 ? `مبارك الانتقال إلى ${stageText(rec.stage + 1)}` : 'مبارك النجاح في بقية المواد',
      carry: `بقيت ${n} للدور الثاني`,
      fail: `لم تُجتز ${n} هذا العام`,
    }[r.status] ?? 'ستظهر النتيجة كاملة بعد اعتماد كل المواد',
    grade: r.overallLabel,
    round: r.round,
    units: counted(r.units, UNITS),
    failed,
    failedTitle: r.status === 'pass_carry' ? 'المواد المحملة' : r.status === 'carry' ? 'مواد الدور الثاني' : 'مواد لم تُجتز',
    // ما تنص عليه قواعد النظام وحدها؛ ولا خطوة مخترعة للراسب
    next: r.status === 'pass_carry' ? 'يُؤدّى امتحانها في العام الدراسي اللاحق.' : r.status === 'carry' ? 'يُؤدّى امتحانها في الدور الثاني.' : r.status === 'fail' ? 'للاستفسار عن الخطوة التالية: مقرر القسم.' : null,
    sections: r.sections.map((s) => ({ title: TERM_TEXT[s.term], label: s.label, rows: s.rows.filter((x) => x.tone !== 'fail' && x.tone !== 'carry') })).filter((s) => s.rows.length),
  }
}
