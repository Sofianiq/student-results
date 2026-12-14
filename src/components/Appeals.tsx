import { CheckCircle2, MessageSquareText, Scale } from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import type { AppealResult } from '../lib/api'
import { SCOPE_LABEL, fmtDate, yearLabel } from '../lib/format'
import { APPEAL_MIN_REASON, APPEAL_STATUS_TEXT, appealKey, appealSubjects, openAppealFor, unseenAnswers } from '../lib/logic'
import type { Appeal, Item, NewAppeal, PortalData, StudentRecord } from '../lib/types'
import { Sheet } from './Guide'
import { Spinner, cx } from './ui'

const STATUS_CHIP: Record<Appeal['status'], string> = {
  pending: 'bg-gold-soft text-gold-text',
  reviewing: 'bg-navy-soft text-navy-text',
  accepted: 'bg-ok-soft text-ok',
  rejected: 'bg-bad-soft text-bad',
}

const scopeText = (a: Pick<Appeal, 'term' | 'kind'>) => (a.term === 0 ? 'النتيجة السنوية' : `${a.kind === 'coursework' ? 'سعي' : 'نتيجة'} ${SCOPE_LABEL[a.term]}`)

/** زر «طلب إعادة النظر» أسفل السعي أو النتيجة: يظهر فقط حين تفتح اللجنة باب الطلبات */
export function AppealButton({ data, rec, item, onCreate }: { data: PortalData; rec: StudentRecord; item: Item; onCreate: (a: NewAppeal) => Promise<AppealResult> }) {
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  if (!data.appeals_open) return null
  return (
    <>
      <button type="button" className="btn-soft no-print w-full" onClick={() => setOpen(true)} data-appeal-open>
        <Scale className="size-4" /> طلب إعادة النظر في درجة مادة
      </button>
      <Sheet open={open} onClose={close} title="طلب إعادة النظر" icon={<Scale className="size-5" />}>
        <AppealForm key={`${rec.student_id}|${item.kind}|${item.term}`} data={data} rec={rec} item={item} onCreate={onCreate} onDone={close} />
      </Sheet>
    </>
  )
}

function AppealForm({ data, rec, item, onCreate, onDone }: { data: PortalData; rec: StudentRecord; item: Item; onCreate: (a: NewAppeal) => Promise<AppealResult>; onDone: () => void }) {
  const subjects = appealSubjects(item)
  const k = { student_id: rec.student_id, term: item.term, kind: item.kind }
  const [subject, setSubject] = useState('')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState<Appeal | null>(null)
  const length = reason.trim().replace(/\s+/g, ' ').length

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!subject) return setError('اختر المادة التي تريد إعادة النظر في درجتها.')
    if (length < APPEAL_MIN_REASON) return setError('اكتب سبب الطلب بوضوح (10 أحرف على الأقل).')
    setBusy(true)
    setError(null)
    const r = await onCreate({ ...k, subject, reason })
    setBusy(false)
    if (!r.ok) return setError(r.error)
    setSent(r.appeal)
  }

  if (sent)
    return (
      <div className="py-4 text-center" role="status">
        <div className="mx-auto mb-3 flex size-14 items-center justify-center rounded-full bg-ok-soft text-ok">
          <CheckCircle2 className="size-7" />
        </div>
        <h3 className="display text-xl">استلمت اللجنة طلبك</h3>
        <p className="mx-auto mt-1.5 max-w-xs text-sm leading-relaxed text-muted">
          طلب إعادة النظر في «{sent.subject_name}». تابع حالته ورد اللجنة من تبويب «حسابي».
        </p>
        <button type="button" className="btn-soft mt-4" onClick={onDone}>
          حسناً
        </button>
      </div>
    )

  return (
    <form onSubmit={submit} className="space-y-3.5" noValidate>
      <p className="text-sm leading-relaxed text-muted">
        يُرسل الطلب إلى اللجنة الامتحانية لمراجعة درجة المادة في {scopeText(item)} ({yearLabel(rec.year)}). يمكنك تقديم طلب واحد لكل مادة حتى ترد اللجنة عليه.
      </p>
      {data.appeals_note && <p className="rounded-2xl border border-gold/40 bg-gold-soft px-4 py-3 text-sm leading-relaxed whitespace-pre-line text-gold-text">{data.appeals_note}</p>}
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold">المادة</span>
        <select className="field text-base" value={subject} onChange={(e) => setSubject(e.target.value)} aria-label="المادة">
          <option value="">اختر المادة…</option>
          {subjects.map((n) => {
            const pending = !!openAppealFor(data.appeals, k, n)
            return (
              <option key={n} value={n} disabled={pending}>
                {n}
                {pending ? ' (طلب قائم)' : ''}
              </option>
            )
          })}
        </select>
      </label>
      <label className="block">
        <span className="mb-1.5 flex items-center justify-between text-sm font-semibold">
          سبب الطلب
          <span className={cx('tabular text-xs font-normal', length < APPEAL_MIN_REASON ? 'text-faint' : 'text-ok')}>{length} / 1000</span>
        </span>
        <textarea
          className="field h-auto! py-3 text-base leading-relaxed"
          rows={4}
          maxLength={1000}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="مثلاً: أعتقد أن درجة الامتحان النهائي لا تتناسب مع إجاباتي، أرجو مراجعة ورقة الإجابة."
          aria-label="سبب الطلب"
        />
      </label>
      {error && (
        <div role="alert" className="rounded-xl bg-bad-soft px-4 py-3 text-sm font-medium text-bad">
          {error}
        </div>
      )}
      <button type="submit" className="btn-primary" disabled={busy}>
        {busy && <Spinner className="size-5" />} إرسال الطلب
      </button>
    </form>
  )
}

/** «طلباتي»: كل طلبات إعادة النظر مع حالتها ورد اللجنة */
export function AppealList({ data, seen, markSeen }: { data: PortalData; seen: Set<string>; markSeen: (k: string[]) => void }) {
  const appeals = data.appeals ?? []
  // الردود الجديدة تبقى موسومة «رد جديد» طوال هذه الزيارة، ثم تُسجَّل مقروءة
  const [fresh, setFresh] = useState<Set<string>>(() => new Set())
  useEffect(() => {
    const unseen = unseenAnswers(data.appeals, seen)
    if (!unseen.length) return
    setFresh((prev) => new Set([...prev, ...unseen.map((a) => a.id)]))
    markSeen(unseen.map(appealKey))
  }, [data.appeals, seen, markSeen])
  if (!appeals.length && !data.appeals_open) return null
  const multiYear = data.records.length > 1
  const yearOf = (id: string) => data.records.find((r) => r.student_id === id)?.year
  return (
    <section className="card rise overflow-hidden" data-appeals>
      <h2 className="flex items-center gap-2 px-5 pt-4 pb-2 font-bold">
        <Scale className="size-4.5 text-gold" /> طلبات إعادة النظر
      </h2>
      {appeals.length === 0 ? (
        <p className="px-5 pb-4 text-sm leading-relaxed text-muted">
          لم تقدّم أي طلب. باب الطلبات مفتوح حالياً: يمكنك تقديم طلب من صفحة «السعي» أو «النتائج» إذا كان لديك اعتراض على درجة مادة.
        </p>
      ) : (
        <ul>
          {appeals.map((a) => {
            const year = multiYear ? yearOf(a.student_id) : null
            return (
              <li key={a.id} className="border-t border-line px-5 py-3.5" data-appeal-status={a.status}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-semibold leading-snug">{a.subject_name}</div>
                    <div className="mt-0.5 text-xs text-muted">
                      {scopeText(a)}
                      {year ? ` — ${yearLabel(year)}` : ''} · {fmtDate(a.created_at)}
                    </div>
                  </div>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    <span className={cx('chip', STATUS_CHIP[a.status])}>{APPEAL_STATUS_TEXT[a.status]}</span>
                    {fresh.has(a.id) && <span className="text-[11px] font-bold text-gold-text">رد جديد</span>}
                  </span>
                </div>
                <p className="mt-2 text-sm leading-relaxed whitespace-pre-line text-muted">{a.reason}</p>
                {a.response && (
                  <div className={cx('mt-2.5 rounded-2xl px-4 py-3 text-sm leading-relaxed', a.status === 'rejected' ? 'bg-bad-soft' : a.status === 'accepted' ? 'bg-ok-soft' : 'bg-navy-soft')}>
                    <div className="mb-0.5 flex items-center gap-1.5 text-xs font-bold text-navy-text">
                      <MessageSquareText className="size-3.5" /> رد اللجنة الامتحانية{a.handled_at ? ` · ${fmtDate(a.handled_at)}` : ''}
                    </div>
                    <p className="whitespace-pre-line text-ink">{a.response}</p>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
