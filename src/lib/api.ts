// الاتصال بقاعدة بيانات نظام اللجنة: دوال البوابة وحدها، دون أي مكتبة (طلبات مباشرة خفيفة)
import { DEMO_ACCOUNTS, demoData } from './demo'
import { latinDigits } from './format'
import { APPEAL_MIN_REASON, appealSubjects, openAppealFor } from './logic'
import type { Appeal, ApiResult, NewAppeal, PortalData } from './types'

// يقبل الرابط حتى لو نُسخ مع / أو /rest/v1 في نهايته
const URL_ = (import.meta.env.VITE_SUPABASE_URL as string | undefined)
  ?.trim()
  .replace(/\/+$/, '')
  .replace(/\/rest\/v1$/, '')
const KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim()

/** بدون ربط قاعدة البيانات يعمل التطبيق ببيانات وهمية */
export const isDemo = !URL_ || !KEY

const NETWORK: ApiResult<never> = { ok: false, code: 'network', error: 'تعذر الاتصال بالخادم. تحقق من اتصال الإنترنت ثم أعد المحاولة.' }
/** وصل الطلب إلى الخادم لكنه لم يُنفَّذ (عطل مؤقت أو تحديث في الخدمة): ليست مشكلة في إنترنت الطالب */
const SERVER: ApiResult<never> = { ok: false, code: 'server', error: 'خدمة البوابة غير متاحة مؤقتاً. حاول مرة أخرى بعد قليل.' }
/** مهلة الطلب: على الشبكات الضعيفة لا يبقى التطبيق ينتظر بلا نهاية */
const TIMEOUT_MS = 20_000

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T | typeof NETWORK> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(`${URL_}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: { apikey: KEY!, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
      signal: ctrl.signal,
      cache: 'no-store',
    })
    if (!res.ok) return SERVER
    return (await res.json()) as T
  } catch {
    return NETWORK
  } finally {
    clearTimeout(timer)
  }
}

type LoginResult = ApiResult<{ token: string; data: PortalData }>
type MeResult = ApiResult<{ data: PortalData }>
export type AppealResult = ApiResult<{ appeal: Appeal }>

// ---------- الوضع التجريبي ----------
const DEMO_CODES = 'portal.demo.codes'
const wait = (ms = 350) => new Promise((r) => setTimeout(r, ms))
const demoCodes = (): Record<string, string> => {
  try {
    return JSON.parse(localStorage.getItem(DEMO_CODES) ?? '{}') as Record<string, string>
  } catch {
    return {}
  }
}
const clean = (s: string) => latinDigits(s).replace(/\s/g, '')
const demoCodeOf = (login: string) => demoCodes()[login] ?? DEMO_ACCOUNTS.find((a) => a.login === login)?.code
// طلبات إعادة النظر التي يقدّمها الطالب في الوضع التجريبي تُحفظ في الجهاز
const DEMO_APPEALS = 'portal.demo.appeals'
const demoAppeals = (): Record<string, Appeal[]> => {
  try {
    return JSON.parse(localStorage.getItem(DEMO_APPEALS) ?? '{}') as Record<string, Appeal[]>
  } catch {
    return {}
  }
}
const demoPayload = (login: string): PortalData => {
  const d = demoData(login)
  d.account.code_changed = !!demoCodes()[login]
  d.appeals = [...(demoAppeals()[login] ?? []), ...(d.appeals ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at))
  return d
}

export const api = {
  async login(login: string, code: string): Promise<LoginResult> {
    if (!isDemo) return rpc<LoginResult>('portal_login', { p_login: login, p_code: code })
    await wait()
    const l = clean(login).replace(/\D/g, '')
    if (!demoCodeOf(l) || demoCodeOf(l) !== clean(code)) return { ok: false, code: 'invalid', error: 'رقم الدخول أو الرمز السري غير صحيح.' }
    return { ok: true, token: `demo-${l}`, data: demoPayload(l) }
  },

  async me(token: string): Promise<MeResult> {
    if (!isDemo) return rpc<MeResult>('portal_me', { p_token: token })
    await wait(200)
    const l = token.replace('demo-', '')
    if (!demoCodeOf(l)) return { ok: false, code: 'session', error: 'انتهت الجلسة. سجّل الدخول مجدداً.' }
    return { ok: true, data: demoPayload(l) }
  },

  async changeCode(token: string, current: string, next: string): Promise<ApiResult> {
    if (!isDemo) return rpc<ApiResult>('portal_change_code', { p_token: token, p_current: current, p_new: next })
    await wait()
    const l = token.replace('demo-', '')
    if (demoCodeOf(l) !== clean(current)) return { ok: false, code: 'invalid', error: 'الرمز الحالي غير صحيح.' }
    if (clean(next).length < 6) return { ok: false, code: 'weak', error: 'الرمز الجديد يجب ألا يقل عن 6 خانات.' }
    localStorage.setItem(DEMO_CODES, JSON.stringify({ ...demoCodes(), [l]: clean(next) }))
    return { ok: true }
  },

  /** تقديم طلب إعادة النظر في درجة مادة منشورة للطالب */
  async createAppeal(token: string, a: NewAppeal): Promise<AppealResult> {
    if (!isDemo)
      return rpc<AppealResult>('portal_appeal_create', { p_token: token, p_student_id: a.student_id, p_term: a.term, p_kind: a.kind, p_subject: a.subject, p_reason: a.reason })
    await wait()
    const l = token.replace('demo-', '')
    if (!demoCodeOf(l)) return { ok: false, code: 'session', error: 'انتهت الجلسة. سجّل الدخول مجدداً.' }
    const d = demoPayload(l)
    if (!d.appeals_open) return { ok: false, code: 'closed', error: 'باب طلبات إعادة النظر مغلق حالياً. تابع إعلانات اللجنة الامتحانية.' }
    const rec = d.records.find((r) => r.student_id === a.student_id)
    if (!rec) return { ok: false, code: 'invalid', error: 'تعذر تقديم الطلب لهذا السجل.' }
    if (a.kind === 'results' && rec.withheld) return { ok: false, code: 'invalid', error: 'نتيجتك محجوبة مؤقتاً؛ راجع اللجنة الامتحانية.' }
    const item = rec.items.find((x) => x.kind === a.kind && x.term === a.term)
    const subject = a.subject.trim()
    if (!item || !appealSubjects(item).includes(subject)) return { ok: false, code: 'invalid', error: 'المادة غير موجودة في ما نُشر لك.' }
    const reason = a.reason.trim().replace(/\s+/g, ' ').slice(0, 1000)
    if (reason.length < APPEAL_MIN_REASON) return { ok: false, code: 'weak', error: 'اكتب سبب الطلب بوضوح (10 أحرف على الأقل).' }
    if (openAppealFor(d.appeals, { student_id: rec.student_id, term: a.term, kind: a.kind }, subject))
      return { ok: false, code: 'duplicate', error: 'لديك طلب قائم لهذه المادة؛ انتظر رد اللجنة الامتحانية.' }
    const mine = demoAppeals()[l] ?? []
    if (mine.filter((x) => Date.now() - new Date(x.created_at).getTime() < 86400_000).length >= 10) return { ok: false, code: 'locked', error: 'طلبات كثيرة خلال يوم واحد. حاول غداً.' }
    const appeal: Appeal = { id: `demo-${Date.now().toString(36)}`, student_id: rec.student_id, term: a.term, kind: a.kind, subject_name: subject, reason, status: 'pending', response: null, created_at: new Date().toISOString(), handled_at: null }
    localStorage.setItem(DEMO_APPEALS, JSON.stringify({ ...demoAppeals(), [l]: [appeal, ...mine] }))
    return { ok: true, appeal }
  },

  /** الطالب فتح إعلانات: {معرّف الإعلان: رقم النسخة}، ليُعرف كم طالباً اطّلع عليه */
  async announcementsSeen(token: string, seen: Record<string, number>): Promise<boolean> {
    if (isDemo) return true
    return (await rpc<ApiResult>('portal_announcements_seen', { p_token: token, p_seen: seen })).ok
  },

  /** اشتراك هذا الهاتف في إشعارات الإعلانات */
  async pushSave(token: string, sub: { endpoint: string; p256dh: string; auth: string }): Promise<ApiResult> {
    return isDemo ? { ok: true } : rpc<ApiResult>('portal_push_save', { p_token: token, p_sub: sub })
  },
  async pushRemove(token: string): Promise<void> {
    if (!isDemo) await rpc('portal_push_remove', { p_token: token })
  },

  async logout(token: string): Promise<void> {
    if (!isDemo) await rpc('portal_logout', { p_token: token })
  },
}
