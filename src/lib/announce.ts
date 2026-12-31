// الإعلانات والمواعيد وجدول الامتحانات كما نشرتها اللجنة: ما يخص الطالب منها، ومتى. دوال خالصة، ولا يُستنتج ما لم يُنشر.
// التاريخ والوقت نص بتوقيت الكلية، فلا يغيّرهما توقيت الهاتف.
import { NOUN, counted, stageLabel } from './format'
import type { Announcement, Carried, PortalData, Session, When } from './types'

const NB = '\u00a0'
const MONTHS = ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول']
const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
const utc = (d: string) => new Date(`${d}T00:00:00Z`)

// ساعة الهاتف قد تكون خاطئة، و«امتحان الغد» لا يحتمل ذلك: يُحفظ فرقها عن وقت الخادم حين وصلت البيانات
let drift = 0
export function setClock(serverTime: string, receivedAt: string | Date) {
  const d = Date.parse(serverTime) - new Date(receivedAt).getTime()
  drift = Math.abs(d) > 120_000 ? d : 0
}
export const clock = () => new Date(Date.now() + drift)

const COLLEGE = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Baghdad', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
/** اليوم والساعة في الكلية (بغداد) */
export function collegeNow(now = clock()): { d: string; t: string } {
  const p = Object.fromEntries(COLLEGE.formatToParts(now).map((x) => [x.type, x.value]))
  return { d: `${p.year}-${p.month}-${p.day}`, t: `${p.hour}:${p.minute}` }
}
const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3))

export const dayName = (d: string) => DAYS[utc(d).getUTCDay()]
export const dateText = (d: string) => `${Number(d.slice(8))}${NB}${MONTHS[Number(d.slice(5, 7)) - 1].replace(' ', NB)}`
/** «9:00 صباحاً»، «12:30 ظهراً»، «3:05 مساءً» */
export function timeText(t: string): string {
  const h = Number(t.slice(0, 2))
  return `${h % 12 || 12}:${t.slice(3)}${NB}${h < 12 ? 'صباحاً' : h < 15 ? 'ظهراً' : 'مساءً'}`
}
export const whenText = (w: When) => `${dayName(w.d)} ${dateText(w.d)}${w.t ? `، ${timeText(w.t)}` : ''}`

/** «اليوم»، «غداً»، «بعد 3 أيام». لما بعد أسبوعين، ولما مضى قبل أمس: التاريخ وحده يكفي */
export function relDay(d: string, today: string): string | null {
  const n = Math.round((utc(d).getTime() - utc(today).getTime()) / 86400_000)
  if (n === -1) return 'أمس'
  if (n < 0 || n >= 14) return null
  return ['اليوم', 'غداً', `بعد${NB}غد`][n] ?? (n === 7 ? `بعد${NB}أسبوع` : `بعد${NB}${counted(n, NOUN.day)}`)
}

/** يبقى امتحان اليوم معروضاً ثلاث ساعات من بدايته: من يفتح التطبيق متأخراً لا يظن أن امتحانه التالي هو امتحان اليوم */
const DURING = 180
export const isPast = (w: When, now: { d: string; t: string }) => w.d < now.d || (w.d === now.d && !!w.t && minutes(now.t) - minutes(w.t) >= DURING)

// ---------- الامتحانات ----------
export interface Exam extends When {
  name: string
  place: string | null
  was: When | null
  /** أُجّل إلى إشعار آخر: لا موعد له حتى يُعلن */
  off: boolean
  /** الإعلان الذي ورد فيه */
  ann: Announcement
  /** امتحان مادة محملة: المرحلة التي هي منها، والمواد المقصودة في السطر */
  carried: number | null
  subjects: string[]
}
export interface StageExams {
  stage: number
  exams: Exam[]
}

/**
 * امتحانات الطالب من كل جدول منشور: مرحلته ودراسته في سجله الحالي، ومعها امتحان المادة المحملة الذي يذكرها الجدول باسمها.
 * وامتحانات بقية مراحل قسمه على حدة.
 */
export function examsOf(data: PortalData): { mine: Exam[]; others: StageExams[]; anns: Announcement[] } {
  const rec = data.records[0]
  const anns = data.announcements.filter((a) => a.kind === 'exams' && a.schedule?.length)
  const all = new Map<number, Map<string, Exam>>()
  const loads = new Map<string, Exam>()
  for (const ann of anns)
    for (const s of ann.schedule!) {
      if (s.shift && s.shift !== rec?.shift) continue
      for (const r of s.rows ?? []) {
        const of = all.get(r.stage) ?? new Map<string, Exam>()
        all.set(r.stage, of)
        const e: Exam = { d: s.d, t: s.t ?? null, name: r.name, place: r.place ?? s.place ?? null, was: r.was ?? null, off: !!s.off, ann, carried: null, subjects: [] }
        if (!of.has(examKey(e))) of.set(examKey(e), e)
        if (!r.carried?.length || r.stage === rec?.stage) continue
        const load = { ...e, carried: r.stage, subjects: r.carried }
        if (!loads.has(examKey(load))) loads.set(examKey(load), load)
      }
    }
  const order = (l: Exam[]) => l.sort((a, b) => a.d.localeCompare(b.d) || (a.t ?? '').localeCompare(b.t ?? ''))
  const list = (stage: number) => order([...(all.get(stage)?.values() ?? [])])
  const active = rec?.status === 'active'
  return { mine: active ? order([...list(rec.stage), ...loads.values()]) : [], others: [...all.keys()].filter((s) => !active || s !== rec.stage).sort((a, b) => a - b).map((stage) => ({ stage, exams: list(stage) })), anns }
}
export const upcoming = (exams: Exam[], now: { d: string; t: string }) => exams.filter((e) => !e.off && !isPast(e, now))
/** يعرف الامتحان في قائمتين */
export const examKey = (e: Pick<Exam, 'd' | 't' | 'name' | 'carried'>) => `${e.d}|${e.t ?? ''}|${e.name}|${e.carried ?? ''}`
export const postponed = (exams: Exam[]) => exams.filter((e) => e.off)
export const nextExam = (exams: Exam[], now: { d: string; t: string }): Exam | undefined => upcoming(exams, now)[0]

export interface CarriedSubject extends Carried {
  /** امتحانها إن ذكرها الجدول باسمها: القادم، وإلا فالمؤجل، وإلا فآخر ما كان */
  exam: Exam | null
  /** امتحانات مرحلتها التي لم تنتهِ في ما نُشر: قد تكون مادته بينها باسم آخر، كأن يكتب الجدول «الأدوية» وهي «الدوائيات 1» */
  rest: Exam[]
}
/** المواد المحملة وامتحاناتها. ما لم يذكره الجدول باسمه لا يُخمَّن موعده */
export function carriedOf(data: PortalData, now = collegeNow()): CarriedSubject[] {
  if (!data.carried?.length) return []
  const { mine, others } = examsOf(data)
  return data.carried.map((c) => {
    const own = mine.filter((e) => e.carried === c.stage && e.subjects.includes(c.name))
    const rest = others.find((s) => s.stage === c.stage)?.exams ?? []
    return { ...c, exam: upcoming(own, now)[0] ?? postponed(own)[0] ?? own.at(-1) ?? null, rest: [...upcoming(rest, now), ...postponed(rest)] }
  })
}
export const carriedText = (stage: number) => `مادة محملة من ${stageLabel(stage)}`

/** ما يُكتب تحت المادة أو العنوان: التسمية ثم القيمة */
export type Fact = [label: string, value: string]
export function factsOf(w: When & { place?: string | null }, today: string): Fact[] {
  const rel = relDay(w.d, today)
  return [
    ...(rel ? [['الموعد', rel] as Fact] : []),
    [dayName(w.d), dateText(w.d)],
    ...(w.t ? [['الساعة', timeText(w.t)] as Fact] : []),
    ...(w.place ? [['المكان', w.place] as Fact] : []),
  ]
}

/** موعد الإعلان: لإعلان من نوع «موعد» وحده */
export const eventOf = (a: Announcement): Session | null => (a.kind === 'event' ? (a.schedule?.[0] ?? null) : null)

// ---------- نص الإعلان ----------
export type BodyBlock = { kind: 'p' | 'h'; text: string } | { kind: 'ul' | 'ol'; items: string[] }
const BULLET = /^[•●▪◦‣∙·*✓✔►\-–—]\s*(?=\S)/u
const NUMBER = /^\(?\d{1,2}\s*[.)\-–]\s*(?=[^\d\s])/u
/** عناوين وقوائم وفقرات من النص العادي: سطر قصير تتبعه قائمة أو ينتهي بنقطتين عنوان، وما يبدأ بعلامة أو رقم قائمة */
export function bodyBlocks(text: string): BodyBlock[] {
  const lines = text.split(/\r?\n/).map((l) => l.trim())
  const kind = (l: string | undefined) => (!l ? null : NUMBER.test(l) ? 'ol' : BULLET.test(l) ? 'ul' : 'p')
  const out: BodyBlock[] = []
  let open = false
  lines.forEach((l, i) => {
    const k = kind(l)
    if (!k) return void (open = false)
    const last = out[out.length - 1]
    if (k !== 'p') {
      const item = l.replace(k === 'ol' ? NUMBER : BULLET, '')
      if (open && last?.kind === k) last.items.push(item)
      else out.push({ kind: k, items: [item] })
    } else {
      const next = lines[i + 1]
      const listed = kind(next) === 'ul' || kind(next) === 'ol'
      if (l.length <= 45 && !/[.،!؟]$/.test(l) && (listed || (/[:：]$/.test(l) && !!next))) {
        out.push({ kind: 'h', text: l.replace(/\s*[:：]$/, '') })
        open = false
        return
      }
      if (open && last?.kind === 'p') last.text += `\n${l}`
      else out.push({ kind: 'p', text: l })
    }
    open = true
  })
  return out
}

export interface Part {
  text: string
  href?: string
}
const LINK = /https?:\/\/[^\s<>"،؛]+|(?<!\d)(?:\+?964|0)7\d{2}[\s-]?\d{3}[\s-]?\d{4}(?!\d)/gu
/** الروابط وأرقام الهواتف في النص تُضغط، وما عداها يبقى نصاً كما كُتب */
export function inlineParts(text: string): Part[] {
  const out: Part[] = []
  let from = 0
  for (const m of text.matchAll(LINK)) {
    const url = m[0].startsWith('http')
    const hit = url ? m[0].replace(/[.,:;!?؟)»\]]+$/u, '') : m[0]
    if (m.index > from) out.push({ text: text.slice(from, m.index) })
    out.push(url ? { text: hit.replace(/^https?:\/\/(?:www\.)?/, '').replace(/\/$/, ''), href: hit } : { text: hit, href: `tel:${hit.replace(/[\s-]/g, '')}` })
    from = m.index + hit.length
  }
  if (from < text.length) out.push({ text: text.slice(from) })
  return out
}

// ---------- التقويم والمشاركة ----------
export interface CalendarItem extends When {
  title: string
  place?: string | null
  note?: string
  ann?: Pick<Announcement, 'id' | 'revision'>
}
const hash = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.codePointAt(0)!) >>> 0, 7).toString(36)
const stamp = (d: Date) => d.toISOString().replace(/[-:]|\.\d+/g, '')
/** ملف تقويم (iCalendar) يفتحه تقويم الهاتف: تذكير قبل يوم، ومعرّف ثابت فيُحدَّث الموعد ولا يتكرر */
export function icsOf(items: CalendarItem[], now = new Date()): string {
  const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
  const size = (s: string) => new TextEncoder().encode(s).length
  // السطر 75 بايت على الأكثر، وتتمته في سطر يبدأ بمسافة
  const fold = (l: string) => {
    const out: string[] = []
    let cur = ''
    for (const ch of l) {
      if (size(cur + ch) > 73) [out[out.length], cur] = [cur, '']
      cur += ch
    }
    return [...out, cur].join('\r\n ')
  }
  const used = new Map<string, number>()
  const events = items.flatMap((x) => {
    const base = `${x.ann?.id ?? 'n'}-${hash(x.title)}`
    const n = used.get(base) ?? 0
    used.set(base, n + 1)
    const start = x.t ? `DTSTART:${stamp(new Date(`${x.d}T${x.t}:00+03:00`))}` : `DTSTART;VALUE=DATE:${x.d.replace(/-/g, '')}`
    return [
      'BEGIN:VEVENT', `UID:${base}${n ? `-${n}` : ''}@student-portal`, `DTSTAMP:${stamp(now)}`, `SEQUENCE:${(x.ann?.revision ?? 1) - 1}`, start, `SUMMARY:${esc(x.title)}`,
      ...(x.place ? [`LOCATION:${esc(x.place)}`] : []), ...(x.note ? [`DESCRIPTION:${esc(x.note)}`] : []),
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(x.title)}`, 'TRIGGER:-P1D', 'END:VALARM', 'END:VEVENT',
    ]
  })
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//student-portal//AR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', ...events, 'END:VCALENDAR', ''].map(fold).join('\r\n')
}

const lineOf = (w: When) => `${dayName(w.d)} ${dateText(w.d)} ${w.d.slice(0, 4)}${w.t ? `، ${timeText(w.t)}` : ''}`
/** الإعلان نصاً لمشاركته */
export function shareText(a: Announcement): string {
  const e = eventOf(a)
  return [[a.title, e && lineOf(e), e?.place && `المكان: ${e.place}`].filter(Boolean).join('\n'), a.body.trim(), a.link_url].filter(Boolean).join('\n\n')
}
/** جدول الطالب نصاً لمشاركته */
export const examsText = (exams: Exam[], rec: { department: string; stage: number }) =>
  [`امتحانات ${rec.department}، ${stageLabel(rec.stage)}`, ...exams.map((e) => `• ${lineOf(e)}: ${e.name}${e.carried ? ` (محملة من ${stageLabel(e.carried)})` : ''}${e.off ? '، أُجّل إلى إشعار آخر' : e.place ? ` (${e.place})` : ''}`)].join('\n')
