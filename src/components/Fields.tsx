import { Eye, EyeOff } from 'lucide-react'
import { useId, useState, type InputHTMLAttributes, type ReactNode, type Ref } from 'react'
import { latinDigits } from '../lib/format'
import { cx } from './ui'

/** حقل بتسمية ظاهرة دائماً (لا تختفي عند الكتابة) */
export function Labeled({ id, label, hint, children }: { id: string; label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div>
      <label className="field-label" htmlFor={id}>
        {label}
        {hint && <small>{hint}</small>}
      </label>
      {children}
    </div>
  )
}

/** رمز سري مع زر إظهاره */
export function CodeField({ label, hint, invalid, ref, ...rest }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: ReactNode; invalid?: boolean; ref?: Ref<HTMLInputElement> }) {
  const id = useId()
  const [show, setShow] = useState(false)
  return (
    <Labeled id={id} label={label} hint={hint}>
      <div className="field-wrap">
        <input autoCapitalize="none" autoCorrect="off" spellCheck={false} {...rest} id={id} ref={ref} className="field field-code" dir="ltr" type={show ? 'text' : 'password'} aria-invalid={invalid || undefined} />
        <button type="button" className="btn-icon text-muted" onClick={() => setShow(!show)} aria-label={show ? `إخفاء ${label}` : `إظهار ${label}`} aria-pressed={show}>
          {show ? <EyeOff className="size-[22px]" aria-hidden /> : <Eye className="size-[22px]" aria-hidden />}
        </button>
      </div>
    </Labeled>
  )
}

/** عدد أرقام «رقم الدخول» المطبوع في البطاقة */
export const LOGIN_DIGITS = 7

/**
 * رقم الدخول في سبع خانات كما في البطاقة. فوقها حقل واحد حقيقي شفاف، فتعمل لوحة الأرقام واللصق والتعبئة التلقائية
 * والحذف المتتابع، والكتابة من اليسار إلى اليمين.
 */
export function DigitsField({ value, onChange, onComplete, invalid, disabled }: { value: string; onChange: (v: string) => void; onComplete?: () => void; invalid?: boolean; disabled?: boolean }) {
  const id = useId()
  const [focused, setFocused] = useState(false)
  const active = Math.min(value.length, LOGIN_DIGITS - 1)
  return (
    <Labeled id={id} label="رقم الدخول" hint="7 أرقام من البطاقة">
      <div className="digits" dir="ltr" data-invalid={invalid || undefined}>
        {Array.from({ length: LOGIN_DIGITS }, (_, i) => (
          <span key={i} className={cx('digit', focused && i === active && 'is-active')} aria-hidden>
            {value[i]}
          </span>
        ))}
        <input
          id={id}
          dir="ltr"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="username"
          enterKeyHint="next"
          value={value}
          disabled={disabled}
          aria-invalid={invalid || undefined}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          // الحقل شفاف، فلا يرى الطالب موضع المؤشر: يبقى دائماً بعد آخر رقم
          onSelect={(e) => {
            const el = e.currentTarget
            if (el.selectionStart === el.selectionEnd && el.selectionEnd !== el.value.length) el.setSelectionRange(el.value.length, el.value.length)
          }}
          onChange={(e) => {
            const v = latinDigits(e.target.value).replace(/\D/g, '').slice(0, LOGIN_DIGITS)
            onChange(v)
            // بعد اكتمال الرقم ينتقل المؤشر إلى الرمز السري
            if (v.length === LOGIN_DIGITS && v !== value) onComplete?.()
          }}
        />
      </div>
    </Labeled>
  )
}
