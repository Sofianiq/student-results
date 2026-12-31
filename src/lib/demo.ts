// وضع تجريبي: بيانات وهمية بالكامل تُستخدم عندما لا تكون قاعدة البيانات مربوطة (للمعاينة والاختبار)
import { collegeNow } from './announce'
import type { Announcement, Carried, CourseworkSnapshot, PortalData, ResultRow, ResultSnapshot, StudentRecord } from './types'

export const DEMO_ACCOUNTS = [
  { login: '1234567', code: '12345678', hint: 'طالب ناجح' },
  { login: '7654321', code: '12345678', hint: 'طالب مكمل' },
  { login: '1112223', code: '12345678', hint: 'نتيجة محجوبة' },
  { login: '4444444', code: '12345678', hint: 'أربع مراحل' },
  { login: '5555555', code: '12345678', hint: 'نتيجة عام سابق' },
  { login: '6666666', code: '12345678', hint: 'ناجح بالتحميل' },
  { login: '8888888', code: '12345678', hint: 'راسب' },
  { login: '9999999', code: '12345678', hint: 'أيام الامتحانات' },
  { login: '2020202', code: '12345678', hint: 'محمل في أيام الامتحانات' },
]

const ok = (name: string, units: number, label: string, note = 'ناجح'): ResultRow => ({ name, units, label, note, tone: 'ok' })
const DAY = 86400_000
/** قبل n يوم، ثابت طوال اليوم: تاريخ النشر جزء من علامة «جديد»، فلو تغيّر مع كل تحديث لعادت العلامة بلا سبب */
const days = (n: number) => new Date((Math.floor(Date.now() / DAY) - n) * DAY).toISOString()

const cw1: CourseworkSnapshot = {
  v: 1,
  subjects: [
    { name: 'التشريح الشعاعي للرأس والأطراف العليا', units: 3, cw: 32, max: 40 },
    { name: 'الفيزياء الشعاعية', units: 3, cw: 36, max: 40 },
    { name: 'تقنيات التصوير الشعاعي', units: 3, cw: 28, max: 40 },
    { name: 'أجهزة الأشعة التقليدية', units: 3, cw: 34, max: 40 },
    { name: 'علم الأمراض', units: 2, cw: 30, max: 40 },
    { name: 'حقوق الإنسان والديمقراطية', units: 2, cw: 27, max: 30 },
    { name: 'اللغة الإنجليزية', units: 2, cw: null, max: 30 },
  ],
}

const passTerm1: ResultSnapshot = {
  v: 1,
  scope: 1,
  sections: [
    {
      term: 1,
      label: 'جيد جداً',
      units: 18,
      rows: [
        ok('التشريح الشعاعي للرأس والأطراف العليا', 3, 'جيد جداً'),
        ok('الفيزياء الشعاعية', 3, 'امتياز'),
        ok('تقنيات التصوير الشعاعي', 3, 'جيد'),
        ok('أجهزة الأشعة التقليدية', 3, 'جيد جداً'),
        ok('علم الأمراض', 2, 'جيد'),
        ok('حقوق الإنسان والديمقراطية', 2, 'امتياز'),
        ok('اللغة الإنجليزية', 2, 'جيد جداً'),
      ],
    },
  ],
  overallLabel: 'جيد جداً',
  units: 18,
  status: 'pass',
  statusText: 'ناجح',
  failedTitle: 'المواد المكمل فيها',
  failed: [],
  round: 'الأول',
  rank: 3,
}

const prevAnnual: ResultSnapshot = {
  v: 1,
  scope: 0,
  sections: [
    {
      term: 1,
      label: 'جيد',
      units: 14,
      rows: [ok('تشريح الهيكل العظمي', 3, 'جيد'), ok('الفيزياء العامة', 3, 'جيد جداً'), ok('الكيمياء العامة', 3, 'مقبول', 'ناجح بقرار'), ok('مبادئ الحاسوب', 2, 'امتياز'), ok('اللغة العربية', 3, 'جيد')],
    },
    {
      term: 2,
      label: 'جيد جداً',
      units: 13,
      rows: [ok('تشريح أجهزة الجسم', 3, 'جيد جداً'), ok('فيزياء الذرة', 3, 'جيد', 'ناجح (د2)'), ok('أسس التمريض', 4, 'جيد جداً'), ok('المصطلحات الطبية', 3, 'امتياز')],
    },
  ],
  overallLabel: 'جيد',
  units: 27,
  status: 'pass_r2',
  statusText: 'ناجح (الدور الثاني)',
  failedTitle: 'المواد المكمل فيها',
  failed: [],
  round: 'الأول والثاني',
  rank: null,
}

const carryTerm1: ResultSnapshot = {
  v: 1,
  scope: 1,
  sections: [
    {
      term: 1,
      label: 'متوسط',
      units: 18,
      rows: [
        ok('التشريح الشعاعي للرأس والأطراف العليا', 3, 'متوسط'),
        { name: 'الفيزياء الشعاعية', units: 3, label: 'ضعيف', note: 'مكمل', tone: 'carry' },
        ok('تقنيات التصوير الشعاعي', 3, 'جيد'),
        ok('أجهزة الأشعة التقليدية', 3, 'مقبول'),
        { name: 'علم الأمراض', units: 2, label: 'ضعيف', note: 'مكمل', tone: 'carry' },
        ok('حقوق الإنسان والديمقراطية', 2, 'جيد جداً'),
        ok('اللغة الإنجليزية', 2, 'متوسط'),
      ],
    },
  ],
  overallLabel: 'متوسط',
  units: 18,
  status: 'carry',
  statusText: 'مكمل',
  failedTitle: 'المواد المكمل فيها',
  failed: ['الفيزياء الشعاعية', 'علم الأمراض'],
  round: 'الأول',
  rank: null,
}

// نتيجة سنوية بعدد المواد الحقيقي للمرحلة الأولى (9 + 7)، بحالاتها الثلاث. التقدير العام للناجح وحده كما ينشره نظام اللجنة
const STAGE1: { term: 1 | 2; rows: [name: string, units: number, label: string][] }[] = [
  {
    term: 1,
    rows: [
      ['تشريح الهيكل العظمي', 3, 'جيد جداً'],
      ['الفيزياء العامة', 3, 'جيد'],
      ['علم الفسلجة العام', 3, 'جيد'],
      ['البايولوجي', 3, 'جيد جداً'],
      ['الكيمياء العامة', 3, 'متوسط'],
      ['مبادئ الحاسوب', 2, 'امتياز'],
      ['حقوق الإنسان والديمقراطية', 2, 'جيد جداً'],
      ['المصطلحات الطبية 1', 1, 'جيد'],
      ['اللغة العربية 1', 1, 'امتياز'],
    ],
  },
  {
    term: 2,
    rows: [
      ['تشريح أجهزة الجسم', 3, 'جيد'],
      ['فيزياء الذرة', 3, 'متوسط'],
      ['علم الفسلجة الوظيفي', 3, 'جيد جداً'],
      ['البايولوجي الإشعاعي', 4, 'جيد'],
      ['أسس التمريض', 4, 'جيد جداً'],
      ['المصطلحات الطبية 2', 1, 'جيد جداً'],
      ['اللغة العربية 2', 1, 'جيد جداً'],
    ],
  },
]

const stage1Annual = (status: 'pass' | 'pass_carry' | 'fail', failed: string[] = []): ResultSnapshot => {
  const sections = STAGE1.map(({ term, rows }) => ({
    term,
    label: rows.some(([name]) => failed.includes(name)) && status === 'fail' ? null : 'جيد',
    units: rows.reduce((a, [, units]) => a + units, 0),
    rows: rows.map(([name, units, label]): ResultRow =>
      failed.includes(name) ? { name, units, label: 'ضعيف', note: status === 'fail' ? 'راسب' : 'محملة', tone: status === 'fail' ? 'fail' : 'carry' } : ok(name, units, label),
    ),
  }))
  return {
    v: 1,
    scope: 0,
    sections,
    overallLabel: status === 'fail' ? null : 'جيد',
    units: sections.reduce((a, x) => a + x.units, 0),
    status,
    statusText: { pass: 'ناجح', pass_carry: 'ناجح بالتحميل', fail: 'راسب' }[status],
    failedTitle: status === 'fail' ? 'المواد الراسب فيها' : 'المواد المحملة',
    failed,
    round: failed.length ? 'الأول والثاني' : 'الأول',
    rank: null,
  }
}

/** بداية العام: تسع مواد لم يُرصد منها إلا السابعة */
const cwStart: CourseworkSnapshot = {
  v: 1,
  subjects: [
    { name: 'تقنيات الأجهزة الشعاعية التقليدية', units: 4, cw: null, max: 40 },
    { name: 'تقنيات التصوير الشعاعي للأطراف العليا', units: 4, cw: null, max: 40 },
    { name: 'فحوصات شعاعية خاصة للجهاز الهضمي والعظام', units: 4, cw: null, max: 40 },
    { name: 'التشريح الشعاعي للرأس والأطراف العليا', units: 4, cw: null, max: 40 },
    { name: 'أساسيات الفيزياء الشعاعية', units: 3, cw: null, max: 40 },
    { name: 'أساسيات الوقاية من الإشعاع', units: 3, cw: null, max: 40 },
    { name: 'تطبيقات الحاسوب', units: 2, cw: 38, max: 40 },
    { name: 'جرائم نظام البعث في العراق', units: 2, cw: null, max: 40 },
    { name: 'اللغة العربية 1', units: 1, cw: null, max: 40 },
  ],
}

const record = (id: string, name: string, year: string, stage: number, items: StudentRecord['items']): StudentRecord => ({
  student_id: id,
  full_name: name,
  year,
  department: 'تقنيات الأشعة والسونار',
  department_id: 'd-rad',
  stage,
  shift: 'morning',
  status: 'active',
  verify_code: id.toUpperCase().padEnd(16, '7').slice(0, 16),
  items,
})

/** كما تستخرجها قاعدة البيانات من النتيجة السنوية السابقة */
const carriedFrom = (annual: ResultSnapshot): Carried[] => annual.sections.flatMap((x) => x.rows.filter((r) => r.tone === 'carry').map((r) => ({ name: r.name, term: x.term, stage: 1, year: '2025-2026' })))

const base = (login: string, records: StudentRecord[]): PortalData => ({
  account: { login_id: login, code_changed: false },
  college: { university_name: 'جامعة السراج الأهلية', college_name: 'كلية التقنيات الصحية والطبية' },
  notice: 'تُعلن نتائج الفصل الثاني بعد اعتمادها من مجلس الكلية بإذن الله.',
  exam_url: 'https://sofianiq.github.io/Exam/',
  records,
  announcements: [
    {
      id: 'a1',
      title: 'موعد امتحانات الدور الثاني',
      body: 'تبدأ امتحانات الدور الثاني يوم الأحد القادم حسب الجدول المعلن في لوحة إعلانات القسم. نتمنى للجميع التوفيق.',
      level: 'important',
      pinned: true,
      created_at: days(1),
      created_by_name: 'اللجنة الامتحانية',
      department: null,
    },
    {
      id: 'a2',
      title: 'استلام وثائق النجاح',
      body: 'يمكن للطلبة الناجحين مراجعة شعبة التسجيل لاستلام وثائق النجاح خلال أوقات الدوام الرسمي.',
      level: 'info',
      pinned: false,
      created_at: days(6),
      created_by_name: 'شعبة التسجيل',
      department: 'تقنيات الأشعة والسونار',
    },
  ],
  appeals_open: true,
  appeals_note: 'تُقبل طلبات إعادة النظر خلال أسبوع من إعلان النتائج.',
  appeals: [],
  push_key: 'demo',
  server_time: new Date().toISOString(),
})

/** تاريخ بعد n يوم بتوقيت الكلية */
const inDays = (n: number) => new Date(Date.parse(`${collegeNow().d}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10)
/** أيام الامتحانات: جدول، وموعد، وإعلان مهم بقائمة ورابط */
const examDays = (): Announcement[] => {
  const base = { level: 'info' as const, pinned: false, created_by_name: null, department: null, revision: 1, revised_at: null, seen: false, schedule: null, link_url: null, link_label: null }
  return [
    {
      ...base,
      id: 'demo-exams',
      kind: 'exams',
      title: 'جدول امتحانات الفصل الأول',
      body: 'تعليمات القاعة:\n• الحضور قبل الموعد بنصف ساعة\n• إحضار هوية الجامعة\n• يُمنع إدخال الهاتف إلى القاعة',
      created_at: days(1),
      schedule: [
        { d: inDays(-2), t: '09:00', rows: [{ stage: 2, name: 'اللغة الإنجليزية 2' }, { stage: 1, name: 'اللغة العربية 1' }] },
        { d: inDays(1), t: '09:00', rows: [{ stage: 2, name: 'الفيزياء الشعاعية', place: 'قاعة 3' }, { stage: 1, name: 'الفيزياء العامة', place: 'قاعة 1' }] },
        { d: inDays(3), t: '09:00', rows: [{ stage: 2, name: 'التشريح الشعاعي للرأس والأطراف العليا' }, { stage: 1, name: 'تشريح الهيكل العظمي' }] },
        { d: inDays(5), t: '11:00', rows: [{ stage: 2, name: 'علم الأمراض', was: { d: inDays(4), t: '09:00' } }, { stage: 3, name: 'التصوير المقطعي' }] },
        { d: inDays(8), t: '09:00', rows: [{ stage: 2, name: 'أجهزة الأشعة التقليدية' }, { stage: 1, name: 'الكيمياء العامة' }, { stage: 3, name: 'الرنين المغناطيسي 1' }] },
      ],
    },
    {
      ...base,
      id: 'demo-cards',
      kind: 'general',
      level: 'important',
      title: 'استلام هويات الطلبة',
      body: 'تُسلَّم الهويات الجديدة في شعبة التسجيل خلال أوقات الدوام الرسمي.\n\nالمستمسكات المطلوبة\n• الهوية القديمة\n• صورة شخصية حديثة عدد 2\n\nللاستفسار: 07700000000',
      created_at: new Date(Date.parse(days(0)) - 13 * 36e5).toISOString(),
      link_url: 'https://example.com/id-card',
      link_label: 'استمارة طلب الهوية',
    },
    {
      ...base,
      id: 'demo-talk',
      kind: 'event',
      title: 'ندوة الوقاية من الإشعاع في المختبرات',
      body: 'الحضور لجميع المراحل، وتُمنح شهادة مشاركة.',
      created_at: days(2),
      department: 'تقنيات الأشعة والسونار',
      schedule: [{ d: inDays(6), t: '10:00', place: 'القاعة الكبرى' }],
    },
    { ...base, id: 'demo-forms', kind: 'general', title: 'استلام وثائق النجاح', body: 'يراجع الطلبة الناجحون شعبة التسجيل لاستلام وثائق النجاح.', created_at: days(6), created_by_name: null },
  ]
}

export function demoData(login: string): PortalData {
  if (login === '9999999')
    return {
      ...base(login, [
        record('demo0009now', 'نور الهدى كريم سلمان الخفاجي', '2026-2027', 2, [{ term: 1, kind: 'coursework', published_at: days(40), data: cw1 }]),
        record('demo0009prev', 'نور الهدى كريم سلمان الخفاجي', '2025-2026', 1, [{ term: 0, kind: 'results', published_at: days(120), data: stage1Annual('pass') }]),
      ]),
      notice: null,
      announcements: examDays(),
    }
  if (login === '2020202') {
    // محمل بمادتين من المرحلة الأولى: ذكر الجدول إحداهما باسمها، والثانية لا
    const annual = stage1Annual('pass_carry', ['الكيمياء العامة', 'فيزياء الذرة'])
    const [table, ...rest] = examDays()
    const load = 'الكيمياء العامة'
    const schedule = [...table.schedule!.map((s) => ({ ...s, rows: s.rows!.filter((r) => r.name !== load) })), { d: inDays(2), t: '09:00', rows: [{ stage: 1, name: load, place: 'قاعة 1', carried: [load] }] }]
    return {
      ...base(login, [
        record('demo0020now', 'كرار ماجد عبد الحسن الساعدي', '2026-2027', 2, [{ term: 1, kind: 'coursework', published_at: days(40), data: cw1 }]),
        record('demo0020prev', 'كرار ماجد عبد الحسن الساعدي', '2025-2026', 1, [{ term: 0, kind: 'results', published_at: days(120), data: annual }]),
      ]),
      notice: null,
      announcements: [{ ...table, schedule: schedule.sort((a, b) => a.d.localeCompare(b.d)) }, ...rest],
      carried: carriedFrom(annual),
    }
  }
  if (login === '4444444') {
    // طالب في المرحلة الرابعة: يتنقل بين مراحله الأربع ويرى نتيجة كل سنة
    const name = 'حسن فاضل عباس الجبوري'
    const annual = (statusText: string): ResultSnapshot => ({ ...prevAnnual, statusText })
    return base(login, [
      record('demo0004s4', name, '2026-2027', 4, [
        { term: 1, kind: 'coursework', published_at: days(40), data: cw1 },
        { term: 1, kind: 'results', published_at: days(2), data: passTerm1 },
      ]),
      record('demo0004s3', name, '2025-2026', 3, [{ term: 0, kind: 'results', published_at: days(300), data: annual('ناجح') }]),
      record('demo0004s2', name, '2024-2025', 2, [{ term: 0, kind: 'results', published_at: days(660), data: annual('ناجح (الدور الثاني)') }]),
      record('demo0004s1', name, '2023-2024', 1, [{ term: 0, kind: 'results', published_at: days(1020), data: annual('ناجح') }]),
    ])
  }
  if (login === '5555555' || login === '6666666' || login === '8888888') {
    // نُشرت نتيجة العام السابق، والعام الحالي بلا نتيجة بعد وسعيه في أوله
    const [id, name, stage, annual] = {
      '5555555': ['demo0005', 'سارة أحمد جواد التميمي', 2, stage1Annual('pass')] as const,
      '6666666': ['demo0006', 'حيدر عباس فاضل الربيعي', 2, stage1Annual('pass_carry', ['الكيمياء العامة', 'فيزياء الذرة'])] as const,
      '8888888': ['demo0008', 'مريم خالد إبراهيم الدليمي', 1, stage1Annual('fail', ['الفيزياء العامة', 'الكيمياء العامة', 'علم الفسلجة العام', 'فيزياء الذرة', 'البايولوجي الإشعاعي'])] as const,
    }[login]
    return {
      ...base(login, [
        record(`${id}now`, name, '2026-2027', stage, [{ term: 1, kind: 'coursework', published_at: days(3), data: cwStart }]),
        record(`${id}prev`, name, '2025-2026', 1, [{ term: 0, kind: 'results', published_at: days(2), data: annual }]),
      ]),
      carried: carriedFrom(annual),
    }
  }
  if (login === '1112223') {
    // نتيجة محجوبة مؤقتاً: كما يرسلها الخادم — السعي فقط، دون نتائج ولا رمز تحقق
    return base(login, [
      {
        ...record('demo0003held', 'مصطفى أحمد سلمان العبيدي', '2026-2027', 2, [{ term: 1, kind: 'coursework', published_at: days(40), data: cw1 }]),
        verify_code: null,
        withheld: true,
        withheld_note: 'يرجى مراجعة اللجنة الامتحانية.',
      },
    ])
  }
  if (login === '7654321') {
    const d = base(login, [
      record('demo0002carry', 'زينب حيدر عبد الله جاسم', '2026-2027', 2, [
        { term: 1, kind: 'coursework', published_at: days(40), data: { v: 1, subjects: cw1.subjects.map((s, i) => ({ ...s, cw: s.cw == null ? 21 : Math.max(12, s.cw - 9 - (i % 3)) })) } },
        { term: 1, kind: 'results', published_at: days(2), data: carryTerm1 },
      ]),
    ])
    // طلب سابق ردّت عليه اللجنة (يظهر في «حسابي ← طلبات إعادة النظر»)
    d.appeals = [
      {
        id: 'demo-ap1',
        student_id: 'demo0002carry',
        term: 1,
        kind: 'coursework',
        subject_name: 'الفيزياء الشعاعية',
        reason: 'درجة السعي لا تتضمن درجة التقرير الذي سلّمته في موعده.',
        status: 'accepted',
        response: 'رُوجع سجل التقارير وأُضيفت درجة التقرير، وسيظهر السعي المحدّث بعد إعادة النشر.',
        created_at: days(20),
        handled_at: days(18),
      },
    ]
    return d
  }
  return base(login, [
    record('demo0001pass', 'علي حسين كاظم الموسوي', '2026-2027', 2, [
      { term: 1, kind: 'coursework', published_at: days(40), data: cw1 },
      { term: 1, kind: 'results', published_at: days(2), data: passTerm1 },
    ]),
    record('demo0001prev', 'علي حسين كاظم الموسوي', '2025-2026', 1, [{ term: 0, kind: 'results', published_at: days(300), data: prevAnnual }]),
  ])
}
