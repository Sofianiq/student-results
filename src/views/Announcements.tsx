import { ArrowLeft } from 'lucide-react'
import { useEffect, useState } from 'react'
import { AnnouncementRow, Body, Facts, KeepRows, LinkRow } from '../components/Announce'
import { Frame } from '../components/Frame'
import { Arch } from '../components/Gate'
import { Button, IconButton, cx } from '../components/ui'
import { collegeNow, eventOf, factsOf, isPast, shareText } from '../lib/announce'
import { annKey, fmtWhen } from '../lib/format'
import type { Announcement, PortalData } from '../lib/types'
import { annEyebrow, annSource } from '../lib/view'

export const BackButton = ({ onBack }: { onBack: () => void }) => (
  <IconButton label="رجوع" className="-ms-3" onClick={onBack}>
    <ArrowLeft className="flip size-6" aria-hidden />
  </IconButton>
)

/** «جديد» أو «معدّل» لإعلان لم يُفتح */
export const tagOf = (a: Announcement, seen: Set<string>) => (a.seen || seen.has(annKey(a)) ? null : (a.revision ?? 1) > 1 ? 'edited' : 'new')

/** كل الإعلانات النافذة: المثبّت أولاً ثم الأحدث، كما ترتبها اللجنة */
export function Announcements({ data, seen, onOpen, onBack }: { data: PortalData; seen: Set<string>; onOpen: (a: Announcement) => void; onBack: () => void }) {
  const list = data.announcements
  const fresh = list.filter((a) => tagOf(a, seen)).length
  return (
    <Frame
      bar={
        <>
          <BackButton onBack={onBack} />
          <h1>الإعلانات</h1>
        </>
      }
    >
      <Arch eyebrow="من الكلية والقسم" headline={fresh ? `${fresh === 1 ? 'إعلان واحد' : fresh === 2 ? 'إعلانان' : `${fresh} ${fresh <= 10 ? 'إعلانات' : 'إعلاناً'}`} لم ${fresh === 1 ? 'يُقرأ' : 'تُقرأ'}` : list.length ? 'قُرئت كلها' : 'لا إعلانات حالياً'} data-news-list />
      <div className="px-4 pt-6">
        <ul className="rows">
          {list.map((a) => (
            <AnnouncementRow key={a.id} a={a} tag={tagOf(a, seen)} onOpen={() => onOpen(a)} />
          ))}
        </ul>
      </div>
    </Frame>
  )
}

/** الإعلان كاملاً: عنوانه وموعده في القوس، ثم نصه، ثم ما يُفعل به */
export function AnnouncementView({ a, seen, onRead, onBack }: { a: Announcement; seen: Set<string>; onRead: (a: Announcement) => void; onBack: () => void }) {
  // «جديد» يبقى ما دام الطالب يقرؤه، وإن سُجّل مقروءاً لحظة فتحه
  const [fresh] = useState(() => !!tagOf(a, seen))
  useEffect(() => onRead(a), [a, onRead])
  const now = collegeNow()
  const e = eventOf(a)
  const over = !!e && isPast(e, now)
  return (
    <Frame
      bar={
        <>
          <BackButton onBack={onBack} />
          <p className="me-auto font-bold">الإعلان</p>
        </>
      }
    >
      <Arch
        heading
        data-ann={a.id}
        className={a.title.length > 60 ? 'is-long' : undefined}
        eyebrow={<span className={cx(a.level === 'urgent' && 'is-bad-text font-bold', a.level === 'important' && 'is-warn-text font-bold')}>{over ? 'موعد انتهى' : annEyebrow(a, fresh)}</span>}
        headline={a.title}
        meta={`${annSource(a)} · ${a.revised_at ? 'عُدّل ' : ''}${fmtWhen(a.revised_at ?? a.created_at)}`}
      >
        {e && <Facts facts={factsOf(e, now.d)} />}
      </Arch>
      {a.body.trim() && (
        <div className="px-4 pt-6">
          <Body text={a.body} />
        </div>
      )}
      {a.link_url && (
        <div className="px-4 pt-6">
          <LinkRow a={a} />
        </div>
      )}
      <div className="px-4 pt-6">
        <KeepRows calendar={e && !over ? [{ ...e, title: a.title, ann: a }] : []} file="event" share={{ title: a.title, text: shareText(a) }} />
      </div>
    </Frame>
  )
}

/** إعلان انتهى عرضه، أو رابط قديم */
export function MissingAnnouncement({ onBack, onAll }: { onBack: () => void; onAll: () => void }) {
  return (
    <Frame
      bar={
        <>
          <BackButton onBack={onBack} />
          <h1>الإعلان</h1>
        </>
      }
    >
      <Arch eyebrow="انتهى عرضه" headline="الإعلان غير متاح">
        <Button kind="quiet" onClick={onAll}>
          كل الإعلانات
        </Button>
      </Arch>
    </Frame>
  )
}
