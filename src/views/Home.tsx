import { CalendarDays, ChevronDown, MessageSquareText, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { AnnouncementRow, Body, CarriedRow, ExamItem, Facts, IconTile, StageRow } from '../components/Announce'
import { Frame, HideButton, type Tab } from '../components/Frame'
import { Arch } from '../components/Gate'
import { InstallRow } from '../components/Install'
import { PushRow } from '../components/Push'
import { Block, Button, Forward, IconButton, Row, Secret, Tag, cx } from '../components/ui'
import { bodyBlocks, carriedOf, collegeNow, examKey, examsOf, isPast, postponed, upcoming } from '../lib/announce'
import { useShared } from '../lib/context'
import type { Push } from '../lib/push'
import { NOUN, annKey, counted, firstName, noticeKey, timeAgo, yearLabel } from '../lib/format'
import { APPEAL_STATUS_TEXT, latestPublished } from '../lib/logic'
import type { Announcement, PortalData, Scope } from '../lib/types'
import { freshOf, homeAnnouncements, newsOf, thisYear } from '../lib/view'
import { tagOf } from './Announcements'

const HIDE_CODE_TIP = 'portal.tip.code'
const greeting = (h = new Date().getHours()) => (h >= 4 && h < 12 ? 'صباح الخير' : 'مساء الخير')

export function Home({
  push,
  data: stored,
  seen: opened,
  markSeen,
  onRead,
  go,
  openPage,
  openAnnouncement,
  openResult,
  openCoursework,
}: {
  push: Push
  data: PortalData
  seen: Set<string>
  markSeen: (k: string[]) => void
  onRead: (a: Announcement) => void
  go: (t: Tab) => void
  openPage: (path: string) => void
  openAnnouncement: (a: Pick<Announcement, 'id' | 'kind'>) => void
  /** يفتح نتيجة سنة بعينها (موضعها في السجلات)، وبلا نطاق آخر ما نُشر فيها */
  openResult: (index: number, scope?: Scope) => void
  openCoursework: (index: number) => void
}) {
  const { hidden, syncedAt, loading, refresh } = useShared()
  // عرض امتحان الطالب هنا اطلاع على جدوله. ويبقى الخبر كما رآه طوال هذه الزيارة: تأجيل يُستبدل لحظة عرضه لا يُقرأ
  const shownNow = useRef(new Set<string>())
  const kept = shownNow.current
  const seen = kept.size ? new Set([...opened].filter((k) => !kept.has(k))) : opened
  const data = kept.size ? { ...stored, announcements: stored.announcements.map((a) => (kept.has(annKey(a)) ? { ...a, seen: false } : a)) } : stored
  const rec = data.records[0]
  const fresh = freshOf(data, seen)
  const news = newsOf(data, seen, fresh)
  const latest = latestPublished(data.records, seen)
  const act = () => {
    if (news.kind === 'exam') openPage('#/exams')
    else if (news.kind === 'announcement') openAnnouncement(data.announcements.find((a) => a.id === news.id)!)
    else if (news.kind === 'withheld') openResult(0)
    else if (news.kind === 'appeal') go('account')
    else if (news.kind === 'coursework') openCoursework(fresh.coursework!.index)
    else if (latest) openResult(latest.index)
  }

  const year = thisYear(rec, seen)

  // الامتحان القادم في القوس، وما بعده تحته. وإن شغل القوس ما هو أهم فالقادم أول ما تحته
  const now = collegeNow()
  const { mine } = examsOf(data)
  const exams = [...upcoming(mine, now), ...postponed(mine)]
  const head = news.exam && examKey(news.exam)
  const under = exams.filter((e) => examKey(e) !== head).slice(0, head ? 3 : 1)
  // والمواد المحملة التي لم يظهر امتحانها فوق ولم ينتهِ: لا يكتشفها صاحبها في آخر شاشة الجدول
  const placed = new Set([head, ...under.map(examKey)])
  const loads = carriedOf(data, now).filter((c, i, all) => !c.exam || ((c.exam.off || !isPast(c.exam, now)) && !placed.has(examKey(c.exam)) && all.findIndex((x) => x.exam === c.exam) === i))
  const stages = [...new Map(loads.filter((c) => !c.exam && c.rest.length).map((c) => [c.stage, c.rest]))]
  useEffect(() => {
    for (const a of stored.announcements) {
      if (a.kind !== 'exams' || kept.has(annKey(a)) || !tagOf(a, opened) || ![news.exam, ...under].some((e) => e?.ann.id === a.id)) continue
      kept.add(annKey(a))
      onRead(a)
    }
  })

  // ما يعرضه القوس لا يتكرر تحته
  const all = homeAnnouncements(data).filter((a) => a.id !== news.id)
  // ما لم يُقرأ قبل وضع العام، وما قُرئ بعده. يُحسم عند فتح الشاشة، فلا يتحرك ما يقرؤه الطالب
  const [above] = useState(() => all.some((a) => tagOf(a, seen)))
  const announcements = <AnnouncementsBlock notice={data.notice} all={all} total={data.announcements.length} seen={seen} markSeen={markSeen} onOpen={openAnnouncement} onAll={() => openPage('#/news')} />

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
      lit={['result', 'appeal', 'coursework', 'announcement'].includes(news.kind) || !!news.fresh}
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
      <Arch
        heading
        className={news.headline.length > 60 ? 'is-long' : undefined}
        eyebrow={
          <span className={cx(news.level === 'urgent' && 'is-bad-text font-bold', news.level === 'important' && 'is-warn-text font-bold')}>
            {news.eyebrow}
            {news.fresh && <Tag>{news.fresh === 'edited' ? 'جدول معدّل' : 'جدول جديد'}</Tag>}
          </span>
        }
        headline={news.headline}
        meta={news.meta}
        data-news={news.kind}
      >
        {news.facts && <Facts facts={news.facts} />}
        {news.warn && <p className="is-warn-text pt-3 font-medium">{news.warn}</p>}
        {news.action && (
          <Button kind={news.kind === 'none' || news.kind === 'exam' ? 'quiet' : 'primary'} onClick={act}>
            {news.action} <Forward />
          </Button>
        )}
      </Arch>

      {under.length > 0 && (
        <Block title={news.kind === 'exam' ? 'الامتحانات التالية' : 'الامتحان القادم'} data-block="exams">
          <ul className="rows">
            {under.map((e) => (
              <ExamItem key={examKey(e)} e={e} now={now} />
            ))}
            {news.kind !== 'exam' && <Row name="exams" icon={<CalendarDays className="size-6 shrink-0" aria-hidden />} title="جدول الامتحانات" sub={`المتبقي: ${counted(exams.length, NOUN.exam)}`} onClick={() => openPage('#/exams')} />}
          </ul>
        </Block>
      )}

      {loads.length > 0 && (
        <Block title={loads.length > 1 ? 'المواد المحملة' : 'المادة المحملة'} data-block="carried">
          <ul className="rows">
            {loads.map((c) =>
              c.exam ? <ExamItem key={examKey(c.exam)} e={c.exam} now={now} /> : <CarriedRow key={`${c.stage}|${c.term}|${c.name}`} c={c} />,
            )}
            {stages.map(([stage, rest]) => (
              <StageRow key={stage} stage={stage} exams={rest} onOpen={() => openPage(`#/exams/${stage}`)} />
            ))}
          </ul>
        </Block>
      )}

      <div className="px-4 pt-3 empty:hidden" data-block="push">
        <ul className="rows empty:hidden">
          <PushRow push={push} dismissible />
        </ul>
      </div>

      {above && announcements}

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

      {!above && announcements}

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

/** أحدث ثلاثة إعلانات، وما لم يُقرأ منها أولاً فلا يختفي جديد خلف ثلاثة قديمة. وقبلها رسالة اللجنة إن وُجدت */
function AnnouncementsBlock({ notice, all, total, seen, markSeen, onOpen, onAll }: { notice: string | null; all: Announcement[]; total: number; seen: Set<string>; markSeen: (k: string[]) => void; onOpen: (a: Announcement) => void; onAll: () => void }) {
  // رسالة لم تُعرض من قبل تُفتح وحدها، وبعدها بلمسة
  const key = notice && noticeKey(notice)
  const [fresh] = useState(() => !!key && !seen.has(key))
  const [reading, setReading] = useState(fresh)
  useEffect(() => {
    if (key) markSeen([key])
  }, [key, markSeen])
  if (!all.length && !notice) return null
  const list = [...all.filter((a) => tagOf(a, seen)), ...all.filter((a) => !tagOf(a, seen))].slice(0, 3)
  // سطر أو سطران في مكانهما، والأطول يُفتح بلمسة
  const blocks = notice ? bodyBlocks(notice) : []
  const long = !!notice && (notice.length > 160 || blocks.length > 2)
  const [first] = blocks
  return (
    <Block title="الإعلانات" data-block="announcements">
      {notice && !long && (
        <div className="pb-3 text-muted">
          <Body text={notice} />
        </div>
      )}
      <ul className="rows">
        {notice && long && (
          <Row
            name="notice"
            icon={<IconTile icon={MessageSquareText} />}
            title="رسالة اللجنة الامتحانية"
            tag={fresh && <Tag />}
            sub={'items' in first ? first.items[0] : first.text.split('\n')[0]}
            end={<ChevronDown className="chevron size-6" aria-hidden />}
            expanded={reading}
            onClick={() => setReading(!reading)}
          >
            {reading && (
              <div className="pb-4">
                <Body text={notice} />
              </div>
            )}
          </Row>
        )}
        {list.map((a) => (
          <AnnouncementRow key={a.id} a={a} tag={tagOf(a, seen)} onOpen={() => onOpen(a)} />
        ))}
        {total > list.length && <Row name="all" title="كل الإعلانات" end={<span className="text-muted">{total}</span>} onClick={onAll} />}
      </ul>
    </Block>
  )
}
