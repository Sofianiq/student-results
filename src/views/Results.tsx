import { BookOpen, Check, Copy, Download, Eye, Hourglass, Minus, Scale, Share2, ShieldCheck } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { AppealSheet } from '../components/Appeals'
import { Frame, HideButton, PickerTitle } from '../components/Frame'
import { Arch } from '../components/Gate'
import { Guide } from '../components/Guide'
import { ResultPicker } from '../components/RecordPicker'
import { Sheet } from '../components/Sheet'
import { Block, Button, Count, Row, Secret, printPage } from '../components/ui'
import { ResultDocument } from '../documents/ResultDocument'
import type { AppealResult } from '../lib/api'
import { useShared } from '../lib/context'
import { NOUN, counted, fmtDate, formatCode, itemKey, keepNumber, stageLabel, yearLabel } from '../lib/format'
import { latestPublished, verifyUrl } from '../lib/logic'
import type { Item, NewAppeal, PortalData, ResultRow, Scope, StudentRecord } from '../lib/types'
import { RESULT_TEXT, TERM_TEXT, awaiting, resultName, resultView, rowNote, type ResultView } from '../lib/view'

type ResultItem = Extract<Item, { kind: 'results' }>

export function Results({
  data,
  index,
  scope,
  onPick,
  seen,
  markSeen,
  onAppeal,
}: {
  data: PortalData
  index: number
  scope: Scope
  onPick: (index: number, scope: Scope) => void
  seen: Set<string>
  markSeen: (k: string[]) => void
  onAppeal: (a: NewAppeal) => Promise<AppealResult>
}) {
  const rec = data.records[index]
  const item = rec.items.find((x): x is ResultItem => x.kind === 'results' && x.term === scope)
  const [picking, setPicking] = useState(false)
  const pick = (i: number, s: Scope) => {
    setPicking(false)
    onPick(i, s)
  }

  // تنفتح البوابة أول مرة تُفتح فيها نتيجة جديدة. يُحفظ ذلك قبل أن يجعلها العرض مقروءة
  const key = item ? itemKey(rec, item) : null
  const unopened = useRef(new Map<string, boolean>())
  if (key && !unopened.current.has(key)) unopened.current.set(key, !seen.has(key))
  const [, redraw] = useState(0)
  const opening = !!key && unopened.current.get(key) === true
  useEffect(() => {
    if (key) markSeen([key])
  }, [key, markSeen])

  const bar = (
    <>
      <PickerTitle title={rec.withheld ? 'النتيجة' : RESULT_TEXT[scope]} sub={`${stageLabel(rec.stage)} ${yearLabel(rec.year)}`} onClick={() => setPicking(true)} />
      {item && <HideButton />}
    </>
  )
  return (
    <>
      {item ? (
        <ResultScreen
          key={key}
          bar={bar}
          data={data}
          rec={rec}
          item={item}
          opening={opening}
          onOpened={() => {
            unopened.current.set(key!, false)
            redraw((n) => n + 1)
          }}
          onAppeal={onAppeal}
        />
      ) : (
        <NoResult bar={bar} data={data} rec={rec} seen={seen} onPick={pick} />
      )}
      {picking && <ResultPicker records={data.records} index={index} scope={scope} seen={seen} onPick={pick} onClose={() => setPicking(false)} />}
    </>
  )
}

/** لا نتيجة في هذا العام: محجوبة، أو بانتظار الإعلان. وإن وُجدت نتيجة في عام آخر فالطريق إليها هنا */
function NoResult({ bar, data, rec, seen, onPick }: { bar: React.ReactNode; data: PortalData; rec: StudentRecord; seen: Set<string>; onPick: (i: number, s: Scope) => void }) {
  const other = latestPublished(data.records, seen)
  return (
    <Frame bar={bar}>
      <Arch eyebrow={`نتيجة ${stageLabel(rec.stage)}`} headline={rec.status !== 'active' ? awaiting(rec) : rec.withheld ? 'محجوبة مؤقتاً' : 'لم تُعلن بعد'} data-empty>
        {rec.withheld ? (
          <div className="mt-2 text-muted">
            {rec.withheld_note && <p className="whitespace-pre-line text-ink">{rec.withheld_note}</p>}
            <p>تظهر النتيجة هنا فور رفع الحجب. والسعي المنشور باقٍ في شاشة «السعي».</p>
          </div>
        ) : (
          <p className="mt-2 text-muted">{rec.status === 'active' ? 'تظهر هنا فور اعتمادها ونشرها من اللجنة الامتحانية.' : 'لا نتيجة لهذا العام. للاستفسار: مقرر القسم.'}</p>
        )}
      </Arch>
      {other && (
        <Block title={data.records[other.index] === rec ? 'نتيجة أخرى منشورة' : 'نتيجة منشورة في عام آخر'}>
          <ul className="rows">
            <Row name="other-year" title={resultName(other)} sub={yearLabel(other.rec.year)} onClick={() => onPick(other.index, other.item.term)} />
          </ul>
        </Block>
      )}
    </Frame>
  )
}

function ResultScreen({
  bar,
  data,
  rec,
  item,
  opening,
  onOpened,
  onAppeal,
}: {
  bar: React.ReactNode
  data: PortalData
  rec: StudentRecord
  item: ResultItem
  opening: boolean
  onOpened: () => void
  onAppeal: (a: NewAppeal) => Promise<AppealResult>
}) {
  const { hidden } = useShared()
  const v = resultView(item.data, rec)
  const [open, setOpen] = useState<'proof' | 'guide' | 'appeal' | null>(null)
  const close = () => setOpen(null)
  return (
    <>
      <Frame bar={bar} lit={v.passed && !hidden} opening={opening} onOpened={onOpened}>
        <Answer v={v} statusText={item.data.statusText} />
        <p className="px-4 pt-4">
          <b className="block">{rec.full_name}</b>
          <span className="block text-xs text-muted">{rec.department}</span>
        </p>

        {v.failed.length > 0 && !hidden && (
          <Block
            data-block="failed"
            title={
              <>
                {v.failedTitle} <Count n={v.failed.length} tone={v.tone === 'fail' ? 'bad' : 'warn'} />
              </>
            }
          >
            {v.next && <p className="pb-2 text-muted">{v.next}</p>}
            <ul className="rows">
              {v.failed.map((r) => (
                <SubjectRow key={`${r.term} ${r.name}`} r={r} place={TERM_TEXT[r.term]} tone={v.tone === 'fail' ? 'bad' : 'warn'} />
              ))}
            </ul>
          </Block>
        )}

        {/* عند الإخفاء تعود كل مادة إلى فصلها، فلا يُستدل من ترتيبها على الحالة */}
        {(hidden ? item.data.sections.map((s) => ({ term: s.term, title: TERM_TEXT[s.term], label: s.label, rows: s.rows })) : v.sections).map(
          (s) =>
            s.rows.length > 0 && (
              <Block
                key={s.term}
                title={v.failed.length && !hidden ? `مواد ${s.title} المجتازة` : s.title}
                end={(s.label || hidden) && <Secret hidden={hidden}>{s.label}</Secret>}
              >
                <ul className="rows">
                  {s.rows.map((r) => (
                    <SubjectRow key={r.name} r={r} />
                  ))}
                </ul>
              </Block>
            ),
        )}
        {item.term !== 0 && <p className="px-4 pt-3 text-muted">هذه نتيجة فصل واحد؛ والنتيجة النهائية من مواد الفصلين معاً.</p>}

        <div className="px-4 pt-8">
          <ul className="rows">
            <Row name="proof" icon={<ShieldCheck className={ICON} aria-hidden />} title="إثبات النتيجة" sub="رمز التحقق، والمشاركة، وملف PDF" onClick={() => setOpen('proof')} />
            {data.appeals_open && <Row name="appeal" icon={<Scale className={ICON} aria-hidden />} title="طلب إعادة النظر في درجة" onClick={() => setOpen('appeal')} />}
            <Row name="guide" icon={<BookOpen className={ICON} aria-hidden />} title="كيف تُقرأ النتيجة؟" onClick={() => setOpen('guide')} />
          </ul>
        </div>
        <p className="num px-4 pt-4 text-center text-xs text-muted">معتمدة من اللجنة الامتحانية · {fmtDate(item.published_at)}</p>
      </Frame>
      {open === 'proof' && <Proof data={data} rec={rec} item={item} onClose={close} />}
      {open === 'guide' && <Guide onClose={close} />}
      {open === 'appeal' && <AppealSheet data={data} rec={rec} item={item} onCreate={onAppeal} onClose={close} />}
      <ResultDocument data={data} rec={rec} result={item.data} publishedAt={item.published_at} />
    </>
  )
}

const ICON = 'size-6 shrink-0'

/** جواب «هل نجحت؟»: الحالة بأكبر خط، ثم التقدير العام والدور والوحدات. الهيكل نفسه لكل الحالات */
function Answer({ v, statusText }: { v: ResultView; statusText: string }) {
  const { hidden, toggleHidden } = useShared()
  if (hidden)
    return (
      <Arch eyebrow="حالة الطالب" headline="النتيجة مخفية" data-hidden>
        <Button kind="quiet" icon={<Eye className="size-6" aria-hidden />} onClick={toggleHidden}>
          إظهار النتيجة
        </Button>
      </Arch>
    )
  const Mark = v.passed ? Check : v.tone === 'fail' ? Minus : Hourglass
  // العبارة الطويلة («النتيجة غير مكتملة») ليست كلمة تملأ القوس
  const long = v.word.length > 6
  return (
    <div className="arch arch-answer" data-answer={v.tone}>
      <span className="answer-mark" data-passed={v.passed} aria-hidden>
        <Mark className="size-5" strokeWidth={3} />
      </span>
      <p className={long ? 'answer-word is-long' : 'answer-word'} role="heading" aria-level={2} aria-label={`حالة الطالب: ${statusText}`}>
        {v.word}
        {v.qualifier && <span className="answer-qualifier">{v.qualifier}</span>}
      </p>
      <p className="font-medium">{v.line}</p>
      <dl className="facts">
        {v.grade && (
          <div>
            <dt>التقدير العام</dt>
            <dd>{v.grade}</dd>
          </div>
        )}
        <div>
          <dt>الدور</dt>
          <dd>{v.round}</dd>
        </div>
        <div>
          <dt>المجموع</dt>
          <dd className="num">{v.units}</dd>
        </div>
      </dl>
    </div>
  )
}

function SubjectRow({ r, place, tone }: { r: ResultRow; place?: string; tone?: 'warn' | 'bad' }) {
  const { hidden } = useShared()
  const sub = [r.units == null ? null : counted(r.units, NOUN.unit), place, hidden ? null : rowNote(r)].filter(Boolean).join(' · ')
  return (
    <Row
      title={keepNumber(r.name)}
      sub={sub}
      end={
        <b className={tone && `is-${tone}-text`}>
          <Secret hidden={hidden}>{r.label}</Secret>
        </b>
      }
    />
  )
}

/** إثبات النتيجة لجهة أخرى: الرمز، والرابط، والملف. الترويسة والختم وQR في الملف وصفحة التحقق وحدهما */
function Proof({ data, rec, item, onClose }: { data: PortalData; rec: StudentRecord; item: ResultItem; onClose: () => void }) {
  const { notify } = useShared()
  const link = verifyUrl(data.exam_url, rec.verify_code)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link!)
      notify('نُسخ رابط التحقق')
    } catch {
      notify('تعذر النسخ في هذا المتصفح')
    }
  }
  const share = async () => {
    try {
      await navigator.share({ title: 'التحقق من النتيجة', text: `التحقق من نتيجة ${rec.full_name}، ${data.college.college_name}`, url: link! })
    } catch {
      /* أُلغيت المشاركة */
    }
  }
  return (
    <Sheet title="إثبات النتيجة" onClose={onClose}>
      {rec.verify_code && (
        <>
          <p className="plate num" dir="ltr">
            {formatCode(rec.verify_code)}
          </p>
          <p className="py-2 text-xs text-muted">رمز التحقق. رابطه يفتح النتيجة في موقع اللجنة الامتحانية مباشرة، لأي جهة تريد التأكد منها.</p>
        </>
      )}
      <ul className="rows">
        {link && typeof navigator.share === 'function' && <Row icon={<Share2 className={ICON} aria-hidden />} title="مشاركة رابط التحقق" acts onClick={() => void share()} />}
        {link && <Row icon={<Copy className={ICON} aria-hidden />} title="نسخ رابط التحقق" acts onClick={() => void copy()} />}
        {link && <Row icon={<ShieldCheck className={ICON} aria-hidden />} title="فتح صفحة التحقق" href={link} />}
        <Row
          icon={<Download className={ICON} aria-hidden />}
          title="حفظ النتيجة PDF"
          sub="نسخة للاطلاع، عليها الختم ورمز QR"
          acts
          onClick={() => {
            onClose()
            setTimeout(() => printPage(`${RESULT_TEXT[item.term]} ${stageLabel(rec.stage).replace(/\u00a0/g, ' ')} - ${rec.full_name}`), 60)
          }}
        />
      </ul>
      <p className="border-t border-line pt-3 text-xs text-muted">الوثيقة الرسمية تصدر من اللجنة الامتحانية.</p>
    </Sheet>
  )
}
