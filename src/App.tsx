import { RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Frame, PullToRefresh, TABS, TabBar, type Tab } from './components/Frame'
import { Arch, Gate } from './components/Gate'
import { Button, Spinner } from './components/ui'
import { SharedContext, type Shared } from './lib/context'
import { useHidden, useTheme } from './lib/device'
import { latestPublished, latestResult, noticeOf, parseLoginHash } from './lib/logic'
import { usePush } from './lib/push'
import { useSession } from './lib/store'
import type { Announcement, Scope, Term } from './lib/types'
import { freshOf, latestCoursework } from './lib/view'
import { Account } from './views/Account'
import { AnnouncementView, Announcements, MissingAnnouncement } from './views/Announcements'
import { Coursework } from './views/Coursework'
import { Exams } from './views/Exams'
import { Home } from './views/Home'
import { Login } from './views/Login'
import { Results } from './views/Results'

const tabOf = (hash: string): Tab => TABS.find((t) => hash === `#/${t.id}`)?.id ?? 'home'
/** شاشات تُفتح من الرئيسية: ‎#/news و‎#/news/المعرّف و‎#/exams و‎#/exams/المرحلة */
const pageOf = (hash: string) => /^#\/(news|exams)(?:\/([\w-]+))?$/.exec(hash)
const subscribeHash = (cb: () => void) => {
  window.addEventListener('hashchange', cb)
  return () => window.removeEventListener('hashchange', cb)
}
const NO_RECORDS: never[] = []

export default function App() {
  const s = useSession()
  const push = usePush(s.token, s.data?.push_key)
  const theme = useTheme()
  const hide = useHidden()
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash)
  const tab = tabOf(hash)
  // ما يقرؤه الطالب في السعي وفي النتائج: كل منهما مستقل عن الآخر. null = آخر ما نُشر.
  // السجل برقمه لا بموضعه: قد يُضاف عام جديد في أول السجلات وهو يقرأ
  const [course, setCourse] = useState<{ id: string; term: Term } | null>(null)
  const [result, setResult] = useState<{ id: string; scope: Scope } | null>(null)

  const go = useCallback((t: Tab) => {
    window.location.hash = `#/${t}`
    window.scrollTo({ top: 0 })
  }, [])
  // «رجوع» يعود إلى حيث كان الطالب، كزر الهاتف. ومن فتح رابطاً مباشراً يعود إلى الرئيسية
  const page = pageOf(hash)
  const inside = useRef(false)
  const openPage = useCallback((path: string) => {
    inside.current = true
    window.location.hash = path
    window.scrollTo({ top: 0 })
  }, [])
  // لمس الإشعار والتطبيق مفتوح
  useEffect(() => {
    const onOpen = (e: MessageEvent) => {
      const m = e.data as { type?: string; hash?: string } | null
      if (m?.type === 'open') openPage(m.hash || '#/home')
    }
    navigator.serviceWorker?.addEventListener('message', onOpen)
    return () => navigator.serviceWorker?.removeEventListener('message', onOpen)
  }, [openPage])
  const back = useCallback(() => (inside.current ? history.back() : go('home')), [go])
  const openAnnouncement = useCallback((a: Pick<Announcement, 'id' | 'kind'>) => openPage(a.kind === 'exams' ? '#/exams' : `#/news/${a.id}`), [openPage])

  const records = s.data?.records ?? NO_RECORDS
  const at = (id: string | null | undefined) => records.findIndex((r) => r.student_id === id)
  const latest = latestPublished(records, s.seen)
  // النتيجة المحجوبة للعام الحالي تتقدم على نتيجة قديمة سبق أن اطّلع عليها الطالب
  const firstResult = !latest || (records[0].withheld && !latest.fresh) ? 0 : latest.index
  const lastScope = (i: number): Scope => (records[i] ? (latestResult(records[i])?.term ?? 0) : 0)
  const lastTerm = (i: number): Term => (records[i] && latestCoursework(records[i])?.term) || 1
  const shown = result && at(result.id) >= 0 ? result : { id: records[firstResult]?.student_id, scope: lastScope(firstResult) }
  const reading = course && at(course.id) >= 0 ? course : { id: records[0]?.student_id, term: lastTerm(0) }
  // يثبت المعروض عند فتحه: بعد الاطلاع عليه، أو بعد تحديث، قد يصبح «آخر ما نُشر» غيره، فلا يتبدل ما يقرؤه الطالب
  useEffect(() => {
    if (!records.length) return
    if (tab === 'results' && result !== shown) setResult(shown)
    if (tab === 'coursework' && course !== reading) setCourse(reading)
  })
  const openResult = (i: number, scope = lastScope(i)) => {
    setResult({ id: records[i].student_id, scope })
    go('results')
  }
  const openCoursework = (i: number, term = lastTerm(i)) => {
    setCourse({ id: records[i].student_id, term })
    go('coursework')
  }

  // إشعار نشر أو رد: يفتح السعي أو النتيجة أو الطلب نفسه، والرجوع منه إلى الرئيسية. وما لم يصل إلى الهاتف بعد يُجلب أولاً، مرة واحدة
  const target = page?.[1] === 'news' && page[2] ? noticeOf(page[2]) : null
  const asked = useRef(false)
  useEffect(() => {
    if (!target || !s.data) return void (asked.current = false)
    const index = target.kind === 'appeals' ? -1 : at(target.record)
    const there = target.kind === 'appeals' || records[index]?.items.some((x) => x.kind === target.kind && x.term === target.term)
    if (!there && !asked.current) {
      asked.current = true
      return void s.refresh()
    }
    if (!there && s.loading) return
    asked.current = false
    history.replaceState(null, '', '#/home')
    if (there && target.kind === 'results') openResult(index, target.term)
    else if (there && target.kind === 'coursework') openCoursework(index, target.term)
    else go(target.kind === 'appeals' ? 'account' : target.kind)
  })

  // نقاط الشريط السفلي من المصدر نفسه الذي يقرؤه القوس في الرئيسية
  const dots = useMemo(() => {
    if (!s.data?.records.length) return { home: false, coursework: false, results: false, account: false }
    const f = freshOf(s.data, s.seen)
    return { home: f.announcements.length > 0, coursework: !!f.coursework, results: !!f.result, account: f.answers.length > 0 }
  }, [s.data, s.seen])

  // مسح بطاقة دخول والتطبيق مفتوح: البطاقة نفسها ← الرئيسية، بطاقة طالب آخر ← خروج ثم دخول بها
  const link = parseLoginHash(hash)
  const linkLogin = link?.login
  const currentLogin = s.data?.account.login_id
  const { token, signOut } = s
  useEffect(() => {
    if (!linkLogin || !token) return
    if (currentLogin === linkLogin) window.location.hash = '#/home'
    else void signOut()
  }, [linkLogin, token, currentLogin, signOut])

  // رسالة عابرة
  const [toast, setToast] = useState<{ text: string; n: number } | null>(null)
  const count = useRef(0)
  const notify = useCallback((text: string) => setToast({ text, n: ++count.current }), [])
  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(null), 3200)
    return () => clearTimeout(id)
  }, [toast])

  const refresh = s.refresh
  const shared = useMemo<Shared>(
    () => ({ hidden: hide.hidden, toggleHidden: hide.toggle, notify, offline: s.offline, syncedAt: s.syncedAt, loading: s.loading, refresh: () => void refresh() }),
    [hide.hidden, hide.toggle, notify, s.offline, s.syncedAt, s.loading, refresh],
  )

  // عنوان الصفحة يتبع الشاشة (لقارئ الشاشة وسجل المتصفح)
  const title = !token ? 'بوابة الطالب' : `${page ? { news: 'الإعلانات', exams: 'جدول الامتحانات' }[page[1]] : TABS.find((t) => t.id === tab)!.label} | بوابة الطالب`
  useEffect(() => {
    document.title = title
  }, [title])

  if (!token) {
    return (
      <Login
        hash={hash}
        notice={s.notice}
        onSignIn={async (login, code) => {
          const r = await s.signIn(login, code)
          // بعد الدخول يبدأ الطالب دائماً من الرئيسية، بلا عام اختاره طالب قبله على الجهاز
          if (r.ok) {
            setCourse(null)
            setResult(null)
            window.location.hash = '#/home'
          }
          return r
        }}
      />
    )
  }

  if (!s.data) {
    return (
      <div className="app">
        <div className="bar" />
        <Gate>
          {s.offline ? (
            <Arch role="status" eyebrow="تعذر تحميل البيانات" headline={s.offline === 'server' ? 'البوابة غير متاحة مؤقتاً' : 'لا يوجد اتصال بالإنترنت'}>
              <p className="mt-2 text-muted">{s.offline === 'server' ? 'تُعاد المحاولة بعد قليل.' : 'تظهر البيانات فور عودة الاتصال.'}</p>
              <Button busy={s.loading} icon={<RefreshCw className="size-6" aria-hidden />} onClick={() => void s.refresh()}>
                إعادة المحاولة
              </Button>
            </Arch>
          ) : (
            <Arch role="status" eyebrow={<Spinner className="mx-auto size-8" />} headline="جارٍ تحميل البيانات" />
          )}
        </Gate>
      </div>
    )
  }

  const data = s.data
  const opened = page?.[2] ? data.announcements.find((a) => a.id === page[2]) : undefined
  return (
    <SharedContext value={shared}>
      <div className="app">
        {records.length === 0 ? (
          <>
            <div className="bar">
              <h1>بوابة الطالب</h1>
            </div>
            <Gate>
              <Arch eyebrow={`رقم الدخول ${data.account.login_id}`} headline="لا بيانات لهذا الحساب بعد">
                <p className="mt-2 text-muted">يُراجع مقرر القسم للتأكد من التسجيل في العام الدراسي الحالي.</p>
                <Button kind="quiet" onClick={() => void s.signOut()}>
                  تسجيل الخروج
                </Button>
              </Arch>
            </Gate>
          </>
        ) : page?.[1] === 'exams' || opened?.kind === 'exams' ? (
          <Exams key={hash} data={data} stage={page?.[1] === 'exams' ? Number(page[2]) || undefined : undefined} onRead={s.readAnnouncement} onBack={back} />
        ) : opened ? (
          <AnnouncementView key={opened.id} a={opened} seen={s.seen} onRead={s.readAnnouncement} onBack={back} />
        ) : page?.[2] && (target || s.loading) ? (
          // فُتح من إشعار، وما يفتحه في الطريق
          <Frame bar={<h1>{target ? 'بوابة الطالب' : 'الإعلانات'}</h1>}>
            <Arch role="status" eyebrow={<Spinner className="mx-auto size-8" />} headline={target ? 'جارٍ التحميل' : 'جارٍ تحميل الإعلان'} />
          </Frame>
        ) : page?.[2] ? (
          <MissingAnnouncement onBack={back} onAll={() => openPage('#/news')} />
        ) : page ? (
          <Announcements data={data} seen={s.seen} onOpen={openAnnouncement} onBack={back} />
        ) : tab === 'home' ? (
          <Home push={push} data={data} seen={s.seen} markSeen={s.markSeen} onRead={s.readAnnouncement} go={go} openPage={openPage} openAnnouncement={openAnnouncement} openResult={openResult} openCoursework={openCoursework} />
        ) : tab === 'coursework' ? (
          <Coursework data={data} index={at(reading.id)} term={reading.term} onPick={openCoursework} markSeen={s.markSeen} onAppeal={s.createAppeal} />
        ) : tab === 'results' ? (
          <Results data={data} index={at(shown.id)} scope={shown.scope} onPick={openResult} seen={s.seen} markSeen={s.markSeen} onAppeal={s.createAppeal} />
        ) : (
          <Account push={push} data={data} theme={theme.theme} onTheme={theme.choose} onChangeCode={s.changeCode} onSignOut={() => void s.signOut()} seen={s.seen} markSeen={s.markSeen} />
        )}
      </div>
      {records.length > 0 && (
        <TabBar
          tab={tab}
          dots={dots}
          // النقطة على «النتائج» و«السعي» تقود إلى الجديد نفسه، في أي عام كان
          onTab={(t) => {
            if (t === 'results' && latest?.fresh) return openResult(latest.index)
            const cw = t === 'coursework' ? freshOf(data, s.seen).coursework : null
            if (cw) return openCoursework(cw.index)
            go(t)
          }}
        />
      )}
      <PullToRefresh />
      {toast && (
        <p className="toast no-print" role="status" key={toast.n}>
          {toast.text}
        </p>
      )}
    </SharedContext>
  )
}
