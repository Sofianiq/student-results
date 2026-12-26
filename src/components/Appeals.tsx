import { ChevronDown, CircleCheck } from 'lucide-react'
import { useEffect, useId, useState, type FormEvent } from 'react'
import type { AppealResult } from '../lib/api'
import { fmtDate, yearLabel } from '../lib/format'
import { APPEAL_MIN_REASON, APPEAL_STATUS_TEXT, appealKey, appealSubjects, openAppealFor, unseenAnswers } from '../lib/logic'
import type { Appeal, Item, NewAppeal, PortalData, StudentRecord } from '../lib/types'
import { RESULT_TEXT, TERM_TEXT } from '../lib/view'
import { Labeled } from './Fields'
import { Sheet } from './Sheet'
import { Block, Button, Notice, Tag } from './ui'

const scopeText = (a: Pick<Appeal, 'term' | 'kind'>) => (a.kind === 'coursework' && a.term !== 0 ? `سعي ${TERM_TEXT[a.term]}` : RESULT_TEXT[a.term])

/** طلب إعادة النظر في درجة مادة: يُفتح من السعي أو النتيجة حين تفتح اللجنة باب الطلبات */
export function AppealSheet({ data, rec, item, onCreate, onClose }: { data: PortalData; rec: StudentRecord; item: Item; onCreate: (a: NewAppeal) => Promise<AppealResult>; onClose: () => void }) {
  const k = { student_id: rec.student_id, term: item.term, kind: item.kind }
  const [subject, setSubject] = useState('')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<{ text: string; field?: 'subject' | 'reason' } | null>(null)
  const [sent, setSent] = useState<Appeal | null>(null)
  const ids = { subject: useId(), reason: useId() }
  const length = reason.trim().replace(/\s+/g, ' ').length

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!subject) return setError({ text: 'المادة غير مختارة.', field: 'subject' })
    if (length < APPEAL_MIN_REASON) return setError({ text: `السبب قصير: ${APPEAL_MIN_REASON} أحرف على الأقل.`, field: 'reason' })
    setBusy(true)
    setError(null)
    const r = await onCreate({ ...k, subject, reason })
    setBusy(false)
    if (!r.ok) return setError({ text: r.error })
    setSent(r.appeal)
  }

  if (sent)
    return (
      <Sheet title="طلب إعادة النظر" onClose={onClose}>
        <div className="grid justify-items-center gap-2 py-4 text-center" role="status">
          <CircleCheck className="size-10 text-ok" aria-hidden />
          <p className="text-md font-bold">استلمت اللجنة الطلب</p>
          <p className="text-muted">المادة: {sent.subject_name}. تظهر حالته ورد اللجنة في «حسابي».</p>
          <Button kind="quiet" className="mt-3 w-full" onClick={onClose}>
            تم
          </Button>
        </div>
      </Sheet>
    )

  return (
    <Sheet title="طلب إعادة النظر" onClose={onClose}>
      <form onSubmit={submit} className="grid gap-4" noValidate>
        <p className="text-muted">
          يُرسل إلى اللجنة الامتحانية لمراجعة درجة مادة في {scopeText(item)} ({yearLabel(rec.year)}). طلب واحد لكل مادة حتى ترد اللجنة.
        </p>
        {data.appeals_note && <Notice>{data.appeals_note}</Notice>}
        <Labeled id={ids.subject} label="المادة">
          <div className="field-wrap">
          <select id={ids.subject} className="field field-select" value={subject} onChange={(e) => setSubject(e.target.value)} aria-invalid={error?.field === 'subject' || undefined}>
            <option value="">اختيار المادة…</option>
            {appealSubjects(item).map((n) => {
              const pending = !!openAppealFor(data.appeals, k, n)
              return (
                <option key={n} value={n} disabled={pending}>
                  {n}
                  {pending ? ' (طلب قائم)' : ''}
                </option>
              )
            })}
          </select>
          <ChevronDown className="field-caret size-6" aria-hidden />
          </div>
        </Labeled>
        <Labeled id={ids.reason} label="سبب الطلب" hint={<span className="num" dir="ltr">{length} / 1000</span>}>
          <textarea
            id={ids.reason}
            className="field"
            rows={4}
            maxLength={1000}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="مثال: درجة الامتحان النهائي لا تتناسب مع الإجابات، والمطلوب مراجعة ورقة الإجابة."
            aria-invalid={error?.field === 'reason' || undefined}
          />
        </Labeled>
        {error && (
          <Notice tone="bad" role="alert">
            {error.text}
          </Notice>
        )}
        <Button type="submit" busy={busy}>
          إرسال الطلب
        </Button>
      </form>
    </Sheet>
  )
}

const STATUS: Record<Appeal['status'], string> = { pending: 'text-muted', reviewing: 'text-ink', accepted: 'text-ok', rejected: 'text-bad' }

/** طلبات الطالب مع حالتها ورد اللجنة */
export function AppealList({ data, seen, markSeen }: { data: PortalData; seen: Set<string>; markSeen: (k: string[]) => void }) {
  const appeals = data.appeals ?? []
  // الردود الجديدة تبقى موسومة طوال هذه الزيارة، ثم تُسجَّل مقروءة
  const [fresh, setFresh] = useState<Set<string>>(() => new Set())
  useEffect(() => {
    const unseen = unseenAnswers(data.appeals, seen)
    if (!unseen.length) return
    setFresh((prev) => new Set([...prev, ...unseen.map((a) => a.id)]))
    markSeen(unseen.map(appealKey))
  }, [data.appeals, seen, markSeen])
  if (!appeals.length && !data.appeals_open) return null
  const yearOf = (id: string) => (data.records.length > 1 ? data.records.find((r) => r.student_id === id)?.year : null)
  return (
    <Block title="طلبات إعادة النظر" data-block="appeals">
      {appeals.length === 0 ? (
        <p className="border-t border-line pt-2 text-muted">لا طلبات. باب الطلبات مفتوح: يُقدَّم الطلب من أسفل شاشة السعي أو النتائج.</p>
      ) : (
        <ul className="rows">
          {appeals.map((a) => {
            const year = yearOf(a.student_id)
            return (
              <li key={a.id} className="py-3" data-appeal-status={a.status}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0">
                    {a.subject_name}
                    {fresh.has(a.id) && <Tag>رد جديد</Tag>}
                  </span>
                  <b className={`shrink-0 ${STATUS[a.status]}`}>{APPEAL_STATUS_TEXT[a.status]}</b>
                </div>
                <small className="num block text-xs text-muted">
                  {scopeText(a)}
                  {year ? ` ${yearLabel(year)}` : ''} · {fmtDate(a.created_at)}
                </small>
                <p className="pt-1 whitespace-pre-line text-muted">{a.reason}</p>
                {a.response && (
                  <div className="quote">
                    <b className="num block text-xs">رد اللجنة الامتحانية{a.handled_at ? ` · ${fmtDate(a.handled_at)}` : ''}</b>
                    <p className="whitespace-pre-line">{a.response}</p>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </Block>
  )
}
