// ما تقوله الشاشات وبأي ترتيب، من البيانات كما نشرتها اللجنة. صياغة وترتيب فقط: لا احتساب ولا حكم على النتيجة هنا.
import { carriedText, clock, collegeNow, eventOf, examsOf, factsOf, nextExam, postponed, relDay, upcoming, whenText, type Exam, type Fact } from './announce'
import { NOUN, annKey, counted, fmtDate, fmtNum, fmtWhen, itemKey, stageLabel, yearLabel } from './format'
import { APPEAL_STATUS_TEXT, courseworkComplete, courseworkSummary, isPassing, latestPublished, recordedText, unseenAnswers, type LatestPublished } from './logic'
import type { Announcement, Appeal, CourseworkSnapshot, Item, PortalData, ResultRow, ResultSnapshot, Scope, StudentRecord, Term } from './types'

export const TERM_TEXT: Record<Term, string> = { 1: 'الفصل الأول', 2: 'الفصل الثاني' }
export const RESULT_TEXT: Record<Scope, string> = { 0: 'النتيجة السنوية', 1: 'نتيجة الفصل الأول', 2: 'نتيجة الفصل الثاني' }
/** ترتيب زمني واحد في كل التطبيق: الفصل الأول، ثم الثاني، ثم السنوية؛ والمراحل من الأولى إلى الحالية */
export const SCOPES: readonly Scope[] = [1, 2, 0]

type CourseworkItem = Extract<Item, { kind: 'coursework' }>
export interface PublishedCoursework {
  index: number
  rec: StudentRecord
  item: CourseworkItem
}

/** آخر سعي منشور في السجل */
export const latestCoursework = (rec: StudentRecord) => rec.items.filter((x): x is CourseworkItem => x.kind === 'coursework').sort((a, b) => b.term - a.term)[0]

export interface Fresh {
  result: LatestPublished | null
  coursework: PublishedCoursework | null
  answers: Appeal[]
  announcements: Announcement[]
}

/** الجديد الذي لم يفتحه الطالب: مصدر واحد للرئيسية ولنقاط الشريط السفلي، فلا تتناقضان */
export function freshOf(data: PortalData, seen: Set<string>): Fresh {
  const latest = latestPublished(data.records, seen)
  const coursework = data.records.flatMap((rec, index) => {
    const item = latestCoursework(rec)
    return item && !seen.has(itemKey(rec, item)) ? [{ index, rec, item }] : []
  })[0]
  return {
    result: latest?.fresh ? latest : null,
    coursework: coursework ?? null,
    answers: unseenAnswers(data.appeals, seen),
    announcements: data.announcements.filter((a) => !a.seen && !seen.has(annKey(a))),
  }
}

/** «نتيجة المرحلة الأولى» للسنوية، و«نتيجة الفصل الأول» لنتيجة فصل */
export const resultName = (l: Pick<LatestPublished, 'item' | 'rec'>) => (l.item.term === 0 ? `نتيجة ${stageLabel(l.rec.stage)}` : RESULT_TEXT[l.item.term])

const OFF: Partial<Record<StudentRecord['status'], { word: string; line: string }>> = {
  postponed: { word: 'مؤجل', line: 'الدراسة مؤجلة هذا العام' },
  withdrawn: { word: 'منسحب', line: 'القيد منسحب هذا العام' },
}
/** ما يُكتب مكان نتيجة لم تُنشر */
export const awaiting = (rec: Pick<StudentRecord, 'withheld' | 'status'>) => (rec.withheld ? 'محجوبة مؤقتاً' : (OFF[rec.status]?.word ?? 'بانتظار الإعلان'))

/** حالة نتيجة منشورة خارج شاشتها: لا تُكشف قبل أن يفتحها الطالب */
export function resultStatus(rec: StudentRecord, item: Extract<Item, { kind: 'results' }>, seen: Set<string>) {
  const opened = seen.has(itemKey(rec, item))
  return { text: opened ? item.data.statusText : 'جاهزة للعرض', secret: opened }
}

export interface News {
  kind: 'result' | 'withheld' | 'appeal' | 'coursework' | 'announcement' | 'exam' | 'none'
  eyebrow: string
  headline: string
  meta: string | null
  action: string | null
  /** الإعلان المعروض */
  id?: string
  level?: Announcement['level']
  /** اليوم والساعة والمكان، لامتحان أو موعد */
  facts?: Fact[]
  /** تغيّر موعد الامتحان */
  warn?: string | null
  exam?: Exam
  /** جدول امتحانات لم يره الطالب، أو عُدّل بعد أن رآه */
  fresh?: 'new' | 'edited' | null
}

const WHO = 'الكلية'
/** «إعلان عاجل»، «إعلان مهم»، «إعلان جديد»، «تعديل على إعلان» */
export const annEyebrow = (a: Announcement, fresh = true) =>
  a.level === 'urgent' ? 'إعلان عاجل' : fresh && (a.revision ?? 1) > 1 ? 'تعديل على إعلان' : a.level === 'important' ? 'إعلان مهم' : fresh ? 'إعلان جديد' : 'إعلان'
export const annSource = (a: Announcement) => (a.department ? `قسم ${a.department}` : WHO)

const annNews = (a: Announcement, today: string): News => {
  const e = eventOf(a)
  return { kind: 'announcement', id: a.id, level: a.level, eyebrow: annEyebrow(a), headline: a.title, meta: e ? null : `${annSource(a)} · ${fmtWhen(a.revised_at ?? a.created_at)}`, facts: e ? factsOf(e, today) : undefined, action: 'قراءة الإعلان' }
}
/** «امتحان اليوم» أو «امتحان الغد» يغنيان عن تكرار الموعد تحتهما */
export function examNews(e: Exam, today: string, fresh: 'new' | 'edited' | null = null): News {
  const load = e.carried ? carriedText(e.carried) : null
  if (e.off) return { kind: 'exam', eyebrow: 'أُجّل إلى إشعار آخر', headline: e.name, meta: `${load ? `${load}. ` : ''}كان ${whenText(e)}. يُعلن الموعد الجديد هنا`, exam: e, fresh, action: 'جدول الامتحانات' }
  const rel = relDay(e.d, today)
  const near = rel === 'اليوم' ? 'امتحان اليوم' : rel === 'غداً' ? 'امتحان الغد' : null
  const facts = factsOf(e, today)
  return { kind: 'exam', eyebrow: near ?? 'الامتحان القادم', headline: e.name, meta: load, facts: near ? facts.slice(1) : facts, warn: e.was ? `تغيّر الموعد: كان ${whenText(e.was)}` : null, exam: e, fresh, action: 'جدول الامتحانات' }
}

/** الإعلانات تحت الرئيسية: كلها إلا جدولاً يُعرض امتحان الطالب منه فوقها */
export function homeAnnouncements(data: PortalData, now = clock()): Announcement[] {
  const { mine } = examsOf(data)
  const shown = new Set([...upcoming(mine, collegeNow(now)), ...postponed(mine)].map((e) => e.ann.id))
  return data.announcements.filter((a) => !shown.has(a.id))
}

/** ما يقوله القوس في الرئيسية. لا يذكر النجاح ولا الرسوب: ذلك في شاشة النتيجة وحدها */
export function newsOf(data: PortalData, seen: Set<string>, fresh = freshOf(data, seen), now = clock()): News {
  const rec = data.records[0]
  const at = collegeNow(now)
  const exams = examsOf(data).mine
  const coming = nextExam(exams, at)
  // امتحان أُجّل ولم يرَ الطالب تأجيله، وكان قبل القادم: هو الخبر. وإن أُجّل الجدول كله بقي هو الخبر
  const off = postponed(exams).find((e) => !coming || (e.d <= coming.d && fresh.announcements.some((a) => a.id === e.ann.id)))
  const next = off ?? coming
  const listed = new Set(homeAnnouncements(data, now).map((a) => a.id))
  const unread = fresh.announcements.filter((a) => listed.has(a.id))
  const mine = next && fresh.announcements.find((a) => a.id === next.ann.id)
  const exam = next ? examNews(next, at.d, mine ? ((mine.revision ?? 1) > 1 ? 'edited' : 'new') : null) : null
  // العاجل قبل كل شيء حتى يُقرأ، ومنه جدول امتحانات عاجل
  if (exam && mine?.level === 'urgent') return exam
  const urgent = unread.find((a) => a.level === 'urgent')
  if (urgent) return annNews(urgent, at.d)
  if (fresh.result) {
    const { rec: r, item } = fresh.result
    return { kind: 'result', eyebrow: 'نتيجة جديدة', headline: `${resultName(fresh.result)} جاهزة`, meta: `${yearLabel(r.year)} · أُعلنت في ${fmtDate(item.published_at)}`, action: 'عرض النتيجة' }
  }
  if (rec.withheld) return { kind: 'withheld', eyebrow: 'من اللجنة الامتحانية', headline: 'النتيجة محجوبة مؤقتاً', meta: rec.withheld_note || 'للاستفسار: اللجنة الامتحانية', action: 'التفاصيل' }
  if (fresh.answers.length) {
    const [a] = fresh.answers
    return {
      kind: 'appeal',
      eyebrow: 'من اللجنة الامتحانية',
      headline: fresh.answers.length === 1 ? 'وصل رد على طلب إعادة النظر' : `وصل رد على ${counted(fresh.answers.length, NOUN.request)} لإعادة النظر`,
      meta: fresh.answers.length === 1 ? `${a.subject_name}: ${APPEAL_STATUS_TEXT[a.status]}` : null,
      action: 'عرض الرد',
    }
  }
  // امتحان اليوم أو الغد، وجدول جديد أو معدّل، قبل ما يحتمل الانتظار
  if (exam && (exam.fresh || (!off && ['اليوم', 'غداً'].includes(relDay(next!.d, at.d) ?? '')))) return exam
  const important = unread.find((a) => a.level === 'important')
  if (important) return annNews(important, at.d)
  if (fresh.coursework) {
    const { item, rec: r } = fresh.coursework
    const s = courseworkSummary(item.data)
    return { kind: 'coursework', eyebrow: 'سعي جديد', headline: `نُشر سعي ${TERM_TEXT[item.term]}`, meta: `${courseworkComplete(s) ? 'رُصدت كل المواد' : recordedText(s)} · ${yearLabel(r.year)}`, action: 'عرض السعي' }
  }
  if (unread[0]) return annNews(unread[0], at.d)
  if (exam) return exam
  const latest = latestPublished(data.records, seen)
  const waiting = nextAwaited(rec)
  return {
    kind: 'none',
    eyebrow: 'لا جديد حالياً',
    headline: OFF[rec.status]?.line ?? (waiting ? `بانتظار ${waiting}` : 'اكتملت نتائج هذا العام'),
    meta: latest ? `آخر ما نُشر: ${resultName(latest)} ${yearLabel(latest.rec.year)}` : 'تظهر هنا فور نشرها',
    action: latest ? 'عرض آخر نتيجة' : null,
  }
}

/** ما ينتظره الطالب في عامه الحالي */
function nextAwaited(rec: StudentRecord): string | null {
  const has = (t: Scope) => rec.items.some((x) => x.kind === 'results' && x.term === t)
  if (has(0)) return null
  return has(2) ? 'النتيجة السنوية' : has(1) ? 'نتيجة الفصل الثاني' : 'نتيجة الفصل الأول'
}

export interface YearRow {
  id: 'coursework' | Scope
  label: string
  value: string
  open: boolean
  /** نتيجة يخفيها زر الإخفاء */
  secret: boolean
}

/** وضع العام الحالي: السعي المرصود، ونتيجة كل فصل */
export function thisYear(rec: StudentRecord, seen: Set<string>): YearRow[] {
  const cw = latestCoursework(rec)
  const s = cw && courseworkSummary(cw.data)
  const rows: YearRow[] = [{ id: 'coursework', label: `سعي ${TERM_TEXT[cw?.term ?? 1]}`, value: !s ? 'بانتظار النشر' : courseworkComplete(s) ? 'رُصدت كل المواد' : recordedText(s), open: !!s, secret: false }]
  const annual = rec.items.some((x) => x.kind === 'results' && x.term === 0)
  for (const t of annual ? SCOPES : ([1, 2] as const)) {
    const it = rec.items.find((x) => x.kind === 'results' && x.term === t)
    const s = it?.kind === 'results' ? resultStatus(rec, it, seen) : null
    rows.push({ id: t, label: RESULT_TEXT[t], value: s?.text ?? awaiting(rec), open: !!s, secret: !!s?.secret })
  }
  return rows
}

export type Tone = 'pass' | 'carry' | 'fail' | 'open'
export interface FailedRow extends ResultRow {
  term: Term
}
export interface ResultView {
  tone: Tone
  /** كل ناجح، ومنه الناجح بالتحميل: تُضاء له البوابة */
  passed: boolean
  /** الكلمة الكبيرة وتكملتها: «ناجح» ثم «بالتحميل» */
  word: string
  qualifier: string | null
  line: string
  grade: string | null
  round: string
  units: string
  failedTitle: string
  failed: FailedRow[]
  next: string | null
  sections: { term: Term; title: string; label: string | null; rows: ResultRow[] }[]
}

/** النتيجة بترتيب أسئلة الطالب: الحالة، ثم التقدير والدور والوحدات، ثم ما لم يُجتز وما بعده، ثم بقية المواد */
export function resultView(r: ResultSnapshot, rec: Pick<StudentRecord, 'stage'>): ResultView {
  const tone: Tone = r.status === 'fail' ? 'fail' : r.status === 'carry' || r.status === 'pass_carry' ? 'carry' : isPassing(r.status) ? 'pass' : 'open'
  const [word, ...rest] = r.statusText.replace(/[()]/g, '').split(' ')
  const failed = r.sections.flatMap((s) => s.rows.filter((x) => x.tone === 'fail' || x.tone === 'carry').map((x) => ({ ...x, term: s.term })))
  // العدد من القائمة التي نشرتها اللجنة إن وُجدت
  const n = counted(r.failed.length || failed.length, NOUN.subject)
  const lines: Record<string, string> = {
    pass: r.rank === 1 ? 'مبارك، الأول على المرحلة' : r.rank ? `مبارك، من الأوائل: الترتيب ${r.rank} على المرحلة` : 'مبارك النجاح في كل المواد',
    pass_r2: r.rank ? `مبارك، من الأوائل: الترتيب ${r.rank} على المرحلة` : 'مبارك النجاح في الدور الثاني',
    pass_carry: r.scope === 0 ? `مبارك الانتقال إلى ${stageLabel(rec.stage + 1)}` : 'مبارك النجاح في بقية المواد',
    carry: `بقيت ${n} للدور الثاني`,
    fail: r.scope === 0 ? `لم تُجتز ${n} هذا العام` : `لم تُجتز ${n} في هذا الفصل`,
    withdrawn: 'لا نتيجة لهذا العام',
    postponed: 'لا نتيجة لهذا العام',
  }
  return {
    tone,
    passed: isPassing(r.status),
    word: tone === 'open' ? r.statusText : word,
    qualifier: tone === 'open' || !rest.length ? null : rest.join(' '),
    line: lines[r.status] ?? 'تكتمل النتيجة بعد اعتماد كل المواد',
    grade: r.overallLabel,
    round: r.round,
    units: counted(r.units, NOUN.unit),
    failedTitle: r.status === 'pass_carry' ? 'المواد المحملة' : r.status === 'carry' ? 'مواد الدور الثاني' : 'مواد لم تُجتز',
    failed,
    // ما تنص عليه قواعد النظام وحده؛ ولا خطوة مخترعة للراسب
    next: r.status === 'pass_carry' ? 'يُؤدّى امتحانها في العام الدراسي اللاحق.' : r.status === 'carry' ? 'يُؤدّى امتحانها في الدور الثاني.' : r.status === 'fail' ? 'للاستفسار عن الخطوة التالية: مقرر القسم.' : null,
    sections: r.sections.map((s) => ({ term: s.term, title: TERM_TEXT[s.term], label: s.label, rows: s.rows.filter((x) => x.tone !== 'fail' && x.tone !== 'carry') })),
  }
}

/** ما يُضاف تحت اسم المادة إن كان غير «ناجح» المعتادة، فلا تتكرر الكلمة لكل مادة */
export function rowNote(r: ResultRow): string | null {
  const m = /^ناجح (.+)$/.exec(r.note)
  if (!m) return null
  return { '(د2)': 'في الدور الثاني', '(تحميل)': 'كانت محملة', بقرار: 'بقرار' }[m[1]] ?? m[1]
}

export interface CourseworkView {
  headline: string
  meta: string | null
  recorded: CourseworkSnapshot['subjects']
  waiting: CourseworkSnapshot['subjects']
}
/** السعي: المرصودة أولاً، ثم ما بانتظار الرصد. المجموع بعد اكتمال المواد وحده */
export function courseworkView(s: CourseworkSnapshot): CourseworkView {
  const sum = courseworkSummary(s)
  const done = courseworkComplete(sum)
  return {
    headline: done ? 'رُصدت كل المواد' : recordedText(sum),
    meta: done ? `المجموع ${fmtNum(sum.sum)} من ${fmtNum(sum.max)}` : null,
    recorded: s.subjects.filter((x) => x.cw != null),
    waiting: s.subjects.filter((x) => x.cw == null),
  }
}
