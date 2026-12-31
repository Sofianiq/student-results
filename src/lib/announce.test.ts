import { describe, expect, it } from 'vitest'
import { bodyBlocks, carriedOf, collegeNow, examKey, examsOf, examsText, icsOf, inlineParts, isPast, nextExam, postponed, relDay, setClock, shareText, timeText, upcoming } from './announce'
import { annKey } from './format'
import { seenOnFirstVisit } from './logic'
import type { Announcement, PortalData, Session, StudentRecord } from './types'
import { freshOf, homeAnnouncements, newsOf } from './view'

const plain = (s: string | null | undefined) => (s ?? '').replace(/\u2060/g, '').replace(/\u00a0/g, ' ')
const now = new Date('2027-01-01T07:00:00Z') // 10:00 صباحاً في الكلية، الجمعة
const ann = (id: string, o: Partial<Announcement> = {}): Announcement => ({ id, title: `إعلان ${id}`, body: '', level: 'info', pinned: false, created_at: '2026-12-31T09:00:00Z', created_by_name: null, department: null, kind: 'general', schedule: null, revision: 1, seen: false, ...o })
const rec = (o: Partial<StudentRecord> = {}): StudentRecord => ({ student_id: 's', full_name: 'طالب', year: '2026-2027', department: 'تقنيات التخدير', department_id: 'd', stage: 3, shift: 'morning', status: 'active', verify_code: null, items: [], ...o })
const data = (announcements: Announcement[], o: Partial<PortalData> = {}): PortalData => ({ account: { login_id: '1', code_changed: true }, college: { university_name: '', college_name: '' }, notice: null, exam_url: null, records: [rec()], announcements, server_time: now.toISOString(), ...o })
const SCHEDULE: Session[] = [
  { d: '2027-01-02', t: '09:00', rows: [{ stage: 3, name: 'باطنية', place: 'قاعة 2' }, { stage: 2, name: 'أدوية' }] },
  { d: '2027-01-04', t: '09:00', shift: 'morning', rows: [{ stage: 3, name: 'جراحة' }] },
  { d: '2027-01-04', t: '14:00', shift: 'evening', rows: [{ stage: 3, name: 'جراحة' }] },
  { d: '2027-01-06', t: '09:00', place: 'القاعة الكبرى', rows: [{ stage: 3, name: 'تخدير سريري 1' }, { stage: 1, name: 'كيمياء' }] },
]
const exams = (o: Partial<Announcement> = {}) => ann('x', { title: 'جدول الامتحانات', kind: 'exams', schedule: SCHEDULE, ...o })
const none = new Set<string>()

describe('امتحانات الطالب من الجدول المنشور', () => {
  it('امتحانات مرحلته ودراسته وحدها، بالترتيب، ومراحل قسمه الأخرى على حدة', () => {
    const e = examsOf(data([exams()]))
    expect(e.mine.map((x) => [x.d, x.t, x.name, x.place])).toEqual([['2027-01-02', '09:00', 'باطنية', 'قاعة 2'], ['2027-01-04', '09:00', 'جراحة', null], ['2027-01-06', '09:00', 'تخدير سريري 1', 'القاعة الكبرى']])
    expect(e.others.map((s) => [s.stage, s.exams.map((x) => x.name)])).toEqual([[1, ['كيمياء']], [2, ['أدوية']]])
    expect(examsOf(data([exams()], { records: [rec({ shift: 'evening' })] })).mine.map((x) => x.t)).toEqual(['09:00', '14:00', '09:00'])
    // المؤجل والمنسحب لا امتحان لهما هذا العام؛ وإعلان بلا جدول، أو من قاعدة بيانات أقدم، لا يضيف شيئاً
    expect(examsOf(data([exams()], { records: [rec({ status: 'postponed' })] })).mine).toEqual([])
    expect(examsOf(data([ann('a', { kind: undefined, schedule: undefined }), ann('b', { kind: 'exams', schedule: null })])).mine).toEqual([])
  })

  it('جدولان منشوران: قائمة واحدة، والامتحان المكرر مرة واحدة', () => {
    const day: Session[] = [{ d: '2027-01-02', t: '09:00', rows: [{ stage: 3, name: 'باطنية', place: 'قاعة 2' }] }, { d: '2027-01-08', rows: [{ stage: 3, name: 'حاسوب' }] }]
    expect(examsOf(data([ann('y', { kind: 'exams', schedule: day }), exams()])).mine.map((x) => x.name)).toEqual(['باطنية', 'جراحة', 'تخدير سريري 1', 'حاسوب'])
  })

  it('هاتف ساعته خاطئة: اليوم من وقت الخادم حين وصلت البيانات', () => {
    const device = new Date(Date.now() - 3 * 86400_000) // متأخر ثلاثة أيام
    setClock(new Date().toISOString(), device)
    expect(collegeNow().d).toBe(collegeNow(new Date(Date.now() + 3 * 86400_000)).d)
    // فرق بسيط أو وقت غير صالح: ساعة الهاتف
    setClock(new Date(Date.now() + 30_000).toISOString(), new Date())
    expect(collegeNow()).toEqual(collegeNow(new Date()))
    setClock('', new Date())
    expect(collegeNow()).toEqual(collegeNow(new Date()))
  })

  it('القادم: يبقى امتحان اليوم ثلاث ساعات بعد بدايته، ثم الذي يليه، ثم لا شيء', () => {
    const { mine } = examsOf(data([exams()]))
    const at = (iso: string) => nextExam(mine, collegeNow(new Date(iso)))?.name ?? null
    expect([at('2027-01-01T07:00:00Z'), at('2027-01-02T08:59:00Z'), at('2027-01-02T09:00:00Z'), at('2027-01-04T10:00:00Z'), at('2027-01-06T09:00:00Z')]).toEqual(['باطنية', 'باطنية', 'جراحة', 'تخدير سريري 1', null])
    // بلا وقت: اليوم كله
    expect([isPast({ d: '2027-01-02' }, { d: '2027-01-02', t: '23:59' }), isPast({ d: '2027-01-02' }, { d: '2027-01-03', t: '00:00' })]).toEqual([false, true])
  })

  it('المؤجل إلى إشعار آخر ليس الامتحان القادم، ولا ينتهي بمرور يومه، ولا يدخل التقويم', () => {
    const off = exams({ schedule: [{ ...SCHEDULE[0], off: true }, ...SCHEDULE.slice(1)] })
    const { mine } = examsOf(data([off]))
    expect(mine.map((x) => [x.name, x.off])).toEqual([['باطنية', true], ['جراحة', false], ['تخدير سريري 1', false]])
    expect(nextExam(mine, collegeNow(now))?.name).toBe('جراحة')
    expect(postponed(mine).map((x) => x.name)).toEqual(['باطنية'])
    expect(upcoming(mine, collegeNow(new Date('2027-02-01T00:00:00Z')))).toEqual([])
  })

  it('الموعد بتوقيت الكلية مهما كان توقيت الهاتف', () => {
    expect(collegeNow(new Date('2027-01-01T21:30:00Z'))).toEqual({ d: '2027-01-02', t: '00:30' })
    expect(['2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04', '2027-01-08', '2027-01-14', '2027-01-15', '2026-12-31', '2026-12-20'].map((d) => plain(relDay(d, '2027-01-01')))).toEqual(['اليوم', 'غداً', 'بعد غد', 'بعد 3 أيام', 'بعد أسبوع', 'بعد 13 يوماً', '', 'أمس', ''])
    expect(['09:00', '12:30', '14:00', '15:05'].map((t) => plain(timeText(t)))).toEqual(['9:00 صباحاً', '12:30 ظهراً', '2:00 ظهراً', '3:05 مساءً'])
  })
})

describe('امتحان المادة المحملة', () => {
  // قاعدة البيانات تعلّم السطر الذي يذكر المادة باسمها ومرحلتها؛ والتطبيق لا يطابق الأسماء بنفسه
  const schedule: Session[] = [
    { d: '2027-01-02', t: '09:00', rows: [{ stage: 3, name: 'باطنية' }] },
    { d: '2027-01-03', t: '09:00', rows: [{ stage: 2, name: 'اللغة العربية + جرائم حزب البعث', carried: ['جرائم حزب البعث'] }] },
    { d: '2027-01-05', t: '09:00', rows: [{ stage: 3, name: 'جراحة' }, { stage: 2, name: 'أدوية' }] },
  ]
  const crimes = { name: 'جرائم حزب البعث', term: 1 as const, stage: 2, year: '2025-2026' }
  const table = (o: Partial<Announcement> = {}) => ann('x', { kind: 'exams', schedule, ...o })
  const at = (iso: string) => collegeNow(new Date(iso))

  it('بين امتحانات صفه بترتيب موعده، ومعه مرحلته، وبقية مرحلتها على حدة', () => {
    const e = examsOf(data([table()], { carried: [crimes] }))
    expect(e.mine.map((x) => [x.name, x.carried])).toEqual([['باطنية', null], ['اللغة العربية + جرائم حزب البعث', 2], ['جراحة', null]])
    expect(e.others.map((s) => [s.stage, s.exams.length])).toEqual([[2, 2]])
    // المؤجلة دراسته لا امتحان له، ولا في مادة محملة
    expect(examsOf(data([table()], { carried: [crimes], records: [rec({ status: 'postponed' })] })).mine).toEqual([])
  })

  it('هو القادم في القوس إن كان أقرب، ويُقال إنه لمادة محملة ومن أي مرحلة', () => {
    const d = data([table()], { carried: [crimes] })
    const seen = new Set(['ann:x'])
    const n = newsOf(d, seen, freshOf(d, seen), new Date('2027-01-02T10:00:00Z'))
    expect(n).toMatchObject({ kind: 'exam', eyebrow: 'امتحان الغد', headline: 'اللغة العربية + جرائم حزب البعث' })
    expect(plain(n.meta)).toBe('مادة محملة من المرحلة الثانية')
    expect(newsOf(d, seen, freshOf(d, seen), new Date('2027-01-03T10:00:00Z'))).toMatchObject({ headline: 'جراحة', meta: null })
  })

  it('ما لم يذكره الجدول باسمه لا يُخمَّن موعده: يُعرض اسمه، ومعه امتحانات مرحلته', () => {
    const anatomy = { name: 'التشريح 1', term: 1 as const, stage: 2, year: '2025-2026' }
    const chemistry = { name: 'الكيمياء', term: 2 as const, stage: 1, year: '2024-2025' }
    const d = data([table()], { carried: [chemistry, anatomy, crimes] })
    expect(carriedOf(d, at('2027-01-02T07:00:00Z')).map((c) => [c.name, c.exam?.d ?? null, c.rest.map((e) => e.name)])).toEqual([['الكيمياء', null, []], ['التشريح 1', null, ['اللغة العربية + جرائم حزب البعث', 'أدوية']], ['جرائم حزب البعث', '2027-01-03', ['اللغة العربية + جرائم حزب البعث', 'أدوية']]])
    // انتهت امتحانات مرحلتها كلها: لا يُحال إليها
    expect(carriedOf(d, at('2027-01-09T07:00:00Z')).flatMap((c) => c.rest)).toEqual([])
    // قاعدة بيانات أقدم لا ترسل المواد المحملة
    expect(carriedOf(data([table()]), at('2027-01-02T07:00:00Z'))).toEqual([])
  })

  it('للمادة امتحانان في جدولين: القادم منهما، وإلا فآخرهما', () => {
    const second = ann('y', { kind: 'exams', schedule: [{ d: '2027-02-10', t: '09:00', rows: [{ stage: 2, name: 'جرائم حزب البعث', carried: ['جرائم حزب البعث'] }] }] })
    const d = data([table(), second], { carried: [crimes] })
    expect(['2027-01-02T07:00:00Z', '2027-01-20T07:00:00Z', '2027-03-01T07:00:00Z'].map((x) => carriedOf(d, at(x))[0].exam?.d)).toEqual(['2027-01-03', '2027-02-10', '2027-02-10'])
  })

  it('مادة بالاسم نفسه في الموعد نفسه لصفه ولمرحلة سابقة: امتحانان، والنص المشارك يميزهما', () => {
    const both = ann('z', { kind: 'exams', schedule: [{ d: '2027-01-04', t: '09:00', rows: [{ stage: 3, name: 'الحاسوب' }, { stage: 2, name: 'الحاسوب', carried: ['الحاسوب'] }] }] })
    const { mine } = examsOf(data([both], { carried: [{ ...crimes, name: 'الحاسوب' }] }))
    expect(new Set(mine.map(examKey)).size).toBe(2)
    expect(plain(examsText(mine, rec())).split('\n').slice(1)).toEqual(['• الاثنين 4 كانون الثاني 2027، 9:00 صباحاً: الحاسوب', '• الاثنين 4 كانون الثاني 2027، 9:00 صباحاً: الحاسوب (محملة من المرحلة الثانية)'])
  })
})

describe('ما يقوله القوس عن الإعلانات والامتحانات', () => {
  const news = (d: PortalData, seen = none, at = now) => newsOf(d, seen, freshOf(d, seen), at)
  it('الامتحان القادم: مادته ويومه وساعته ومكانه', () => {
    const n = news(data([exams()]), new Set(['ann:x']))
    expect(n).toMatchObject({ kind: 'exam', eyebrow: 'امتحان الغد', headline: 'باطنية', action: 'جدول الامتحانات', fresh: null })
    expect(n.facts!.map((f) => plain(f.join(': ')))).toEqual(['السبت: 2 كانون الثاني', 'الساعة: 9:00 صباحاً', 'المكان: قاعة 2'])
    const later = news(data([exams()]), new Set(['ann:x']), new Date('2027-01-02T10:00:00Z'))
    expect(later).toMatchObject({ eyebrow: 'الامتحان القادم', headline: 'جراحة' })
    expect(later.facts!.map((f) => plain(f.join(': ')))).toEqual(['الموعد: بعد غد', 'الاثنين: 4 كانون الثاني', 'الساعة: 9:00 صباحاً'])
    expect(news(data([exams()]), new Set(['ann:x']), new Date('2027-01-02T06:00:00Z')).eyebrow).toBe('امتحان اليوم')
    // بعد آخر امتحان يعود القوس إلى ما كان
    expect(news(data([exams()]), new Set(['ann:x']), new Date('2027-01-09T06:00:00Z')).kind).toBe('none')
  })

  it('جدول جديد أو معدّل: تُضاء البوابة ويُذكر الموعد السابق', () => {
    expect(news(data([exams()])).fresh).toBe('new')
    const moved = exams({ revision: 2, schedule: [{ d: '2027-01-03', t: '11:00', rows: [{ stage: 3, name: 'باطنية', was: { d: '2027-01-02', t: '09:00' } }] }] })
    const n = news(data([moved]), new Set(['ann:x']))
    expect(n).toMatchObject({ kind: 'exam', fresh: 'edited' })
    expect(plain(n.warn)).toBe('تغيّر الموعد: كان السبت 2 كانون الثاني، 9:00 صباحاً')
    expect(news(data([moved]), new Set(['ann:x', 'ann:x:2'])).fresh).toBeNull()
  })

  it('تأجيل الامتحان الأقرب إلى إشعار آخر أول ما يراه الطالب، ثم امتحانه التالي', () => {
    const off = exams({ revision: 2, schedule: [{ ...SCHEDULE[0], off: true }, ...SCHEDULE.slice(1)] })
    const n = news(data([off]), new Set(['ann:x']))
    expect(n).toMatchObject({ kind: 'exam', eyebrow: 'أُجّل إلى إشعار آخر', headline: 'باطنية', fresh: 'edited' })
    expect(n.facts).toBeUndefined()
    expect(plain(n.meta)).toBe('كان السبت 2 كانون الثاني، 9:00 صباحاً. يُعلن الموعد الجديد هنا')
    expect(news(data([off]), new Set(['ann:x', 'ann:x:2']))).toMatchObject({ eyebrow: 'الامتحان القادم', headline: 'جراحة' })
    // أُجّل الجدول كله: يبقى هو الخبر
    const all = exams({ schedule: SCHEDULE.map((s) => ({ ...s, off: true })) })
    expect(news(data([all]), new Set(['ann:x']))).toMatchObject({ kind: 'exam', eyebrow: 'أُجّل إلى إشعار آخر', headline: 'باطنية' })
    expect(homeAnnouncements(data([all]), now)).toEqual([])
    // ولا يحجب خبراً جديداً بعد أن رآه
    expect(news(data([all, ann('i')]), new Set(['ann:x'])).id).toBe('i')
  })

  it('العاجل يتقدم على كل شيء حتى يُفتح، ثم المهم، ثم العادي، ثم الامتحان', () => {
    const d = data([exams(), ann('i'), ann('m', { level: 'important' }), ann('u', { level: 'urgent' })])
    const seen = new Set(['ann:x'])
    // امتحان الغد يسبق إعلاناً غير عاجل
    expect(news(d, seen)).toMatchObject({ kind: 'announcement', id: 'u', eyebrow: 'إعلان عاجل', action: 'قراءة الإعلان' })
    expect(news(d, new Set([...seen, 'ann:u'])).kind).toBe('exam')
    const far = new Date('2026-12-28T07:00:00Z')
    expect(news(d, new Set([...seen, 'ann:u']), far)).toMatchObject({ kind: 'announcement', id: 'm', eyebrow: 'إعلان مهم' })
    expect(news(d, new Set([...seen, 'ann:u', 'ann:m']), far)).toMatchObject({ id: 'i', eyebrow: 'إعلان جديد' })
    expect(news(d, new Set([...seen, 'ann:u', 'ann:m', 'ann:i']), far).kind).toBe('exam')
    // جدول عاجل لا يخص مرحلته يُقرأ كإعلان
    expect(news(data([ann('z', { kind: 'exams', level: 'urgent', schedule: [{ d: '2027-01-02', rows: [{ stage: 1, name: 'س' }] }] })])).id).toBe('z')
  })

  it('نتيجة لم تُفتح والحجب يتقدمان على الامتحان والإعلان غير العاجل', () => {
    const item = { term: 1 as const, kind: 'results' as const, published_at: '2026-12-31T00:00:00Z', data: { v: 1 as const, scope: 1 as const, sections: [], overallLabel: null, units: 0, status: 'pass', statusText: 'ناجح', failedTitle: '', failed: [], round: '', rank: null } }
    expect(news(data([exams(), ann('m', { level: 'important' })], { records: [rec({ items: [item] })] })).kind).toBe('result')
    expect(news(data([exams(), ann('u', { level: 'urgent' })], { records: [rec({ items: [item] })] })).id).toBe('u')
    expect(news(data([exams()], { records: [rec({ withheld: true })] })).kind).toBe('withheld')
  })

  it('المقروء على جهاز آخر ليس جديداً، والنسخة المعدّلة جديدة', () => {
    const d = data([ann('a', { seen: true }), ann('b', { revision: 3 }), ann('c')])
    expect(freshOf(d, new Set(['ann:b', 'ann:c'])).announcements.map((a) => a.id)).toEqual(['b'])
    expect(annKey({ id: 'b', revision: 3 })).toBe('ann:b:3')
    // أول دخول على الهاتف: ما مضى عليه أكثر من شهر ليس جديداً، إلا إن عُدّل حديثاً
    expect(seenOnFirstVisit(data([ann('old', { created_at: '2026-11-01T00:00:00Z' }), ann('new'), ann('rev', { created_at: '2026-11-01T00:00:00Z', revision: 2, revised_at: '2026-12-30T00:00:00Z' })]))).toEqual(['ann:old'])
  })

  it('في الرئيسية: الجدول المعروض فوقها لا يتكرر في الإعلانات، وجدول لا امتحان فيه للمرحلة يبقى إعلاناً', () => {
    const other = ann('z', { kind: 'exams', schedule: [{ d: '2027-01-02', rows: [{ stage: 1, name: 'س' }] }] })
    expect(homeAnnouncements(data([exams(), other, ann('a')]), now).map((a) => a.id)).toEqual(['z', 'a'])
    expect(homeAnnouncements(data([exams()]), new Date('2027-01-09T06:00:00Z')).map((a) => a.id)).toEqual(['x'])
  })
})

describe('نص الإعلان والتقويم والمشاركة', () => {
  it('العنوان والقائمة والفقرة من النص العادي', () => {
    expect(bodyBlocks('مقدمة قصيرة.\nسطر ثانٍ\n\nالمستمسكات المطلوبة\n• هوية الطالب\n- صورتان\n\nالتعليمات:\n1- الحضور مبكراً\n2) إغلاق الهاتف\nمع التوفيق')).toEqual([
      { kind: 'p', text: 'مقدمة قصيرة.\nسطر ثانٍ' },
      { kind: 'h', text: 'المستمسكات المطلوبة' },
      { kind: 'ul', items: ['هوية الطالب', 'صورتان'] },
      { kind: 'h', text: 'التعليمات' },
      { kind: 'ol', items: ['الحضور مبكراً', 'إغلاق الهاتف'] },
      { kind: 'p', text: 'مع التوفيق' },
    ])
    expect(bodyBlocks('  \n ')).toEqual([])
    // جملة طويلة قبل قائمة تبقى فقرة، وتاريخ في أول السطر ليس ترقيماً
    expect(bodyBlocks('يرجى من جميع الطلبة الذين لم يستلموا هوياتهم مراجعة شعبة التسجيل ومعهم ما يأتي:\n• هوية')[0].kind).toBe('p')
    expect(bodyBlocks('2/1/2027 موعد الامتحان\n10.30 صباحاً')).toEqual([{ kind: 'p', text: '2/1/2027 موعد الامتحان\n10.30 صباحاً' }])
  })

  it('الرابط ورقم الهاتف يُضغطان، وما عداهما نص', () => {
    expect(inlineParts('سجّل في https://example.com/a?b=1، أو اتصل 07701234567.')).toEqual([{ text: 'سجّل في ' }, { text: 'example.com/a?b=1', href: 'https://example.com/a?b=1' }, { text: '، أو اتصل ' }, { text: '07701234567', href: 'tel:07701234567' }, { text: '.' }])
    expect(inlineParts('javascript:alert(1) <b>س</b>')).toEqual([{ text: 'javascript:alert(1) <b>س</b>' }])
  })

  it('ملف التقويم: الوقت عالمي، وتذكير قبل يوم، ومعرّف ثابت فلا يتكرر عند إعادة الإضافة', () => {
    const e = examsOf(data([exams()])).mine
    const ics = icsOf(e.map((x) => ({ ...x, title: `امتحان ${x.name}` })), new Date('2027-01-01T00:00:00Z'))
    expect(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true)
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(3)
    expect(ics).toContain('DTSTART:20270102T060000Z')
    expect(ics).toContain('SUMMARY:امتحان باطنية')
    expect(ics).toContain('LOCATION:قاعة 2')
    expect(ics).toContain('TRIGGER:-P1D')
    expect(icsOf([{ d: '2027-01-02', title: 'س، ص; ع\nف' }], now)).toMatch(/DTSTART;VALUE=DATE:20270102\r\n[\s\S]*SUMMARY:س، ص\\; ع\\nف/)
    const uid = (s: string) => [...s.matchAll(/UID:(.+)/g)].map((m) => m[1].trim())
    expect(uid(ics)).toEqual(uid(icsOf(e.map((x) => ({ ...x, title: `امتحان ${x.name}` })), now)))
    expect(new Set(uid(ics)).size).toBe(3)
    // لا سطر أطول من 75 بايت
    for (const l of icsOf([{ d: '2027-01-02', title: 'م'.repeat(120) }], now).split('\r\n')) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75)
  })

  it('نص المشاركة: العنوان والموعد والنص والرابط', () => {
    expect(plain(shareText(ann('e', { title: 'محاضرة', body: 'للجميع', kind: 'event', schedule: [{ d: '2027-01-10', t: '10:00', place: 'القاعة الكبرى' }], link_url: 'https://example.com' })))).toBe('محاضرة\nالأحد 10 كانون الثاني 2027، 10:00 صباحاً\nالمكان: القاعة الكبرى\n\nللجميع\n\nhttps://example.com')
  })
})
