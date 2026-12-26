import { ChevronLeft, CircleAlert, CircleCheck, Info, Loader2, TriangleAlert } from 'lucide-react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

/** سهم يتبع اتجاه القراءة */
export const Forward = () => <ChevronLeft className="chevron size-6" aria-hidden />

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cx('spin size-6', className)} aria-hidden />
}

// ---------- الأزرار ----------
type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  kind?: 'primary' | 'quiet' | 'danger' | 'text'
  icon?: ReactNode
  /** يعمل الآن: يبقى مكانه ونصه، ولا يُضغط مرتين */
  busy?: boolean
}
export function Button({ kind = 'primary', icon, busy, disabled, className, children, ...rest }: ButtonProps) {
  return (
    <button type="button" {...rest} className={cx('btn', `btn-${kind}`, className)} disabled={disabled || busy} aria-busy={busy || undefined}>
      {busy ? <Spinner /> : icon}
      {children}
    </button>
  )
}

/** زر بأيقونة: الاسم إلزامي لقارئ الشاشة، ومساحته 48×48 */
export function IconButton({ label, children, className, ...rest }: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label'> & { label: string }) {
  return (
    <button type="button" {...rest} className={cx('btn-icon', className)} aria-label={label}>
      {children}
    </button>
  )
}

// ---------- القوائم ----------
export function Block({ title, end, children, ...rest }: { title?: ReactNode; end?: ReactNode; children: ReactNode; 'data-block'?: string }) {
  return (
    <section className="block-section" {...rest}>
      {title && (
        <h2 className="block-title">
          {title}
          {end && <span className="end">{end}</span>}
        </h2>
      )}
      {children}
    </section>
  )
}

interface RowProps {
  title: ReactNode
  /** وسم «جديد» بعد العنوان، فتبقى بداية العناوين على خط واحد */
  tag?: ReactNode
  sub?: ReactNode
  end?: ReactNode
  icon?: ReactNode
  onClick?: () => void
  href?: string
  /** المختار في قائمة اختيار */
  current?: boolean
  /** لا فعل له: بانتظار النشر */
  idle?: boolean
  /** فعل في المكان (نسخ، مشاركة، حفظ): بلا سهم انتقال */
  acts?: boolean
  expanded?: boolean
  children?: ReactNode
  name?: string
}
/** صف في قائمة. القابل للضغط زر أو رابط، وله سهم؛ وما لا فعل له نص */
export function Row({ title, tag, sub, end, icon, onClick, href, current, idle, acts, expanded, children, name }: RowProps) {
  const body = (
    <>
      {icon}
      <span className="grow">
        {title}
        {tag}
        {sub && <small>{sub}</small>}
      </span>
      {end != null && <span className="end">{end}</span>}
    </>
  )
  return (
    <li data-row={name}>
      {href ? (
        <a className="row" href={href} target="_blank" rel="noreferrer">
          {body}
          <Forward />
        </a>
      ) : onClick ? (
        <button type="button" className="row" onClick={onClick} aria-current={current ? 'true' : undefined} aria-expanded={expanded}>
          {body}
          {current == null && expanded == null && !acts && <Forward />}
        </button>
      ) : (
        <div className={cx('row', idle && 'is-idle')}>{body}</div>
      )}
      {children}
    </li>
  )
}

export const Tag = ({ children = 'جديد' }: { children?: ReactNode }) => <span className="tag">{children}</span>

export const Count = ({ n, tone }: { n: number; tone?: 'warn' | 'bad' }) => <span className={cx('count', tone && `is-${tone}`)}>{n}</span>

// ---------- المبدّل ----------
export function Segmented<T extends string | number>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={String(o.value)} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

// ---------- التنبيه ----------
const NOTICE = { info: Info, ok: CircleCheck, warn: TriangleAlert, bad: CircleAlert }
/** تنبيه داخل الصفحة: لون وأيقونة ونص معاً */
export function Notice({ tone = 'info', children, role }: { tone?: keyof typeof NOTICE; children: ReactNode; role?: 'alert' | 'status' }) {
  const Icon = NOTICE[tone]
  return (
    <div className={cx('notice', `is-${tone}`)} role={role}>
      <Icon className="size-5 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1 text-ink">{children}</div>
    </div>
  )
}

// ---------- إخفاء الدرجات ----------
/** قيمة يخفيها زر العين: نقاط بعدد ثابت، فلا يُستدل من عرضها على القيمة */
export function Secret({ hidden, children }: { hidden: boolean; children: ReactNode }) {
  return hidden ? (
    <span role="img" aria-label="مخفي">
      •••
    </span>
  ) : (
    <>{children}</>
  )
}

/** يفتح نافذة الطباعة/حفظ PDF باسم ملف مفهوم (عنوان الصفحة يصبح اسم الملف) */
export function printPage(title: string) {
  const prev = document.title
  document.title = title
  const restore = () => {
    document.title = prev
    window.removeEventListener('afterprint', restore)
  }
  window.addEventListener('afterprint', restore)
  window.print()
}
