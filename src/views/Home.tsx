import { ChevronDown, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Frame, HideButton, type Tab } from '../components/Frame'
import { Arch } from '../components/Gate'
import { InstallRow } from '../components/Install'
import { Block, Button, Forward, IconButton, Row, Secret, Tag } from '../components/ui'
import { useShared } from '../lib/context'
import { annKey, firstName, timeAgo, yearLabel } from '../lib/format'
import { APPEAL_STATUS_TEXT, latestPublished } from '../lib/logic'
import type { Announcement, PortalData, Scope } from '../lib/types'
import { freshOf, newsOf, thisYear } from '../lib/view'

const HIDE_CODE_TIP = 'portal.tip.code'
const greeting = (h = new Date().getHours()) => (h >= 4 && h < 12 ? 'صباح الخير' : 'مساء الخير')

export function Home({
  data,
  seen,
  markSeen,
  go,
  openResult,
  openCoursework,
}: {
  data: PortalData
  seen: Set<string>
  markSeen: (k: string[]) => void
  go: (t: Tab) => void
  /** يفتح نتيجة سنة بعينها (موضعها في السجلات)، وبلا نطاق آخر ما نُشر فيها */
  openResult: (index: number, scope?: Scope) => void
  openCoursework: (index: number) => void
}) {
  const { hidden, syncedAt, loading, refresh } = useShared()
  const rec = data.records[0]
  const fresh = freshOf(data, seen)
  const news = newsOf(data, seen, fresh)
  const latest = latestPublished(data.records, seen)
  const act = () => {
    if (news.kind === 'withheld') openResult(0)
    else if (news.kind === 'appeal') go('account')
    else if (news.kind === 'coursework') openCoursework(fresh.coursework!.index)
    else if (latest) openResult(latest.index)
  }

  const year = thisYear(rec, seen)

  // الإعلانات الجديدة تبقى موسومة «جديد» ومفتوحة طوال هذه الزيارة، ثم تُسجَّل مقروءة
  const [newAnn, setNewAnn] = useState<Set<string>>(() => new Set())
  useEffect(() => {
    const unseen = data.announcements.filter((a) => !seen.has(annKey(a)))
    if (!unseen.length) return
    setNewAnn((prev) => new Set([...prev, ...unseen.map((a) => a.id)]))
    markSeen(unseen.map(annKey))
  }, [data.announcements, seen, markSeen])

  const [tip, setTip] = useState(() => {
    try {
      return !data.account.code_changed && localStorage.getItem(HIDE_CODE_TIP) !== '1'
    } catch {
      return false
    }
  })
  const hideTip = () => {
    setTip(false)
    try {
      localStorage.setItem(HIDE_CODE_TIP, '1')
    } catch {
      /* التخزين معطل */
    }
  }

  return (
    <Frame
      lit={news.kind === 'result' || news.kind === 'appeal' || news.kind === 'coursework'}
      bar={
        <>
          <img src="./logo.png" alt="شعار كلية التقنيات الصحية والطبية" width={36} height={36} className="size-9 shrink-0 rounded-full" />
          <p className="me-auto min-w-0">
            {greeting()}، <b>{firstName(rec.full_name)}</b>
          </p>
          {year.some((r) => r.secret) && <HideButton />}
        </>
      }
    >
      <Arch heading eyebrow={news.eyebrow} headline={news.headline} meta={news.meta} data-news={news.kind}>
        {news.action && (
          <Button kind={news.kind === 'none' ? 'quiet' : 'primary'} onClick={act}>
            {news.action} <Forward />
          </Button>
        )}
      </Arch>

      <Block
        data-block="year"
        title={
          <>
            هذا العام <span className="light num">{yearLabel(rec.year)}</span>
          </>
        }
      >
        <ul className="rows">
          {year.map((r) =>
            r.open ? (
              <Row
                key={r.id}
                name={`year-${r.id}`}
                title={r.label}
                tag={r.id === 'coursework' && fresh.coursework?.index === 0 && news.kind !== 'coursework' && <Tag />}
                sub={<Secret hidden={hidden && r.secret}>{r.value}</Secret>}
                onClick={() => (r.id === 'coursework' ? openCoursework(0) : openResult(0, r.id))}
              />
            ) : (
              <Row key={r.id} title={r.label} idle end={<small>{r.value}</small>} />
            ),
          )}
        </ul>
      </Block>

      {/* رد اللجنة على طلب، حين يسبقه في القوس ما هو أهم */}
      {fresh.answers.length > 0 && news.kind !== 'appeal' && (
        <Block title="طلبات إعادة النظر">
          <ul className="rows">
            {fresh.answers.map((a) => (
              <Row
                key={a.id}
                name="answer"
                title={a.subject_name}
                tag={<Tag>رد جديد</Tag>}
                sub={APPEAL_STATUS_TEXT[a.status]}
                onClick={() => go('account')}
              />
            ))}
          </ul>
        </Block>
      )}

      {(data.announcements.length > 0 || data.notice) && (
        <Block title="الإعلانات" data-block="announcements">
          {data.notice && <p className="pb-3 whitespace-pre-line text-muted">{data.notice}</p>}
          <ul className="rows">
            {data.announcements.map((a) => (
              <AnnouncementRow key={a.id} a={a} fresh={newAnn.has(a.id) || !seen.has(annKey(a))} />
            ))}
          </ul>
        </Block>
      )}

      <div className="px-4 pt-5 empty:hidden">
        <ul className="rows">
          {tip && (
            <li className="flex items-center gap-1">
              <button type="button" className="row" onClick={() => go('account')}>
                <span className="grow">
                  تغيير الرمز السري
                  <small>الرمز الحالي هو المطبوع في البطاقة</small>
                </span>
              </button>
              <IconButton label="إخفاء هذا التذكير" onClick={hideTip}>
                <X className="size-5" aria-hidden />
              </IconButton>
            </li>
          )}
          <InstallRow dismissible />
        </ul>
      </div>

      <p className="flex flex-wrap items-center justify-center gap-x-1 px-4 pt-4 text-xs text-muted">
        <span className="num">آخر تحديث: {syncedAt ? timeAgo(syncedAt) : 'لم يكتمل بعد'}</span>
        <Button kind="text" className="text-xs" onClick={refresh} disabled={loading}>
          {loading ? 'جارٍ التحديث' : 'تحديث'}
        </Button>
      </p>
    </Frame>
  )
}

const LEVEL: Record<Announcement['level'], string> = { urgent: 'عاجل · ', important: 'مهم · ', info: '' }

function AnnouncementRow({ a, fresh }: { a: Announcement; fresh: boolean }) {
  // الجديد والعاجل مفتوحان من البداية؛ وما قُرئ عنوان يُفتح بلمسة
  const [open, setOpen] = useState(fresh || a.level === 'urgent')
  return (
    <Row
      title={a.title}
      tag={fresh && <Tag />}
      sub={`${LEVEL[a.level]}${timeAgo(a.created_at)} · ${a.department ?? 'الكلية'}`}
      end={<ChevronDown className="chevron size-6" aria-hidden />}
      expanded={open}
      onClick={() => setOpen(!open)}
    >
      {open && a.body && (
        <p className="pb-4 whitespace-pre-line text-muted">
          {a.body}
        </p>
      )}
    </Row>
  )
}
