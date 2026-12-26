import { useRef, useState, type FormEvent } from 'react'
import type { ApiResult } from '../lib/types'
import { CodeField } from './Fields'
import { Sheet } from './Sheet'
import { Button, Notice } from './ui'

const MIN = 6

/** تغيير الرمز السري: ثلاث خانات بتسميات ظاهرة دائماً، وزر إظهار لكل منها */
export function ChangeCode({ onChange, onDone, onClose }: { onChange: (current: string, next: string) => Promise<ApiResult>; onDone: () => void; onClose: () => void }) {
  const [cur, setCur] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<{ text: string; field: 'cur' | 'next' | 'again' } | null>(null)
  const refs = { cur: useRef<HTMLInputElement>(null), next: useRef<HTMLInputElement>(null), again: useRef<HTMLInputElement>(null) }
  const fail = (field: keyof typeof refs, text: string) => {
    setError({ field, text })
    refs[field].current?.focus()
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!cur.trim()) return fail('cur', 'الرمز الحالي فارغ. هو المطبوع في البطاقة ما لم يُغيَّر.')
    if (next.trim().length < MIN) return fail('next', `الرمز الجديد قصير: ${MIN} خانات على الأقل.`)
    if (next !== again) return fail('again', 'التأكيد لا يطابق الرمز الجديد. تُعاد كتابته.')
    setBusy(true)
    setError(null)
    const r = await onChange(cur, next)
    setBusy(false)
    if (!r.ok) return fail(r.code === 'weak' ? 'next' : 'cur', r.error)
    onDone()
  }

  return (
    <Sheet title="تغيير الرمز السري" onClose={onClose}>
      <form onSubmit={submit} className="grid gap-4" noValidate>
        <p className="text-muted">بعد التغيير لا يعود الرمز المطبوع في البطاقة صالحاً.</p>
        <CodeField ref={refs.cur} label="الرمز الحالي" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} invalid={error?.field === 'cur'} />
        <CodeField ref={refs.next} label="الرمز الجديد" hint={`${MIN} خانات على الأقل`} autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} invalid={error?.field === 'next'} />
        <CodeField ref={refs.again} label="تأكيد الرمز الجديد" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} invalid={error?.field === 'again'} />
        {error && (
          <Notice tone="bad" role="alert">
            {error.text}
          </Notice>
        )}
        <Button type="submit" busy={busy}>
          حفظ الرمز الجديد
        </Button>
      </form>
    </Sheet>
  )
}
