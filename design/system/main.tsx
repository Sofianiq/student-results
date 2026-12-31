import { Bell, Copy, Eye, KeyRound, LogIn, LogOut, RefreshCw } from 'lucide-react'
import { StrictMode, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { AnnouncementRow, Body, CarriedRow, ExamItem, Facts, StageRow } from '../../src/components/Announce'
import { CodeField, DigitsField, Labeled } from '../../src/components/Fields'
import { TabBar, type Tab } from '../../src/components/Frame'
import { Arch, Gate } from '../../src/components/Gate'
import { Sheet } from '../../src/components/Sheet'
import { Block, Button, Count, Forward, IconButton, Notice, Row, Secret, Segmented, Spinner, Tag } from '../../src/components/ui'
import { NOUN, counted } from '../../src/lib/format'
import type { Announcement } from '../../src/lib/types'
import './system.css'

// صفحة داخلية: المكوّنات الحقيقية بكل حالاتها في الوضعين معاً. لا تُنشر مع التطبيق (npm run design).

// ---------- التباين يُقاس من الألوان المعروضة فعلاً ----------
const channel = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const luminance = (rgb: string) => {
  const [r, g, b] = rgb.match(/[\d.]+/g)!.map(Number)
  return 0.2126 * channel(r / 255) + 0.7152 * channel(g / 255) + 0.0722 * channel(b / 255)
}
const ratio = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m)
  return (x + 0.05) / (y + 0.05)
}
/** اللون، والسطح الذي يقع عليه، والحد المطلوب: 4.5 للنص، و3 لحدود التفاعل والعلامات، و0 للزينة */
const COLORS: [name: string, use: string, on: string, min: number][] = [
  ['ink', 'النص', 'page', 4.5],
  ['ink', 'النص في النافذة', 'raised', 4.5],
  ['muted', 'النص الثانوي', 'page', 4.5],
  ['muted', 'النص الثانوي في النافذة', 'raised', 4.5],
  ['on-field', 'النص على الحقل', 'field', 4.5],
  ['on-field-soft', 'النص الثانوي على الحقل', 'field', 4.5],
  ['on-action', 'نص الزر الأساسي', 'action', 4.5],
  ['selected', 'التبويب المختار', 'page', 4.5],
  ['page', 'نص الوسم والعدد', 'selected', 4.5],
  ['page', 'العدد المحايد', 'muted', 4.5],
  ['ok', 'النجاح', 'page', 4.5],
  ['warn', 'المحمل والمكمل', 'page', 4.5],
  ['bad', 'غير المجتاز، والخطأ', 'page', 4.5],
  ['bad', 'الخطأ في النافذة', 'raised', 4.5],
  ['edge', 'حد الحقل والزر الثانوي', 'page', 3],
  ['edge', 'الحد في النافذة', 'raised', 3],
  ['light', 'حافة القوس المضاءة على الحقل', 'field', 3],
  ['line', 'فاصل الصفوف (زينة)', 'page', 0],
]

function Colors() {
  const box = useRef<HTMLTableElement>(null)
  const [rows, setRows] = useState<{ hex: string; r: number }[]>([])
  useLayoutEffect(() => {
    const probe = document.createElement('i')
    box.current!.parentElement!.append(probe)
    const read = (v: string) => {
      probe.style.color = `var(--${v})`
      return getComputedStyle(probe).color
    }
    setRows(COLORS.map(([a, , b]) => ({ hex: `#${read(a).match(/[\d.]+/g)!.slice(0, 3).map((x) => Math.round(+x).toString(16).padStart(2, '0')).join('')}`, r: ratio(read(a), read(b)) })))
    probe.remove()
  }, [])
  return (
    <table className="sys-table" ref={box} data-contrast>
      <tbody>
        {COLORS.map(([name, use, on, min], i) => (
          <tr key={use}>
            <td>
              <i className="sys-swatch" style={{ background: `var(--${name})` }} />
            </td>
            <td>
              {use}
              <br />
              <small className="text-muted" dir="ltr">
                --{name} {rows[i]?.hex}
              </small>
            </td>
            <td className={rows[i] && rows[i].r < min ? 'sys-fail' : undefined}>
              <b>{rows[i]?.r.toFixed(2)}</b>
              <br />
              <small className="text-muted">{min ? `الحد ${min}` : `على ${on}`}</small>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

// ---------- القالب ----------
function Both({ title, note, field, children }: { title: string; note?: ReactNode; field?: boolean; children: ReactNode | (() => ReactNode) }) {
  return (
    <section>
      <h2>{title}</h2>
      {note && <p>{note}</p>}
      <div className="sys-modes">
        {['', ' dark'].map((mode) => (
          <div key={mode} className={`sys-mode${mode}${field ? ' is-field' : ''}`}>
            {typeof children === 'function' ? children() : children}
          </div>
        ))}
      </div>
    </section>
  )
}
const Case = ({ name, children }: { name: string; children: ReactNode }) => (
  <div className="sys-case">
    <small>{name}</small>
    {children}
  </div>
)
/** يعرض حالة لا تظهر إلا بالتفاعل (مضغوط، عليه التركيز) بقاعدتها نفسها في components.css */
const Forced = ({ state, children }: { state: 'pressed' | 'focus'; children: ReactNode }) => {
  const box = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => box.current?.querySelector('button, input, a')?.setAttribute('data-state', state), [state])
  return (
    <span ref={box} style={{ display: 'contents' }}>
      {children}
    </span>
  )
}

const icon = <RefreshCw className="size-6" aria-hidden />

function Opening() {
  const [n, setN] = useState(0)
  const [open, setOpen] = useState(true)
  return (
    <>
      <Gate key={n} lit opening={!open} onOpened={() => setOpen(true)}>
        <Arch eyebrow="انفتاح البوابة" headline="نتيجة جديدة" meta="مرة واحدة لكل نتيجة، 560 جزءاً من الألف من الثانية، بالحركة نفسها لكل الحالات">
          <Button
            kind="quiet"
            onClick={() => {
              setOpen(false)
              setN(n + 1)
            }}
          >
            إعادة الحركة
          </Button>
        </Arch>
      </Gate>
    </>
  )
}

function Fields() {
  const [v, setV] = useState('55')
  return (
    <div className="sys-pad">
      <Case name="عادي، والمؤشر يظهر عند التركيز">
        <DigitsField value={v} onChange={setV} />
      </Case>
      <Case name="خطأ">
        <DigitsField value="1234567" onChange={() => {}} invalid />
      </Case>
      <Case name="معطّل">
        <DigitsField value="1234567" onChange={() => {}} disabled />
      </Case>
      <CodeField label="الرمز السري" hint="عادي" defaultValue="" />
      <Forced state="focus">
        <CodeField label="الرمز السري" hint="عليه التركيز" defaultValue="12345678" />
      </Forced>
      <CodeField label="الرمز السري" hint="خطأ" defaultValue="1234" invalid />
      <CodeField label="الرمز السري" hint="معطّل" defaultValue="1234" disabled />
      <Labeled id="sys-area" label="سبب الطلب" hint={<span dir="ltr">0 / 1000</span>}>
        <textarea className="field" rows={2} placeholder="نص إرشادي" />
      </Labeled>
    </div>
  )
}

function Switches() {
  const [term, setTerm] = useState(1)
  const [theme, setTheme] = useState('auto')
  return (
    <div className="sys-pad">
      <Case name="خياران، المختار بالامتلاء والوزن">
        <Segmented label="الفصل" value={term} onChange={setTerm} options={[{ value: 1, label: 'الفصل الأول' }, { value: 2, label: 'الفصل الثاني' }]} />
      </Case>
      <Case name="ثلاثة خيارات">
        <Segmented label="المظهر" value={theme} onChange={setTheme} options={[{ value: 'auto', label: 'تلقائي' }, { value: 'light', label: 'فاتح' }, { value: 'dark', label: 'داكن' }]} />
      </Case>
    </div>
  )
}

function Tabs() {
  const [tab, setTab] = useState<Tab>('home')
  return (
    <div className="sys-stage" style={{ height: 80 }}>
      <TabBar tab={tab} onTab={setTab} dots={{ home: false, coursework: true, results: true, account: false }} />
    </div>
  )
}

function SheetDemo() {
  const [open, setOpen] = useState(false)
  return (
    <div className="sys-pad">
      <Button kind="quiet" onClick={() => setOpen(true)}>
        فتح النافذة السفلية
      </Button>
      {open && (
        <Sheet title="المرحلة الدراسية" onClose={() => setOpen(false)}>
          <ul className="rows">
            <Row title="المرحلة الأولى" sub="2025 – 2026" onClick={() => setOpen(false)} />
            <Row title="المرحلة الثانية" sub="2026 – 2027" current onClick={() => setOpen(false)} />
          </ul>
        </Sheet>
      )}
    </div>
  )
}

// تاريخ ثابت: لا تتغير الصفحة من يوم إلى يوم
const TODAY = { d: '2027-01-01', t: '10:00' }
const ann = (id: string, o: Partial<Announcement> = {}): Announcement => ({ id, title: 'إعلان عام', body: '', level: 'info', pinned: false, created_at: '2027-01-01T06:00:00Z', created_by_name: null, department: null, ...o })
const exam = (o: object) => ({ d: '2027-01-02', t: '09:00', name: 'الفيزياء الشعاعية', place: 'قاعة 3', was: null, off: false, ann: ann('x'), carried: null, subjects: [], ...o })

function System() {
  return (
    <main className="sys">
      <header>
        <h1>مكوّنات بوابة الطالب</h1>
        <p>صفحة داخلية: المكوّنات الحقيقية بكل حالاتها، الفاتح ثم الداكن. القواعد وأسبابها في DESIGN.md.</p>
      </header>

      <Both title="الألوان وتباينها" note="النسبة محسوبة من الألوان المعروضة الآن. ما دون الحد يظهر بالأحمر.">
        <div className="sys-pad">
          <Colors />
        </div>
      </Both>

      <Both title="المقاسات: ستة">
        <div className="sys-pad">
          <span className="text-xs">13: التسميات والبيانات الثانوية</span>
          <span>16: النص</span>
          <b className="text-md">18: عناوين الأقسام والقيم</b>
          <b className="text-lg">28: ما يقوله القوس</b>
          <span style={{ fontFamily: 'var(--font-status)', fontSize: 40, fontWeight: 700, lineHeight: 1.2 }}>40: بوابة الطالب</span>
          <span className="answer-word" style={{ marginTop: 0 }}>
            ناجح
          </span>
        </div>
      </Both>

      <Both title="القوس مضاءً" note="لجديد لم يُفتح، ولكل ناجح، ولباب الدخول. الذهبي هنا وحده." field>
        <div className="bar">
          <h1>العنوان</h1>
        </div>
        <Opening />
      </Both>
      <Both title="القوس غير مضاء، وتفصيله زر ثانوي" field>
        <div className="bar">
          <h1>العنوان</h1>
          <IconButton label="إخفاء الدرجات">
            <Eye className="size-6" aria-hidden />
          </IconButton>
        </div>
        <Gate>
          <Arch eyebrow="لا جديد حالياً" headline="بانتظار نتيجة الفصل الأول" meta="آخر ما نُشر: نتيجة المرحلة الأولى 2025 – 2026">
            <Button kind="quiet">
              عرض آخر نتيجة <Forward />
            </Button>
          </Arch>
        </Gate>
      </Both>
      <Both title="القوس في الانتظار" field>
        <Gate>
          <Arch eyebrow={<Spinner className="mx-auto size-8" />} headline="جارٍ تحميل البيانات" />
        </Gate>
      </Both>

      <Both title="الأزرار">
        <div className="sys-pad">
          {(['primary', 'quiet', 'danger', 'text'] as const).map((k) => (
            <div key={k} className="sys-line">
              <Case name={`${k}: عادي`}>
                <Button kind={k}>متابعة</Button>
              </Case>
              <Case name="مضغوط">
                <Forced state="pressed">
                  <Button kind={k}>متابعة</Button>
                </Forced>
              </Case>
              <Case name="عليه التركيز">
                <Forced state="focus">
                  <Button kind={k}>متابعة</Button>
                </Forced>
              </Case>
              <Case name="معطّل">
                <Button kind={k} disabled>
                  متابعة
                </Button>
              </Case>
              <Case name="يعمل الآن">
                <Button kind={k} busy>
                  متابعة
                </Button>
              </Case>
            </div>
          ))}
          <Case name="بأيقونة">
            <Button icon={icon}>تحديث</Button>
          </Case>
        </div>
      </Both>

      <Both title="الأيقونات واتجاهها" note="السهم وأيقونتا الدخول والخروج تتبع اتجاه القراءة. الساعة وعلامة الصح والعين لا تُعكس.">
        <div className="sys-pad sys-line">
          <Forward />
          <LogIn className="flip size-6" aria-hidden />
          <LogOut className="flip size-6" aria-hidden />
          <KeyRound className="size-6" aria-hidden />
          <Eye className="size-6" aria-hidden />
          <Bell className="size-6" aria-hidden />
        </div>
      </Both>

      <Both title="الصفوف">
        <Block title="عنوان قسم" end="جيد">
          <ul className="rows">
            <Row title="ينتقل إلى شاشة" sub="تفصيل ثانوي" onClick={() => {}} />
            <Row icon={<Copy className="size-6 shrink-0" aria-hidden />} title="يفعل في مكانه، بلا سهم" acts onClick={() => {}} />
            <Row title="المختار" sub="بالوزن والعلامة" current onClick={() => {}} />
            <Row title="جديد لم يُفتح" tag={<Tag />} sub="الوسم بعد العنوان" end={<b>جيد جداً</b>} onClick={() => {}} />
            <Row title="لا فعل له بعد" idle end={<small>بانتظار الإعلان</small>} />
            <Row title="مادة لم تُجتز" sub="3 وحدات · الفصل الأول" end={<b className="is-bad-text">ضعيف</b>} />
            <Row title="مادة محملة" sub="3 وحدات · الفصل الثاني" end={<b className="is-warn-text">ضعيف</b>} />
          </ul>
        </Block>
        <div className="sys-pad" />
      </Both>

      <Both title="الامتحانات والمواعيد" note="ورقة التقويم ليست زراً. ما مضى أو أُجّل بلا لون، وما تغيّر يُذكر معه موعده السابق. وامتحان المادة المحملة بين امتحانات الصف ومعه مرحلته، وما لم يذكره الجدول باسمه لا يُخمَّن موعده.">
        <Block title="المرحلة الثانية" end={<span className="text-muted">المتبقي 2</span>}>
          <ul className="rows">
            <ExamItem now={TODAY} e={exam({})} />
            <ExamItem now={TODAY} e={exam({ d: '2027-01-05', t: '11:00', name: 'علم الأمراض', place: null, was: { d: '2027-01-04', t: '09:00' } })} />
            <ExamItem now={TODAY} e={exam({ d: '2027-01-06', name: 'أجهزة الأشعة', off: true })} />
            <ExamItem now={TODAY} e={exam({ d: '2027-01-07', name: 'الكيمياء العامة', place: 'قاعة 1', carried: 1 })} />
            <ExamItem now={TODAY} e={exam({ d: '2026-12-29', name: 'اللغة الإنجليزية 2' })} />
          </ul>
        </Block>
        <Block title="المواد المحملة">
          <ul className="rows">
            <CarriedRow c={{ name: 'الدوائيات 1', term: 1, stage: 1, year: '2025-2026', exam: null, rest: [] }} />
            <StageRow stage={1} exams={[exam({ name: 'الأدوية' }), exam({ d: '2027-01-05', name: 'الجراحة' }), exam({ d: '2027-01-07', name: 'التشريح', off: true })]} onOpen={() => {}} />
          </ul>
        </Block>
        <Block title="الإعلانات">
          <ul className="rows">
            <AnnouncementRow a={ann('u', { level: 'urgent', title: 'تأجيل امتحان السبت' })} tag="new" onOpen={() => {}} />
            <AnnouncementRow a={ann('m', { level: 'important', title: 'استلام هويات الطلبة' })} tag="edited" onOpen={() => {}} />
            <AnnouncementRow a={ann('i', { department: 'تقنيات التخدير' })} tag={null} onOpen={() => {}} />
            <AnnouncementRow a={ann('e', { kind: 'event', title: 'ندوة', schedule: [{ d: '2027-01-10', t: '10:00', place: 'القاعة الكبرى' }] })} tag={null} onOpen={() => {}} />
          </ul>
        </Block>
        <div className="sys-pad">
          <Facts facts={[['السبت', '2 كانون الثاني'], ['الساعة', '9:00 صباحاً'], ['المكان', 'قاعة 3']]} />
          <Facts facts={[['الموعد', 'بعد 6 أيام'], ['الأربعاء', '6 كانون الثاني'], ['الساعة', '10:00 صباحاً'], ['المكان', 'القاعة الكبرى']]} />
          <Body text={'المستمسكات المطلوبة\n• هوية الطالب\n• صورة شخصية\n\nللاستفسار: 07700000000 أو https://example.com'} />
        </div>
      </Both>

      <Both title="الوسم والعدد والقناع">
        <div className="sys-pad sys-line">
          <Tag />
          <Tag>رد جديد</Tag>
          <Count n={8} />
          <Count n={2} tone="warn" />
          <Count n={12} tone="bad" />
          <b>
            <Secret hidden>جيد</Secret>
          </b>
          <Spinner />
        </div>
      </Both>

      <Both title="المبدّل">{() => <Switches />}</Both>
      <Both title="الحقول">{() => <Fields />}</Both>

      <Both title="التنبيهات" note="لون وأيقونة ونص معاً.">
        <div className="sys-pad">
          <Notice>تُقبل الطلبات خلال أسبوع من إعلان النتائج.</Notice>
          <Notice tone="ok">استلمت اللجنة الطلب.</Notice>
          <Notice tone="warn">تعذر التحديث مؤقتاً.</Notice>
          <Notice tone="bad">
            <b className="block">رقم الدخول أو الرمز السري غير صحيح.</b>
            يُراجع الرقمان في البطاقة.
          </Notice>
        </div>
      </Both>

      <Both title="الشريط السفلي" note="المختار بالوزن وبخط فوقه. النقطة: جديد لم يُفتح.">
        {() => <Tabs />}
      </Both>
      <Both title="الرسالة العابرة">
        <div className="sys-stage" style={{ height: 140 }}>
          <p className="toast">نُسخ رابط التحقق</p>
        </div>
      </Both>
      <Both title="النافذة السفلية">{() => <SheetDemo />}</Both>

      <Both title="العدد مع المعدود" note="دالة واحدة لكل التطبيق: counted في src/lib/format.ts">
        <div className="sys-pad">
          <table className="sys-table">
            <tbody>
              {[1, 2, 3, 10, 11, 100].map((n) => (
                <tr key={n}>
                  <td>{n}</td>
                  <td>{counted(n, NOUN.unit)}</td>
                  <td>{counted(n, NOUN.subject)}</td>
                  <td>منذ {counted(n, NOUN.day)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Both>
    </main>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <System />
  </StrictMode>,
)
