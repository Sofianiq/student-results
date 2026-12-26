import { LogIn, QrCode } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { CodeField, DigitsField, LOGIN_DIGITS } from '../components/Fields'
import { Gate } from '../components/Gate'
import { Button, Notice } from '../components/ui'
import { isDemo } from '../lib/api'
import { DEMO_ACCOUNTS } from '../lib/demo'
import { parseLoginHash } from '../lib/logic'
import type { ApiResult } from '../lib/types'

/** ما يفعله الطالب بعد رسالة الخطأ */
const HELP: Partial<Record<string, string>> = {
  invalid: 'يُراجع الرقمان في البطاقة. ومن نسي رمزه يُصدر له مقرر القسم رمزاً جديداً.',
  network: 'يُتأكد من الإنترنت ثم تُعاد المحاولة.',
}

/** شاشة الدخول: القوس والشعار واسم التطبيق، ثم رقم الدخول والرمز والزر وشرح QR، كلها دون تمرير */
export function Login({ onSignIn, notice, hash }: { onSignIn: (login: string, code: string) => Promise<ApiResult>; notice: string | null; hash: string }) {
  const [login, setLogin] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<{ text: string; help?: string; field?: 'login' | 'code' | 'both' } | null>(notice ? { text: notice } : null)
  const codeRef = useRef<HTMLInputElement>(null)

  const submit = async (l: string, c: string) => {
    if (busy) return
    if (l.replace(/\D/g, '').length < LOGIN_DIGITS) return setError({ text: 'رقم الدخول غير مكتمل.', help: 'سبعة أرقام مطبوعة في البطاقة.', field: 'login' })
    if (!c.trim()) return setError({ text: 'الرمز السري فارغ.', help: 'مطبوع في البطاقة تحت رقم الدخول.', field: 'code' })
    setBusy(true)
    setError(null)
    const r = await onSignIn(l, c)
    setBusy(false)
    if (!r.ok) setError({ text: r.error, help: HELP[r.code], field: r.code === 'invalid' ? 'both' : undefined })
  }

  // الدخول المباشر بمسح رمز QR المطبوع على البطاقة (عند فتح التطبيق، أو وهو مفتوح على شاشة الدخول)
  useEffect(() => {
    const link = parseLoginHash(hash)
    if (!link) return
    // يُحذف الرمز من شريط العنوان فوراً حتى لا يبقى في سجل المتصفح
    window.history.replaceState(null, '', window.location.pathname + window.location.search)
    setLogin(link.login)
    setCode(link.code)
    if (link.code) void submit(link.login, link.code)
    else codeRef.current?.focus()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hash])

  return (
    <div className="app login">
      <header className="login-top">
        <img src="./logo.png" alt="شعار كلية التقنيات الصحية والطبية" width={72} height={72} className="rounded-full" />
      </header>
      <Gate lit>
        <div className="login-body">
          <h1 className="login-name">بوابة الطالب</h1>
          <p className="text-center text-xs text-muted">كلية التقنيات الصحية والطبية، جامعة السراج الأهلية</p>

          <form
            className="grid gap-4 pt-5"
            noValidate
            onSubmit={(e: FormEvent) => {
              e.preventDefault()
              void submit(login, code)
            }}
          >
            <DigitsField value={login} onChange={setLogin} onComplete={() => codeRef.current?.focus()} invalid={error?.field === 'login' || error?.field === 'both'} />
            <CodeField ref={codeRef} label="الرمز السري" autoComplete="current-password" enterKeyHint="go" value={code} onChange={(e) => setCode(e.target.value)} invalid={error?.field === 'code' || error?.field === 'both'} />
            {error && (
              <Notice tone="bad" role="alert">
                <b className="block">{error.text}</b>
                {error.help}
              </Notice>
            )}
            <Button type="submit" busy={busy} icon={<LogIn className="flip size-6" aria-hidden />}>
              دخول
            </Button>
          </form>

          <div className="flex items-start gap-3 pt-5">
            <QrCode className="size-6 shrink-0 text-edge" aria-hidden />
            <div className="min-w-0">
              <p>أو بمسح رمز QR المطبوع في البطاقة بكاميرا الهاتف: يفتح الحساب مباشرة.</p>
              <p className="pt-2 text-xs text-muted">نسيان الرمز: مقرر القسم يُصدر رمزاً جديداً.</p>
            </div>
          </div>

          {isDemo && (
            <section className="mt-6 border-t border-line pt-4">
              <h2 className="font-bold">وضع تجريبي: بيانات وهمية</h2>
              <ul className="rows pt-2">
                {DEMO_ACCOUNTS.map((a) => (
                  <li key={a.login}>
                    <button type="button" className="row" data-demo={a.login} onClick={() => void submit(a.login, a.code)}>
                      <span className="grow">{a.hint}</span>
                      <small className="num" dir="ltr">
                        {a.login} / {a.code}
                      </small>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <p className="pt-8 text-center text-xs text-muted">
            إعداد وتطوير: <b>م.م سفيان محمد</b>
          </p>
        </div>
      </Gate>
    </div>
  )
}
