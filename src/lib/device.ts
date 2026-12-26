// خصائص الجهاز: المظهر، وإخفاء الدرجات، وتثبيت التطبيق على الشاشة الرئيسية
import { useCallback, useEffect, useState } from 'react'

const THEME = 'portal.theme'
export type ThemeChoice = 'auto' | 'light' | 'dark'
/** لون شريط النظام: لون الحقل في كل وضع (الرمز ‎--field في tokens.css) */
const FIELD = { light: '#064a33', dark: '#04100b' }

const readTheme = (): ThemeChoice => {
  try {
    const t = localStorage.getItem(THEME)
    return t === 'light' || t === 'dark' ? t : 'auto'
  } catch {
    return 'auto'
  }
}

/** المظهر: تلقائي (يتبع الجهاز، ويتغير معه والتطبيق مفتوح)، أو فاتح، أو داكن */
export function useTheme() {
  const [theme, setTheme] = useState<ThemeChoice>(readTheme)
  useEffect(() => {
    const system = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'auto' && system.matches)
      document.documentElement.classList.toggle('dark', dark)
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? FIELD.dark : FIELD.light)
    }
    apply()
    system.addEventListener('change', apply)
    return () => system.removeEventListener('change', apply)
  }, [theme])
  const choose = useCallback((t: ThemeChoice) => {
    setTheme(t)
    try {
      if (t === 'auto') localStorage.removeItem(THEME)
      else localStorage.setItem(THEME, t)
    } catch {
      /* التخزين معطل */
    }
  }, [])
  return { theme, choose }
}

const HIDDEN = 'portal.hidden'
/** إخفاء الدرجات والحالة: يبقى على هذا الجهاز حتى يُظهرها الطالب */
export function useHidden() {
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem(HIDDEN) === '1'
    } catch {
      return false
    }
  })
  const toggle = useCallback(() => {
    setHidden((h) => {
      try {
        if (h) localStorage.removeItem(HIDDEN)
        else localStorage.setItem(HIDDEN, '1')
      } catch {
        /* التخزين معطل */
      }
      return !h
    })
  }, [])
  return { hidden, toggle }
}

interface InstallEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const DISMISSED = 'portal.install.dismissed'

/** حالة تثبيت التطبيق: زر تثبيت مباشر على أندرويد وكروم، وتعليمات لآيفون */
export function useInstall() {
  const [event, setEvent] = useState<InstallEvent | null>(null)
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(DISMISSED) === '1'
    } catch {
      return false
    }
  })
  const [installed, setInstalled] = useState(
    () => window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true,
  )
  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault()
      setEvent(e as InstallEvent)
    }
    const onInstalled = () => {
      setInstalled(true)
      setEvent(null)
    }
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent)
  const install = useCallback(async () => {
    if (!event) return
    await event.prompt()
    const choice = await event.userChoice
    if (choice.outcome === 'accepted') setInstalled(true)
    setEvent(null)
  }, [event])
  const dismiss = useCallback(() => {
    setDismissed(true)
    try {
      localStorage.setItem(DISMISSED, '1')
    } catch {
      /* ignore */
    }
  }, [])
  return { installed, canPrompt: !!event, ios, dismissed, install, dismiss }
}
