import { CalendarClock, CalendarPlus, CircleAlert, ExternalLink, Megaphone, Share2, TriangleAlert, type LucideIcon } from 'lucide-react'
import { useShared } from '../lib/context'
import { bodyBlocks, collegeNow, dateText, dayName, eventOf, icsOf, inlineParts, isPast, relDay, timeText, type BodyBlock, type CalendarItem, type Exam, type Fact, type Part } from '../lib/announce'
import { keepNumber, timeAgo } from '../lib/format'
import type { Announcement } from '../lib/types'
import { annSource } from '../lib/view'
import { Row, Tag, cx } from './ui'

const ICON = 'size-6 shrink-0'

/** ورقة تقويم: اليوم في رأسها والتاريخ تحته. ما مضى موعده بلا لون */
export function DayTile({ d, past }: { d: string; past?: boolean }) {
  return (
    <span className={cx('tile', past && 'is-past')} aria-hidden>
      <span>{dayName(d)}</span>
      <b className="num" dir="ltr">
        {Number(d.slice(8))}/{Number(d.slice(5, 7))}
      </b>
    </span>
  )
}

/** أيقونة في إطار ورقة التقويم نفسه، فتبدأ العناوين على خط واحد */
export const IconTile = ({ icon: Icon, className }: { icon: LucideIcon; className?: string }) => (
  <span className={cx('tile is-icon', className)} aria-hidden>
    <Icon className="size-6" />
  </span>
)

const LEVEL = { info: Megaphone, important: CircleAlert, urgent: TriangleAlert }
const LEVEL_TEXT: Record<Announcement['level'], string> = { urgent: 'عاجل', important: 'مهم', info: '' }

/** ما يسبق عنوان الإعلان: ورقة التقويم لموعد، وإلا أيقونة مستواه */
function Lead({ a, today }: { a: Announcement; today: { d: string; t: string } }) {
  const e = eventOf(a)
  if (e) return <DayTile d={e.d} past={isPast(e, today)} />
  return <IconTile icon={a.kind === 'exams' ? CalendarClock : LEVEL[a.level]} className={cx(a.level === 'urgent' && 'is-bad-text', a.level === 'important' && 'is-warn-text')} />
}

/** سطر في قائمة الإعلانات: موعده ومكانه إن كان له موعد، وإلا وقت نشره ومن نشره */
export function AnnouncementRow({ a, tag, onOpen }: { a: Announcement; tag: 'new' | 'edited' | null; onOpen: () => void }) {
  const now = collegeNow()
  const e = eventOf(a)
  const when = e ? [isPast(e, now) ? 'انتهى' : (relDay(e.d, now.d) ?? dateText(e.d)), e.t && timeText(e.t), e.place && keepNumber(e.place)] : [timeAgo(a.revised_at ?? a.created_at), annSource(a)]
  return (
    <Row
      name={`ann-${a.id}`}
      icon={<Lead a={a} today={now} />}
      title={<span className={tag ? 'font-bold' : undefined}>{a.title}</span>}
      tag={tag && <Tag>{tag === 'edited' ? 'معدّل' : 'جديد'}</Tag>}
      sub={[LEVEL_TEXT[a.level], ...when].filter(Boolean).join(' · ')}
      onClick={onOpen}
    />
  )
}

/** سطر امتحان: المادة، ووقتها ومكانها، وكم بقي. والامتحان الذي تغيّر موعده يُذكر معه موعده السابق */
export function ExamItem({ e, now }: { e: Exam; now: { d: string; t: string } }) {
  const past = !e.off && isPast(e, now)
  const rel = e.off ? null : past ? 'انتهى' : relDay(e.d, now.d)
  return (
    <li data-exam={e.off ? 'off' : past ? 'past' : 'next'}>
      <div className={cx('row', past && 'is-idle')}>
        <DayTile d={e.d} past={past || e.off} />
        <span className="grow">
          <span className={past ? undefined : 'font-bold'}>
            <span className="sr">
              {dayName(e.d)} {dateText(e.d)}:{' '}
            </span>
            {keepNumber(e.name)}
          </span>
          {e.off ? <small className="is-warn-text">أُجّل إلى إشعار آخر</small> : <small>{[e.t && timeText(e.t), e.place && keepNumber(e.place)].filter(Boolean).join(' · ') || dateText(e.d)}</small>}
          {e.was && !past && !e.off && (
            <small className="is-warn-text">
              الموعد السابق: {dayName(e.was.d)}{' '}
              <span dir="ltr">
                {Number(e.was.d.slice(8))}/{Number(e.was.d.slice(5, 7))}
              </span>
              {e.was.t && e.was.t !== e.t ? `، ${timeText(e.was.t)}` : ''}
            </small>
          )}
        </span>
        {rel && <span className="end text-xs text-muted">{rel}</span>}
      </div>
    </li>
  )
}

/** اليوم والساعة والمكان في صف واحد تحت العنوان */
export const Facts = ({ facts }: { facts: Fact[] }) => (
  <dl className="facts">
    {facts.map(([label, value]) => (
      <div key={label}>
        <dt>{label}</dt>
        <dd className={label === 'المكان' ? 'is-free' : undefined}>{keepNumber(value)}</dd>
      </div>
    ))}
  </dl>
)

const Inline = ({ parts }: { parts: Part[] }) =>
  parts.map((p, i) =>
    p.href ? (
      <a key={i} className="link" href={p.href} dir="ltr" {...(p.href.startsWith('http') && { target: '_blank', rel: 'noreferrer' })}>
        {p.text}
      </a>
    ) : (
      p.text
    ),
  )

/** نص الإعلان: عناوينه وقوائمه وروابطه من النص العادي كما كُتب */
export function Body({ text, blocks = bodyBlocks(text) }: { text: string; blocks?: BodyBlock[] }) {
  return (
    <div className="prose">
      {blocks.map((b, i) => {
        if (!('items' in b))
          return b.kind === 'h' ? (
            <h3 key={i}>{b.text}</h3>
          ) : (
            <p key={i}>
              <Inline parts={inlineParts(b.text)} />
            </p>
          )
        const List = b.kind
        return (
          <List key={i}>
            {b.items.map((x, j) => (
              <li key={j}>
                <Inline parts={inlineParts(keepNumber(x))} />
              </li>
            ))}
          </List>
        )
      })}
    </div>
  )
}

/** رابط أرفقته اللجنة: اسمه، والموقع الذي يفتحه */
export function LinkRow({ a }: { a: Announcement }) {
  if (!a.link_url) return null
  return (
    <a className="btn btn-primary w-full" href={a.link_url} target="_blank" rel="noreferrer">
      <span className="min-w-0">
        {a.link_label ?? 'فتح الرابط'}
        <small className="block text-xs font-normal [overflow-wrap:anywhere]" dir="ltr">
          {inlineParts(a.link_url)[0].text.split(/[/?#]/)[0]}
        </small>
      </span>
      <ExternalLink className="flip size-6 shrink-0" aria-hidden />
    </a>
  )
}

/** إضافة المواعيد إلى تقويم الهاتف، ومشاركة النص (ونسخه حيث لا مشاركة). اسم الملف لاتيني: هواتف كثيرة تُسقط امتداده مع العربية */
export function KeepRows({ calendar, file, share }: { calendar: CalendarItem[]; file: string; share: { title: string; text: string } }) {
  const { notify } = useShared()
  const add = () => {
    const url = URL.createObjectURL(new Blob([icsOf(calendar)], { type: 'text/calendar;charset=utf-8' }))
    const link = Object.assign(document.createElement('a'), { href: url, download: `${file}.ics` })
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
    notify('نُزّل ملف التقويم. يُفتح لإضافة المواعيد.')
  }
  const send = async () => {
    try {
      if (typeof navigator.share === 'function') return await navigator.share(share)
      await navigator.clipboard.writeText(share.text)
      notify('نُسخ النص.')
    } catch (e) {
      if ((e as Error).name !== 'AbortError') notify('تعذرت المشاركة.')
    }
  }
  return (
    <ul className="rows">
      {calendar.length > 0 && <Row name="calendar" icon={<CalendarPlus className={ICON} aria-hidden />} title="إضافة إلى تقويم الهاتف" sub="مع تذكير قبل الموعد بيوم" acts onClick={add} />}
      <Row name="share" icon={<Share2 className={ICON} aria-hidden />} title="مشاركة" acts onClick={() => void send()} />
    </ul>
  )
}
