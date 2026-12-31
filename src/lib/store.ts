// حالة الجلسة: رمز الجلسة وآخر نسخة من البيانات تُحفظان في الجهاز ليفتح التطبيق فوراً ويعمل دون اتصال
import { useCallback, useEffect, useRef, useState } from 'react'
import { api, type AppealResult } from './api'
import { setClock } from './announce'
import { annKey } from './format'
import { seenOnFirstVisit } from './logic'
import { dropPush } from './push'
import type { Announcement, ApiResult, NewAppeal, PortalData } from './types'

const TOKEN = 'portal.token'
const CACHE = 'portal.data'
const CACHE_AT = 'portal.data.at'
const SEEN = 'portal.seen'
/** إعلانات فُتحت ولم يصل خبرها إلى اللجنة بعد: {المعرّف: النسخة} */
const OPENED = 'portal.opened'

const read = (k: string) => {
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}
const write = (k: string, v: string | null) => {
  try {
    if (v == null) localStorage.removeItem(k)
    else localStorage.setItem(k, v)
  } catch {
    /* التخزين معطل: يعمل التطبيق دون حفظ */
  }
}
const readJson = <T,>(k: string): T | null => {
  try {
    const raw = read(k)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

export interface Session {
  token: string | null
  data: PortalData | null
  /** وقت آخر تحديث ناجح */
  syncedAt: string | null
  loading: boolean
  /** تعذّر التحديث: لا اتصال بالإنترنت، أو الخدمة غير متاحة مؤقتاً (تُعرض آخر نسخة محفوظة في الحالتين) */
  offline: false | 'network' | 'server'
  notice: string | null
  seen: Set<string>
  signIn: (login: string, code: string) => Promise<ApiResult>
  signOut: () => Promise<void>
  refresh: () => Promise<void>
  changeCode: (current: string, next: string) => Promise<ApiResult>
  /** تقديم طلب إعادة النظر؛ يُضاف الطلب فوراً إلى «طلباتي» */
  createAppeal: (a: NewAppeal) => Promise<AppealResult>
  markSeen: (keys: string[]) => void
  /** فتح الطالب إعلاناً: مقروء هنا، ويُبلَّغ به الخادم (وإن كان بلا اتصال فعند عودته) */
  readAnnouncement: (a: Announcement) => void
}

export function useSession(): Session {
  const [token, setToken] = useState<string | null>(() => read(TOKEN))
  const [data, setData] = useState<PortalData | null>(() => (read(TOKEN) ? readJson<PortalData>(CACHE) : null))
  const [syncedAt, setSyncedAt] = useState<string | null>(() => {
    const at = read(CACHE_AT)
    if (data && at) setClock(data.server_time, at)
    return at
  })
  const [loading, setLoading] = useState(false)
  const [offline, setOffline] = useState<false | 'network' | 'server'>(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [seen, setSeen] = useState<Set<string>>(() => new Set(readJson<string[]>(SEEN) ?? []))
  const busy = useRef(false)
  const sent = useRef(new Map<string, number>())
  const lastSync = useRef(0)

  const store = useCallback((t: string | null, d: PortalData | null) => {
    const at = d ? new Date().toISOString() : null
    if (d && at) setClock(d.server_time, at)
    setToken(t)
    setData(d)
    setSyncedAt(at)
    write(TOKEN, t)
    write(CACHE, d ? JSON.stringify(d) : null)
    write(CACHE_AT, at)
  }, [])

  // قاعدة بيانات أقدم لا تعرف هذه الدالة: يبقى الاطلاع محفوظاً على الجهاز وحده
  const report = useCallback(async () => {
    const [t, opened] = [read(TOKEN), readJson<Record<string, number>>(OPENED)]
    if (!t || !opened || !Object.keys(opened).length || !(await api.announcementsSeen(t, opened))) return
    const left = Object.entries(readJson<Record<string, number>>(OPENED) ?? {}).filter(([id, rev]) => (opened[id] ?? 0) < rev)
    write(OPENED, left.length ? JSON.stringify(Object.fromEntries(left)) : null)
  }, [])

  const refresh = useCallback(async () => {
    const t = read(TOKEN)
    if (!t || busy.current) return
    busy.current = true
    setLoading(true)
    try {
      const r = await api.me(t)
      if (r.ok) {
        lastSync.current = Date.now()
        store(t, r.data)
        setOffline(false)
        void report()
      } else if (r.code === 'network' || r.code === 'server') {
        setOffline(r.code)
      } else {
        // انتهت الجلسة أو أُغلقت البوابة: يعود الطالب لصفحة الدخول مع توضيح
        store(null, null)
        void dropPush()
        setNotice(r.error)
      }
    } finally {
      busy.current = false
      setLoading(false)
    }
  }, [store, report])

  // تحديث عند الفتح، وعند العودة للتطبيق، وعند عودة الاتصال
  useEffect(() => {
    void refresh()
    const onVisible = () => document.visibilityState === 'visible' && Date.now() - lastSync.current > 30_000 && void refresh()
    const onOnline = () => void refresh()
    // وصل إشعار والتطبيق مفتوح: الجديد يظهر فوراً
    const onPush = (e: MessageEvent) => (e.data as { type?: string } | null)?.type === 'push' && void refresh()
    navigator.serviceWorker?.addEventListener('message', onPush)
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', onOnline)
    return () => {
      navigator.serviceWorker?.removeEventListener('message', onPush)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', onOnline)
    }
  }, [refresh])

  const signIn = useCallback(
    async (login: string, code: string): Promise<ApiResult> => {
      const r = await api.login(login, code)
      if (r.ok) {
        if (!read(SEEN)) {
          const keys = seenOnFirstVisit(r.data)
          write(SEEN, JSON.stringify(keys))
          setSeen(new Set(keys))
        }
        store(r.token, r.data)
        setNotice(null)
        setOffline(false)
        return { ok: true }
      }
      return r
    },
    [store],
  )

  const signOut = useCallback(async () => {
    const t = read(TOKEN)
    store(null, null)
    write(SEEN, null)
    write(OPENED, null)
    setSeen(new Set())
    void dropPush()
    if (t) await api.logout(t)
  }, [store])

  const changeCode = useCallback(async (current: string, next: string): Promise<ApiResult> => {
    const t = read(TOKEN)
    if (!t) return { ok: false, code: 'session', error: 'انتهت الجلسة. سجّل الدخول مجدداً.' }
    const r = await api.changeCode(t, current, next)
    if (r.ok) setData((d) => (d ? { ...d, account: { ...d.account, code_changed: true } } : d))
    return r
  }, [])

  const createAppeal = useCallback(
    async (a: NewAppeal): Promise<AppealResult> => {
      const t = read(TOKEN)
      if (!t) return { ok: false, code: 'session', error: 'انتهت الجلسة. سجّل الدخول مجدداً.' }
      const r = await api.createAppeal(t, a)
      if (r.ok) {
        setData((d) => {
          if (!d) return d
          const next = { ...d, appeals: [r.appeal, ...(d.appeals ?? []).filter((x) => x.id !== r.appeal.id)] }
          write(CACHE, JSON.stringify(next))
          return next
        })
      } else if (r.code === 'session') {
        store(null, null)
        setNotice(r.error)
      } else if (r.code === 'closed') {
        // أُغلق باب الطلبات (أو البوابة) بعد آخر تحديث: تُحدَّث البيانات ليختفي الزر
        void refresh()
      }
      return r
    },
    [store, refresh],
  )

  const markSeen = useCallback((keys: string[]) => {
    setSeen((prev) => {
      if (keys.every((k) => prev.has(k))) return prev
      const next = new Set(prev)
      keys.forEach((k) => next.add(k))
      write(SEEN, JSON.stringify([...next].slice(-300)))
      return next
    })
  }, [])

  const readAnnouncement = useCallback(
    (a: Announcement) => {
      markSeen([annKey(a)])
      // seen غير موجود: قاعدة بيانات لا تحفظ الاطلاع
      if (a.seen !== false) return
      const [opened, rev] = [readJson<Record<string, number>>(OPENED) ?? {}, a.revision ?? 1]
      if ((sent.current.get(a.id) ?? 0) >= rev) return
      sent.current.set(a.id, rev)
      write(OPENED, JSON.stringify({ ...opened, [a.id]: rev }))
      void report()
    },
    [markSeen, report],
  )

  return { token, data, syncedAt, loading, offline, notice, seen, signIn, signOut, refresh, changeCode, createAppeal, markSeen, readAnnouncement }
}
