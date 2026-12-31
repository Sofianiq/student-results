// إشعارات الهاتف: الموافقة والاشتراك، وتجديدهما عند كل فتح. الاشتراك تابع لجلسة الدخول، فينتهي بالخروج
import { useCallback, useEffect, useState } from 'react'
import { api, isDemo } from './api'

/** الهاتف المشترك: عنوانه وجزء من رمز الجلسة. وجوده يعني أن الطالب يريد الإشعارات على هذا الجهاز */
const SAVED = 'portal.push'
const HIDE = 'portal.push.hidden'
const get = (k: string) => {
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}
const put = (k: string, v: string | null) => {
  try {
    if (v == null) localStorage.removeItem(k)
    else localStorage.setItem(k, v)
  } catch {
    /* التخزين معطل */
  }
}

/** none لا تُعرض، install آيفون قبل إضافته إلى الشاشة الرئيسية، blocked منعها الطالب من إعدادات الهاتف */
export type PushState = 'none' | 'install' | 'off' | 'on' | 'blocked'
export interface PushEnv {
  key: string | null | undefined
  supported: boolean
  ios: boolean
  standalone: boolean
  permission: NotificationPermission
  saved: boolean
}
export function pushState(e: PushEnv): PushState {
  if (!e.key) return 'none'
  if (e.ios && !e.standalone) return 'install'
  if (!e.supported) return 'none'
  if (e.permission === 'denied') return 'blocked'
  return e.saved && e.permission === 'granted' ? 'on' : 'off'
}
const read = (key: string | null | undefined) =>
  pushState({
    key,
    supported: 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window,
    ios: /iphone|ipad|ipod/i.test(navigator.userAgent) || (/macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1),
    standalone: window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true,
    permission: 'Notification' in window ? Notification.permission : 'denied',
    saved: !!get(SAVED),
  })

const b64 = (b: ArrayBuffer | null) => btoa(String.fromCharCode(...new Uint8Array(b ?? []))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const FAILED = 'تعذر تفعيل الإشعارات. تحقق من اتصال الإنترنت ثم أعد المحاولة.'

/** لا ينتظر بلا نهاية: في التصفح الخاص قد لا يُسجَّل عامل الخدمة */
const ready = () => Promise.race([navigator.serviceWorker.ready, new Promise<never>((_, no) => setTimeout(() => no(new Error('sw')), 10_000))])

async function subscribe(token: string, key: string): Promise<string | null> {
  if (isDemo) {
    put(SAVED, 'demo')
    return null
  }
  const reg = await ready()
  let sub = await reg.pushManager.getSubscription()
  // اشتراك قديم بمفتاح آخر لا تصله إشعارات هذا النظام
  const old = sub?.options?.applicationServerKey
  if (sub && old && b64(old) !== key) {
    await sub.unsubscribe()
    sub = null
  }
  const make = () => reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
  // خدمة الإشعارات قد ترفض أول طلب بعد الموافقة
  sub ??= await make().catch(make)
  // يتجدد كل أسبوع، فيعود الهاتف إلى القائمة إن سقط منها
  const mark = `${token.slice(-8)}|${Math.floor(Date.now() / 6048e5)}|${sub.endpoint}`
  if (get(SAVED) === mark) return null
  const r = await api.pushSave(token, { endpoint: sub.endpoint, p256dh: b64(sub.getKey('p256dh')), auth: b64(sub.getKey('auth')) })
  if (!r.ok) return r.error
  put(SAVED, mark)
  return null
}
/** عند الخروج أو الإيقاف: لا يبقى في الجهاز اشتراك */
export async function dropPush() {
  if (!get(SAVED)) return
  put(SAVED, null)
  try {
    await (await (await navigator.serviceWorker?.getRegistration())?.pushManager?.getSubscription())?.unsubscribe()
  } catch {
    /* حُذف من الخادم مع الجلسة */
  }
}

export interface Push {
  state: PushState
  busy: boolean
  /** يطلب الموافقة ثم يشترك. يعيد رسالة الخطأ إن تعذر */
  enable: () => Promise<string | null>
  disable: () => Promise<void>
  /** الدعوة في الرئيسية أُغلقت */
  hidden: boolean
  hide: () => void
}
export function usePush(token: string | null, key: string | null | undefined): Push {
  const [state, setState] = useState<PushState>(() => read(key))
  const [busy, setBusy] = useState(false)
  const [hidden, setHidden] = useState(() => get(HIDE) === '1')
  // قد يغيّر الطالب الإذن من إعدادات الهاتف ثم يعود. والمتصفح قد يجدد العنوان، فيُبلَّغ الخادم
  useEffect(() => {
    const sync = () => {
      const now = read(key)
      setState(now)
      if (now === 'on' && token && key) subscribe(token, key).catch(() => undefined)
    }
    const visible = () => document.visibilityState === 'visible' && sync()
    sync()
    document.addEventListener('visibilitychange', visible)
    return () => document.removeEventListener('visibilitychange', visible)
  }, [token, key])

  const enable = useCallback(async () => {
    if (!token || !key) return FAILED
    setBusy(true)
    try {
      if ((await Notification.requestPermission()) !== 'granted') return null
      return await subscribe(token, key)
    } catch {
      return FAILED
    } finally {
      setState(read(key))
      setBusy(false)
    }
  }, [token, key])
  const disable = useCallback(async () => {
    setBusy(true)
    if (token) await api.pushRemove(token)
    await dropPush()
    setState(read(key))
    setBusy(false)
  }, [token, key])
  const hide = useCallback(() => (put(HIDE, '1'), setHidden(true)), [])
  return { state, busy, enable, disable, hidden, hide }
}
