// البيانات التي تعيدها دوال بوابة الطالب (portal_login / portal_me) في قاعدة بيانات نظام اللجنة الامتحانية.
// الطالب لا يستلم أي درجة امتحان: السعي كمجموع لكل مادة، والنتيجة بالتقديرات والحالة فقط.

export type Term = 1 | 2
/** 0 = النتيجة السنوية */
export type Scope = 0 | 1 | 2
export type Shift = 'morning' | 'evening'
export type Tone = 'ok' | 'carry' | 'fail' | 'muted'

export interface CourseworkSnapshot {
  v: 1
  subjects: { name: string; units: number | null; cw: number | null; max: number }[]
}

export interface ResultRow {
  name: string
  units: number | null
  label: string
  note: string
  tone: Tone
}

export interface ResultSnapshot {
  v: 1
  scope: Scope
  sections: { term: Term; label: string | null; units: number; rows: ResultRow[] }[]
  overallLabel: string | null
  units: number
  /** pass | pass_r2 | pass_carry | carry | fail | undecided | incomplete | none | withdrawn | postponed */
  status: string
  statusText: string
  failedTitle: string
  failed: string[]
  round: string
  rank: number | null
}

export type Item =
  | { term: Term; kind: 'coursework'; published_at: string; data: CourseworkSnapshot }
  | { term: Scope; kind: 'results'; published_at: string; data: ResultSnapshot }

export interface StudentRecord {
  student_id: string
  full_name: string
  /** مثل 2026-2027 */
  year: string
  department: string
  department_id: string
  stage: number
  shift: Shift
  status: 'active' | 'withdrawn' | 'postponed'
  /** رمز التحقق من النتيجة (لا يُرسل عندما تكون النتيجة محجوبة) */
  verify_code: string | null
  /** النتيجة محجوبة مؤقتاً بقرار من اللجنة الامتحانية: لا تصل النتائج إلى الجهاز، ويبقى السعي */
  withheld?: boolean
  /** ملاحظة اللجنة للطالب عند الحجب */
  withheld_note?: string | null
  items: Item[]
}

/** التاريخ «2027-01-02» والوقت «09:00» كما كتبتهما اللجنة، بتوقيت الكلية */
export interface When {
  d: string
  t?: string | null
}
export interface ExamRow {
  stage: number
  name: string
  place?: string | null
  /** موعده قبل أن يتغيّر */
  was?: When | null
  /** مواد يحملها هذا الطالب يذكرها هذا السطر باسمها، من مرحلة سابقة (تعلّمها قاعدة البيانات) */
  carried?: string[]
}
/** مادة محملة كما أُعلنت في نتيجته السنوية السابقة */
export interface Carried {
  name: string
  term: Term
  /** المرحلة التي حُمّلت فيها */
  stage: number
  year: string
}
/** امتحانات قسم الطالب في تاريخ ووقت واحد. وللموعد عنصر واحد بلا صفوف */
export interface Session extends When {
  shift?: Shift | null
  place?: string | null
  /** أُجّلت امتحاناته إلى إشعار آخر */
  off?: boolean
  rows?: ExamRow[]
}

export interface Announcement {
  id: string
  title: string
  body: string
  level: 'info' | 'important' | 'urgent'
  pinned: boolean
  created_at: string
  created_by_name: string | null
  department: string | null
  /** ما يلي غير موجود قبل تحديث قاعدة بيانات اللجنة إلى الإصدار 21 */
  kind?: 'general' | 'event' | 'exams'
  schedule?: Session[] | null
  link_url?: string | null
  link_label?: string | null
  /** يزيد حين تنبّه اللجنة إلى تعديل: يعود الإعلان جديداً */
  revision?: number
  revised_at?: string | null
  /** فتحه الطالب بنسخته هذه، على أي جهاز */
  seen?: boolean
}

export type AppealStatus = 'pending' | 'reviewing' | 'accepted' | 'rejected'
export type AppealKind = 'coursework' | 'results'

/** طلب إعادة النظر في درجة مادة (اعتراض) يقدّمه الطالب وترد عليه اللجنة الامتحانية */
export interface Appeal {
  id: string
  student_id: string
  term: Scope
  kind: AppealKind
  subject_name: string
  reason: string
  status: AppealStatus
  /** رد اللجنة الامتحانية */
  response: string | null
  created_at: string
  handled_at: string | null
}

export interface NewAppeal {
  student_id: string
  term: Scope
  kind: AppealKind
  subject: string
  reason: string
}

export interface PortalData {
  account: { login_id: string; code_changed: boolean }
  college: { university_name: string; college_name: string }
  notice: string | null
  exam_url: string | null
  records: StudentRecord[]
  announcements: Announcement[]
  /** المواد المحملة التي لم يُعلن اجتيازها. غير موجودة قبل الإصدار 23 من قاعدة البيانات */
  carried?: Carried[]
  /** باب طلبات إعادة النظر مفتوح من اللجنة الامتحانية */
  appeals_open?: boolean
  /** ملاحظة اللجنة حول طلبات إعادة النظر (المدة، الشروط) */
  appeals_note?: string | null
  /** طلبات الطالب (الأحدث أولاً) */
  appeals?: Appeal[]
  /** مفتاح إشعارات الهاتف. فارغ: لم تُفتح لهذا الطالب */
  push_key?: string | null
  server_time: string
}

export type ApiResult<T = unknown> = ({ ok: true } & T) | { ok: false; code: 'invalid' | 'locked' | 'closed' | 'session' | 'weak' | 'duplicate' | 'network' | 'server'; error: string }
