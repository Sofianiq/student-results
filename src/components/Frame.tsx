import { Award, ChevronDown, ClipboardList, Eye, EyeOff, Home as HomeIcon, RefreshCw, UserRound, WifiOff } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useShared } from '../lib/context'
import { fmtDateTime } from '../lib/format'
import { Gate } from './Gate'
import { IconButton, Spinner } from './ui'

/** هيكل كل شاشة: الشريط في الحقل، ثم الصفحة بوابةً. واحد في كل الشاشات */
export function Frame({ bar, children, ...gate }: { bar: ReactNode; lit?: boolean; opening?: boolean; onOpened?: () => void; children: ReactNode }) {
  const { offline, syncedAt } = useShared()
  return (
    <>
      <header className="bar">{bar}</header>
      {offline && (
        <p className="offline num" role="status">
          <WifiOff className="size-[18px] shrink-0" aria-hidden />
          <span>
            {offline === 'server' ? 'تعذر التحديث مؤقتاً' : 'لا يوجد اتصال'}. المعروض آخر نسخة محفوظة{syncedAt ? `: ${fmtDateTime(syncedAt)}` : ''}
          </span>
        </p>
      )}
      <Gate {...gate}>{children}</Gate>
    </>
  )
}

/** عنوان الشاشة زراً يفتح قائمة المراحل */
export function PickerTitle({ title, sub, onClick }: { title: string; sub: string; onClick: () => void }) {
  return (
    <h1>
      <button type="button" className="block min-h-(--touch) py-1" onClick={onClick} aria-haspopup="dialog">
        <span className="flex items-center gap-1">
          {title} <ChevronDown className="size-[22px]" aria-hidden />
        </span>
        <small className="num block text-xs font-normal">{sub}</small>
      </button>
    </h1>
  )
}

/** إخفاء الدرجات والحالة بلمسة: الطالب يفتح التطبيق بين زملائه */
export function HideButton() {
  const { hidden, toggleHidden } = useShared()
  return (
    <IconButton label={hidden ? 'إظهار الدرجات' : 'إخفاء الدرجات'} aria-pressed={hidden} onClick={toggleHidden}>
      {hidden ? <EyeOff className="size-[22px]" aria-hidden /> : <Eye className="size-[22px]" aria-hidden />}
    </IconButton>
  )
}

// ---------- الشريط السفلي ----------
export type Tab = 'home' | 'coursework' | 'results' | 'account'
export const TABS = [
  { id: 'home', label: 'الرئيسية', Icon: HomeIcon },
  { id: 'coursework', label: 'السعي', Icon: ClipboardList },
  { id: 'results', label: 'النتائج', Icon: Award },
  { id: 'account', label: 'حسابي', Icon: UserRound },
] as const satisfies readonly { id: Tab; label: string; Icon: typeof HomeIcon }[]

export function TabBar({ tab, onTab, dots }: { tab: Tab; onTab: (t: Tab) => void; dots: Record<Tab, boolean> }) {
  return (
    <nav className="tabs no-print" aria-label="التنقل">
      {TABS.map(({ id, label, Icon }) => (
        <button key={id} type="button" onClick={() => onTab(id)} aria-current={id === tab ? 'page' : undefined}>
          <span className="relative flex">
            <Icon className="size-[22px]" aria-hidden />
            {dots[id] && <i className="dot" />}
          </span>
          {label}
          {dots[id] && <span className="sr">، جديد</span>}
        </button>
      ))}
    </nav>
  )
}

// ---------- السحب للتحديث ----------
const PULL = 72
/** سحب الصفحة إلى الأسفل من أعلاها يحدّث البيانات. ولمن لا يسحب: زر «تحديث» في الرئيسية */
export function PullToRefresh() {
  const { refresh, loading } = useShared()
  const [y, setY] = useState(0)
  const [asked, setAsked] = useState(false)
  const run = useRef(refresh)
  run.current = refresh
  useEffect(() => {
    let start: number | null = null
    let dist = 0
    const down = (e: TouchEvent) => {
      start = window.scrollY <= 0 && e.touches.length === 1 && !document.querySelector('[role=dialog]') ? e.touches[0].clientY : null
      dist = 0
    }
    const move = (e: TouchEvent) => {
      if (start == null) return
      dist = window.scrollY > 0 ? 0 : Math.max(0, Math.min(PULL + 20, (e.touches[0].clientY - start) * 0.45))
      setY(dist)
    }
    const up = () => {
      if (dist >= PULL) {
        setAsked(true)
        run.current()
      }
      start = null
      dist = 0
      setY(0)
    }
    const on = { passive: true } as const
    addEventListener('touchstart', down, on)
    addEventListener('touchmove', move, on)
    addEventListener('touchend', up)
    addEventListener('touchcancel', up)
    return () => {
      removeEventListener('touchstart', down)
      removeEventListener('touchmove', move)
      removeEventListener('touchend', up)
      removeEventListener('touchcancel', up)
    }
  }, [])
  useEffect(() => {
    if (!loading) setAsked(false)
  }, [loading])
  if (asked && loading)
    return (
      <div className="pull no-print" role="status" aria-label="جارٍ التحديث">
        <Spinner />
      </div>
    )
  if (y < 8) return null
  return (
    <div className="pull no-print" style={{ transform: `translateY(${y - PULL}px) rotate(${y * 3}deg)`, opacity: Math.min(1, y / PULL) }} aria-hidden>
      <RefreshCw className="size-[22px]" />
    </div>
  )
}
