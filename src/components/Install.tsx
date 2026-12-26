import { Download, Share, X } from 'lucide-react'
import { useState } from 'react'
import { useInstall } from '../lib/device'
import { Sheet } from './Sheet'
import { IconButton } from './ui'

/** دعوة التثبيت لمن لم يثبّت التطبيق وحده. في الرئيسية تُغلق، وفي «حسابي» تبقى */
export function InstallRow({ dismissible }: { dismissible?: boolean }) {
  const { installed, canPrompt, ios, dismissed, install, dismiss } = useInstall()
  const [help, setHelp] = useState(false)
  if (installed || (dismissible && (dismissed || (!canPrompt && !ios)))) return null
  return (
    <li className="flex items-center gap-1">
      <button type="button" className="row" onClick={() => (canPrompt ? void install() : setHelp(true))}>
        {!dismissible && <Download className="size-[22px] shrink-0" aria-hidden />}
        <span className="grow">
          تثبيت التطبيق على الهاتف
          <small>يفتح بلمسة، ويعرض آخر البيانات دون إنترنت</small>
        </span>
      </button>
      {dismissible && (
        <IconButton label="إخفاء دعوة التثبيت" onClick={dismiss}>
          <X className="size-5" aria-hidden />
        </IconButton>
      )}
      {help && (
        <Sheet title="تثبيت التطبيق" onClose={() => setHelp(false)}>
          {ios ? (
            <p>
              في متصفح Safari: زر المشاركة <Share className="inline size-5 align-text-bottom" aria-label="المشاركة" /> ثم «إضافة إلى الشاشة الرئيسية».
            </p>
          ) : (
            <p>من قائمة المتصفح (⋮): «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».</p>
          )}
        </Sheet>
      )}
    </li>
  )
}
