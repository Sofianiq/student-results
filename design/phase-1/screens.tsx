// شاشتا «الرئيسية» و«النتيجة» بالاتجاهات الثلاثة. الاتجاه يغيّر التركيب لا الألوان وحدها:
//   أ: البوابة لوحة داخل الصفحة. ب: الصفحة نفسها بوابة ترتفع في حقل الأخضر. ج: بوابة بعرض الشاشة ونِسب الشعار.
import { Award, Check, ChevronDown, ChevronLeft, ClipboardList, Copy, Download, Eye, EyeOff, Home as HomeIcon, Hourglass, Minus, Share2, ShieldCheck, UserRound, X } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { demoData } from '../../src/lib/demo'
import { annKey, fmtDate, formatCode, itemKey, shortName, timeAgo } from '../../src/lib/format'
import { latestPublished } from '../../src/lib/logic'
import type { Item, PortalData, StudentRecord } from '../../src/lib/types'
import { Gate, GateEdge } from './gate'
import { SCOPE_SHORT, SCOPE_TEXT, UNITS, counted, keepNumber, newsOf, resultView, stageText, thisYear, yearText, type ResultView } from './model'

export type Direction = 'a' | 'b' | 'c'
export type View = 'home' | 'result'
type ResultItem = Extract<Item, { kind: 'results' }>
type Open = { rec: StudentRecord; item: ResultItem }

const greeting = (h = new Date().getHours()) => (h >= 4 && h < 12 ? 'صباح الخير' : 'مساء الخير')
const logo = new URL('../../public/logo.png', import.meta.url).href

/** هاتف واحد: بيانات طالب تجريبي، والتنقل بين الشاشتين يعمل فعلاً */
export function Phone({ d, dark, login, start = 'home', still }: { d: Direction; dark: boolean; login: string; start?: View; still?: boolean }) {
  const [data] = useState<PortalData>(() => demoData(login))
  const [seen, setSeen] = useState<Set<string>>(() => {
    const s = new Set(data.announcements.map(annKey))
    const first = latestPublished(data.records, s)
    if (start === 'result' && first) s.add(itemKey(first.rec, first.item))
    return s
  })
  const latest = latestPublished(data.records, seen)
  const [view, setView] = useState<View>(start)
  const [open, setOpen] = useState<Open | null>(() => (start === 'result' && latest ? { rec: latest.rec, item: latest.item } : null))
  const [opening, setOpening] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const scroll = useRef<HTMLDivElement>(null)

  const show = (o: Open) => {
    const key = itemKey(o.rec, o.item)
    // تنفتح البوابة مرة واحدة: أول مرة تُفتح فيها نتيجة جديدة
    setOpening(!still && !seen.has(key))
    setSeen(new Set([...seen, key]))
    setOpen(o)
    setView('result')
    scroll.current?.scrollTo({ top: 0 })
  }
  useEffect(() => {
    if (!opening) return
    const id = setTimeout(() => setOpening(false), 700)
    return () => clearTimeout(id)
  }, [opening])
  useEffect(() => {
    if (!note) return
    const id = setTimeout(() => setNote(null), 2200)
    return () => clearTimeout(id)
  }, [note])

  const go = (t: View | 'coursework' | 'account') => {
    if (t === 'result') return latest ? show(latest.fresh || !open ? { rec: latest.rec, item: latest.item } : open) : undefined
    if (t === 'home') {
      setView('home')
      scroll.current?.scrollTo({ top: 0 })
      return
    }
    // السعي الجديد يُعد مقروءاً كما لو فُتحت شاشته
    if (t === 'coursework') setSeen(new Set([...seen, ...data.records[0].items.filter((x) => x.kind === 'coursework').map((x) => itemKey(data.records[0], x))]))
    setNote(t === 'coursework' ? 'شاشة السعي تُصمَّم في المرحلة 3' : 'شاشة حسابي تُصمَّم في المرحلة 3')
  }
  const news = newsOf(data, seen)
  const act = () => (news.kind === 'coursework' ? go('coursework') : go('result'))
  return (
    <div className={`phone d-${d}`} data-theme={dark ? 'dark' : 'light'}>
      <div className="screen" ref={scroll} key={view}>
        {view === 'home' || !open ? <Home d={d} data={data} news={news} act={act} go={go} /> : <Result d={d} data={data} open={open} opening={opening} onPick={show} onNote={setNote} />}
      </div>
      {/* نقطة التنبيه والرئيسية من مصدر واحد: seen */}
      <Tabs view={view} go={go} dots={{ result: !!latest?.fresh, coursework: data.records[0].items.some((x) => x.kind === 'coursework' && !seen.has(itemKey(data.records[0], x))) }} />
      <div className="note" role="status" data-on={!!note}>
        {note}
      </div>
    </div>
  )
}

// ---------- الرئيسية ----------
function Home({ d, data, news, act, go }: { d: Direction; data: PortalData; news: ReturnType<typeof newsOf>; act: () => void; go: (t: View | 'coursework' | 'account') => void }) {
  const rec = data.records[0]
  const hello = (
    <p className="hello">
      {greeting()}، <b>{shortName(rec.full_name).split(' ')[0]}</b>
    </p>
  )
  const mark = <img className="logo" src={logo} alt="شعار كلية التقنيات الصحية والطبية" width={36} height={36} />
  const body = (
    <>
      <p className="label">{news.label}</p>
      <h1 className="headline">
        {news.title.map((t) => (
          <span key={t}>{t} </span>
        ))}
      </h1>
      <p className="meta">{news.meta}</p>
      {news.action && (
        <button type="button" className="cta" onClick={act}>
          {news.action} <ChevronLeft aria-hidden />
        </button>
      )}
    </>
  )
  const rest = (
    <>
      <section className="block">
        <h2>
          هذا العام <span className="num">{yearText(rec.year)}</span>
        </h2>
        <ul className="rows">
          {thisYear(rec).map((r) => (
            <li key={r.label}>
              {r.open ? (
                <button type="button" className="row" onClick={() => go(r.label.startsWith('سعي') ? 'coursework' : 'result')}>
                  <span className="grow">
                    {r.label}
                    <small>{r.value}</small>
                  </span>
                  <ChevronLeft className="chev" aria-hidden />
                </button>
              ) : (
                <div className="row is-idle">
                  <span className="grow">{r.label}</span>
                  <small>{r.value}</small>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>
      <section className="block">
        <h2>الإعلانات</h2>
        <ul className="rows">
          {data.announcements.map((a) => (
            <li key={a.id}>
              <button type="button" className="row">
                <span className="grow">
                  {a.title}
                  <small>
                    {a.level === 'important' ? 'مهم · ' : a.level === 'urgent' ? 'عاجل · ' : ''}
                    {timeAgo(a.created_at)}
                  </small>
                </span>
                <ChevronLeft className="chev" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      </section>
      <p className="sync">آخر تحديث: قبل قليل</p>
    </>
  )
  const lit = news.kind !== 'none'
  if (d === 'b')
    return (
      <div className="field">
        <header className="bar">
          {mark}
          {hello}
        </header>
        <div className="page">
          {lit && <GateEdge className="edge" />}
          <Gate className="page-gate">
            <div className="news">{body}</div>
            {rest}
          </Gate>
        </div>
      </div>
    )
  return (
    <>
      <header className="bar">
        {d === 'a' && mark}
        {hello}
        {d === 'c' && mark}
      </header>
      <Gate className={lit ? 'is-lit' : ''}>
        <div className="news">{body}</div>
      </Gate>
      {rest}
    </>
  )
}

// ---------- النتيجة ----------
function Result({ d, data, open, opening, onPick, onNote }: { d: Direction; data: PortalData; open: Open; opening: boolean; onPick: (o: Open) => void; onNote: (t: string) => void }) {
  const [hidden, setHidden] = useState(false)
  const [sheet, setSheet] = useState<'year' | 'proof' | null>(null)
  const { rec, item } = open
  const v = resultView(item.data, rec)
  const V = ({ children, w }: { children: ReactNode; w?: number }) => (hidden ? <span className="mask" style={{ width: w }} role="img" aria-label="مخفي" /> : <>{children}</>)
  const bar = (
    <header className="bar">
      <button type="button" className="pick" onClick={() => setSheet('year')} aria-haspopup="dialog">
        <span>
          <span className="pick-title">
            {d === 'c' ? SCOPE_SHORT[item.term] : SCOPE_TEXT[item.term]} <ChevronDown aria-hidden />
          </span>
          <small>
            {stageText(rec.stage)} {d !== 'c' && yearText(rec.year)}
          </small>
        </span>
      </button>
      <button type="button" className="icon" onClick={() => setHidden(!hidden)} aria-pressed={hidden} aria-label={hidden ? 'إظهار النتيجة' : 'إخفاء النتيجة'}>
        {hidden ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
      </button>
    </header>
  )
  const answer = (
    <div className={`answer tone-${v.tone}`} data-passed={v.passed && !hidden}>
      {!hidden && <Mark v={v} />}
      <p className="status" data-fit={v.word.length > 6 ? 's' : v.word.length > 4 || v.word === 'مكمل' ? 'm' : undefined} aria-label={`حالة الطالب: ${item.data.statusText}`}>
        <V w={190}>
          {v.word}
          {v.qualifier && <span className="qualifier">{v.qualifier}</span>}
        </V>
      </p>
      <p className="line">
        <V w={210}>{v.line}</V>
      </p>
      <dl className="facts">
        {(v.grade || hidden) && (
          <div>
            <dt>التقدير العام</dt>
            <dd>
              <V w={54}>{v.grade}</V>
            </dd>
          </div>
        )}
        <div>
          <dt>الدور</dt>
          <dd>
            <V w={54}>{v.round}</V>
          </dd>
        </div>
        <div>
          <dt>المجموع</dt>
          <dd className="num">{v.units}</dd>
        </div>
      </dl>
    </div>
  )
  // ما تحت البوابة ينتظر انفتاحها: أسماء المواد وتقديراتها تكشف النتيجة قبل قراءتها
  const rest = (
    <div className={opening ? 'rest is-waiting' : 'rest'}>
      <p className="who">
        <b>{rec.full_name}</b>
        <span>
          {rec.department}
          {d === 'c' && (
            <>
              ، <span className="num">{yearText(rec.year)}</span>
            </>
          )}
        </span>
      </p>
      {v.failed.length > 0 && !hidden && (
        <section className={`block missed tone-${v.tone}`}>
          <h2>
            {v.failedTitle} <span className="count num">{v.failed.length}</span>
          </h2>
          {v.next && <p className="next">{v.next}</p>}
          <ul className="rows">
            {v.failed.map((r) => (
              <Subject key={r.name} name={r.name} sub={`${r.units == null ? '' : `${counted(r.units, UNITS)} · `}${r.term}`} value={r.label} />
            ))}
          </ul>
        </section>
      )}
      {v.sections.map((s) => (
        <section className="block" key={s.title}>
          <h2>
            {v.failed.length && !hidden ? `مواد ${s.title} المجتازة` : s.title}
            {s.label && <span className="term-grade">{<V w={40}>{s.label}</V>}</span>}
          </h2>
          <ul className="rows">
            {(hidden ? item.data.sections.find((x) => x.rows.some((r) => r.name === s.rows[0].name))!.rows : s.rows).map((r) => (
              <Subject key={r.name} name={r.name} sub={r.units == null ? '' : counted(r.units, UNITS)} note={hidden || r.note === 'ناجح' ? null : r.note.replace('ناجح ', '')} value={<V w={44}>{r.label}</V>} />
            ))}
          </ul>
        </section>
      ))}
      <button type="button" className="proof" onClick={() => setSheet('proof')} aria-haspopup="dialog">
        <ShieldCheck aria-hidden />
        <span className="grow">
          إثبات النتيجة
          <small>رمز التحقق، والمشاركة، وملف PDF</small>
        </span>
        <ChevronLeft className="chev" aria-hidden />
      </button>
      <p className="sync">معتمدة من اللجنة الامتحانية · {fmtDate(item.published_at)}</p>
    </div>
  )
  return (
    <>
      {d === 'b' ? (
        <div className="field">
          {bar}
          <div className="page">
            {v.passed && !hidden && !opening && <GateEdge className="edge" />}
            <Gate className="page-gate" opening={opening}>
              {answer}
              {rest}
            </Gate>
          </div>
        </div>
      ) : (
        <>
          {bar}
          <Gate className={v.passed && !hidden ? 'is-lit' : ''} opening={opening}>
            {answer}
          </Gate>
          {rest}
        </>
      )}
      {sheet && (
        <Sheet title={sheet === 'year' ? 'المرحلة والفصل' : 'إثبات النتيجة'} onClose={() => setSheet(null)}>
          {sheet === 'year' ? (
            <YearList data={data} open={open} onPick={(o) => (setSheet(null), onPick(o))} />
          ) : (
            <>
              <p className="code num" dir="ltr">
                {formatCode(rec.verify_code ?? '')}
              </p>
              <p className="hint">رمز التحقق. رابطه يفتح النتيجة في موقع اللجنة الامتحانية مباشرة، لأي جهة تريد التأكد منها.</p>
              <ul className="rows">
                {[
                  [Copy, 'نسخ رابط التحقق'],
                  [Share2, 'مشاركة رابط التحقق'],
                  [Download, 'حفظ النتيجة PDF'],
                ].map(([I, t]) => {
                  const Icon = I as typeof Copy
                  return (
                    <li key={t as string}>
                      <button type="button" className="row" onClick={() => (setSheet(null), onNote('تعمل في التطبيق نفسه؛ هذا نموذج للاتجاه'))}>
                        <Icon aria-hidden />
                        <span className="grow">{t as string}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
              <p className="hint">نسخة للاطلاع؛ الوثيقة الرسمية تصدر من اللجنة الامتحانية.</p>
            </>
          )}
        </Sheet>
      )}
    </>
  )
}

function Subject({ name, sub, note, value }: { name: string; sub: string; note?: string | null; value: ReactNode }) {
  return (
    <li className="row">
      <span className="grow">
        {keepNumber(name)}
        <small>
          {sub}
          {note && ` · ${note}`}
        </small>
      </span>
      <b className="grade">{value}</b>
    </li>
  )
}

/** الحالة بالشكل مع الكلمة، فلا تعتمد على اللون */
function Mark({ v }: { v: ResultView }) {
  const Icon = v.passed ? Check : v.tone === 'fail' ? Minus : Hourglass
  return (
    <span className="mark" data-passed={v.passed} aria-hidden>
      <Icon />
    </span>
  )
}

/** كل ما نُشر وما يُنتظر، بترتيب زمني واحد: من المرحلة الأولى إلى الحالية، ومن الفصل الأول إلى السنوية */
function YearList({ data, open, onPick }: { data: PortalData; open: Open; onPick: (o: Open) => void }) {
  return (
    <>
      {[...data.records].reverse().map((r) => (
        <section className="block" key={r.student_id}>
          <h2>
            {stageText(r.stage)} <span className="num">{yearText(r.year)}</span>
          </h2>
          <ul className="rows">
            {([1, 2, 0] as const).map((t) => {
              const it = r.items.find((x): x is ResultItem => x.kind === 'results' && x.term === t)
              const on = it && open.rec.student_id === r.student_id && open.item.term === t
              return (
                <li key={t}>
                  {it ? (
                    <button type="button" className="row" aria-current={on ? 'true' : undefined} onClick={() => onPick({ rec: r, item: it })}>
                      <span className="grow">{SCOPE_TEXT[t]}</span>
                      {on ? <Check aria-hidden /> : <ChevronLeft className="chev" aria-hidden />}
                    </button>
                  ) : (
                    <div className="row is-idle">
                      <span className="grow">{SCOPE_TEXT[t]}</span>
                      <small>{r === data.records[0] ? 'بانتظار الإعلان' : 'غير منشورة'}</small>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </>
  )
}

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => box.current?.focus(), [])
  return (
    <div className="sheet-wrap" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="sheet-back" onClick={onClose} aria-hidden />
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={box}>
        <header>
          <h2>{title}</h2>
          <button type="button" className="icon" onClick={onClose} aria-label="إغلاق">
            <X aria-hidden />
          </button>
        </header>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  )
}

function Tabs({ view, go, dots }: { view: View; go: (t: View | 'coursework' | 'account') => void; dots: { result: boolean; coursework: boolean } }) {
  const all = [
    ['home', 'الرئيسية', HomeIcon, false],
    ['coursework', 'السعي', ClipboardList, dots.coursework],
    ['result', 'النتائج', Award, dots.result],
    ['account', 'حسابي', UserRound, false],
  ] as const
  return (
    <nav className="tabs" aria-label="التنقل">
      {all.map(([id, label, Icon, dot]) => (
        <button key={id} type="button" aria-current={view === id ? 'page' : undefined} onClick={() => go(id)}>
          <span className="tab-icon">
            <Icon aria-hidden />
            {dot && <i className="dot" />}
          </span>
          {label}
          {dot && <span className="sr">، جديد</span>}
        </button>
      ))}
    </nav>
  )
}
