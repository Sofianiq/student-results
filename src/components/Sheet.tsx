import { X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { IconButton } from './ui'

/** نافذة سفلية: تُغلق بالزر، أو بالنقر خارجها، أو بمفتاح Esc، أو بزر الرجوع في الهاتف. والتنقل بلوحة المفاتيح يبقى داخلها */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  close.current = onClose
  const leaving = useRef(0)
  useEffect(() => {
    const from = document.activeElement as HTMLElement | null
    box.current?.focus()
    const overflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    // زر الرجوع يغلق النافذة لا الشاشة: خطوة في السجل تُستهلك عند الإغلاق
    if (leaving.current) clearTimeout(leaving.current)
    else history.pushState({ sheet: true }, '')
    leaving.current = 0
    let popped = false
    const onPop = () => {
      popped = true
      close.current()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return close.current()
      if (e.key !== 'Tab' || !box.current) return
      const all = [...box.current.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input, select, textarea')]
      const [first, last] = [all[0], all[all.length - 1]]
      if (e.shiftKey && (document.activeElement === first || document.activeElement === box.current)) {
        e.preventDefault()
        last?.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first?.focus()
      }
    }
    addEventListener('popstate', onPop)
    document.addEventListener('keydown', onKey)
    return () => {
      removeEventListener('popstate', onPop)
      document.removeEventListener('keydown', onKey)
      document.documentElement.style.overflow = overflow
      // تُؤجَّل لحظة: إن انتقل الإغلاق إلى شاشة أخرى فالخطوة لم تعد الأخيرة ولا تُسترجع
      if (!popped) leaving.current = window.setTimeout(() => (history.state as { sheet?: boolean } | null)?.sheet && history.back())
      from?.focus?.()
    }
  }, [])
  // خارج البوابة: قصّها يقصّ كل ما في داخلها
  return createPortal(
    <div className="sheet-wrap no-print">
      <div className="sheet-shade" onClick={onClose} aria-hidden />
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={box}>
        <header>
          <h2>{title}</h2>
          <IconButton label="إغلاق" onClick={onClose}>
            <X className="size-[22px]" aria-hidden />
          </IconButton>
        </header>
        <div className="sheet-body">{children}</div>
      </div>
    </div>,
    document.body,
  )
}
