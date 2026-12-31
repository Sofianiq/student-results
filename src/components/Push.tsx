import { Bell, BellRing, Share, X } from 'lucide-react'
import { useState } from 'react'
import { useShared } from '../lib/context'
import type { Push } from '../lib/push'
import { Sheet } from './Sheet'
import { Button, IconButton, Spinner } from './ui'

/** إشعارات الهاتف. في الرئيسية دعوة تُغلق لمن لم يفعّلها، وفي «حسابي» تبقى بحالتها */
export function PushRow({ push, dismissible }: { push: Push; dismissible?: boolean }) {
  const { notify } = useShared()
  const [help, setHelp] = useState(false)
  const { state, busy } = push
  if (state === 'none' || (dismissible && (push.hidden || state === 'on' || state === 'blocked'))) return null
  const enable = async () => {
    const error = await push.enable()
    notify(error ?? (Notification.permission === 'granted' ? 'فُعّلت الإشعارات على هذا الهاتف' : 'لم تُفعّل الإشعارات'))
  }
  const sub = { off: 'تصل وإن كان التطبيق مغلقاً', install: 'تعمل بعد إضافة التطبيق إلى الشاشة الرئيسية', on: 'مفعّلة على هذا الهاتف', blocked: 'ممنوعة من إعدادات الهاتف' }[state]
  const Icon = state === 'on' ? BellRing : Bell
  return (
    <li className="flex items-center gap-1" data-push={state}>
      <button type="button" className="row" disabled={busy} aria-busy={busy || undefined} onClick={() => (state === 'off' ? void enable() : setHelp(true))}>
        {busy ? <Spinner /> : <Icon className="size-6 shrink-0" aria-hidden />}
        <span className="grow">
          {state === 'off' ? 'تفعيل إشعارات الإعلانات والامتحانات' : 'إشعارات الإعلانات والامتحانات'}
          <small>{sub}</small>
        </span>
      </button>
      {dismissible && (
        <IconButton label="إخفاء دعوة الإشعارات" onClick={push.hide}>
          <X className="size-5" aria-hidden />
        </IconButton>
      )}
      {help && (
        <Sheet title="إشعارات الهاتف" onClose={() => setHelp(false)}>
          {state === 'install' ? (
            <ol className="list-decimal space-y-2 ps-5">
              <li>
                في متصفح Safari: زر المشاركة <Share className="inline size-5 align-text-bottom" aria-label="المشاركة" /> ثم «إضافة إلى الشاشة الرئيسية».
              </li>
              <li>فتح التطبيق من أيقونته الجديدة، والدخول برقم الدخول والرمز السري.</li>
              <li>من «حسابي»: تفعيل الإشعارات، ثم «السماح».</li>
            </ol>
          ) : state === 'blocked' ? (
            <p>الإشعارات ممنوعة لهذا التطبيق. من إعدادات الهاتف: التطبيقات، ثم المتصفح أو «بوابة الطالب»، ثم الإشعارات، ثم السماح بها.</p>
          ) : (
            <>
              <p className="pb-4">تصل إلى هذا الهاتف إعلانات الكلية ومواعيد الامتحانات وتعديلاتها، ونشر السعي والنتيجة، ورد اللجنة على طلبات إعادة النظر. لا تُذكر في الإشعار درجة ولا حالة. وتتوقف بتسجيل الخروج.</p>
              <Button
                kind="quiet"
                className="w-full"
                busy={busy}
                onClick={() =>
                  void push.disable().then(() => {
                    setHelp(false)
                    notify('أُوقفت الإشعارات على هذا الهاتف')
                  })
                }
              >
                إيقاف الإشعارات
              </Button>
            </>
          )}
        </Sheet>
      )}
    </li>
  )
}
