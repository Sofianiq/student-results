import { ChevronDown } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Body, CarriedRow, ExamItem, Facts, KeepRows, LinkRow } from '../components/Announce'
import { Frame } from '../components/Frame'
import { Arch } from '../components/Gate'
import { Block, Row } from '../components/ui'
import { bodyBlocks, carriedOf, carriedText, collegeNow, examKey, examsOf, examsText, isPast, postponed, upcoming, type Exam } from '../lib/announce'
import { NOUN, counted, stageLabel } from '../lib/format'
import type { Announcement, PortalData } from '../lib/types'
import { examNews } from '../lib/view'
import { BackButton } from './Announcements'

/**
 * جدول الطالب من كل ما نُشر: امتحانه القادم في القوس، ثم امتحانات مرحلته ومعها امتحان المادة المحملة، ثم التعليمات، ثم بقية مراحل قسمه.
 * stage: مرحلة تُفتح امتحاناتها، لمن جاء من مادة محملة لم يذكرها الجدول باسمها
 */
export function Exams({ data, stage, onRead, onBack }: { data: PortalData; stage?: number; onRead: (a: Announcement) => void; onBack: () => void }) {
  const rec = data.records[0]
  const { mine, others, anns } = examsOf(data)
  const now = collegeNow()
  const left = upcoming(mine, now)
  const off = postponed(mine)
  const done = mine.filter((e) => !e.off && isPast(e, now))
  const next = left[0] ?? off[0]
  useEffect(() => data.announcements.filter((a) => a.kind === 'exams').forEach(onRead), [data.announcements, onRead])
  const n = next && examNews(next, now.d)
  const notes = anns.filter((a) => a.body.trim() || a.link_url)
  const loads = carriedOf(data, now).filter((c) => !c.exam)
  useEffect(() => {
    if (stage) document.querySelector(`[data-row="stage-${stage}"]`)?.scrollIntoView({ block: 'center' })
  }, [stage])
  return (
    <Frame
      bar={
        <>
          <BackButton onBack={onBack} />
          <h1>جدول الامتحانات</h1>
        </>
      }
    >
      {n ? (
        <Arch eyebrow={n.eyebrow} headline={n.headline} meta={n.meta} data-exams={left.length}>
          {n.facts && <Facts facts={n.facts} />}
          {n.warn && <p className="is-warn-text pt-3 font-medium">{n.warn}</p>}
        </Arch>
      ) : (
        <Arch
          eyebrow={stageLabel(rec.stage)}
          headline={mine.length ? 'انتهت امتحانات الجدول' : anns.length ? 'لا امتحان في الجدول المنشور' : 'لم يُنشر جدول بعد'}
          meta={mine.length || !anns.length ? null : 'للتأكد: مقرر القسم'}
          data-exams={0}
        />
      )}

      {mine.length > 0 && (
        <Block title={stageLabel(rec.stage)} end={left.length > 0 && <span className="text-muted">المتبقي {left.length}</span>} data-block="mine">
          <ul className="rows">
            {[...left, ...off].map((e) => (
              <ExamItem key={examKey(e)} e={e} now={now} />
            ))}
            {/* ما مضى لا يُبعد القادم عن أول الشاشة */}
            {done.length > 0 && <Fold name="done" title="انتهت" exams={done} now={now} open={!left.length && !off.length} />}
          </ul>
        </Block>
      )}

      {loads.length > 0 && (
        <Block title={loads.length > 1 ? 'المواد المحملة' : 'المادة المحملة'} data-block="carried">
          <ul className="rows">
            {loads.map((c) => (
              <CarriedRow key={`${c.stage}|${c.term}|${c.name}`} c={c} below />
            ))}
          </ul>
        </Block>
      )}

      {notes.map((a) => {
        // عنوان النص نفسه عنوان القسم، فلا يتكرر «تعليمات» فوق «تعليمات القاعة»
        const blocks = bodyBlocks(a.body)
        const head = notes.length === 1 && blocks[0]?.kind === 'h' ? blocks[0].text : null
        return (
          <Block key={a.id} title={head ?? (notes.length > 1 ? a.title : 'تعليمات')} data-block="notes">
            {blocks.length > 0 && <Body text={a.body} blocks={head ? blocks.slice(1) : blocks} />}
            {a.link_url && (
              <div className="pt-4">
                <LinkRow a={a} />
              </div>
            )}
          </Block>
        )
      })}

      {mine.length > 0 && (
        <div className="px-4 pt-6">
          <KeepRows
            calendar={left.map((e) => ({ ...e, title: `امتحان ${e.name}`, note: `${rec.department}، ${e.carried ? carriedText(e.carried) : stageLabel(rec.stage)}` }))}
            file="exams"
            share={{ title: 'جدول الامتحانات', text: examsText(left.length || off.length ? [...left, ...off] : mine, rec) }}
          />
        </div>
      )}

      {others.length > 0 && (
        <Block title="بقية مراحل القسم" data-block="others">
          <p className="pb-3 text-muted">من كان محملاً بمادة من مرحلة سابقة يجد امتحانها هنا.</p>
          <ul className="rows">
            {others.map((s) => (
              <Fold key={s.stage} name={`stage-${s.stage}`} title={stageLabel(s.stage)} exams={s.exams} now={now} open={s.stage === stage || loads.some((c) => c.stage === s.stage)} />
            ))}
          </ul>
        </Block>
      )}
    </Frame>
  )
}

/** قائمة امتحانات تُفتح بلمسة: مرحلة أخرى، أو ما انتهى */
function Fold({ name, title, exams, now, open: start = false }: { name: string; title: string; exams: Exam[]; now: { d: string; t: string }; open?: boolean }) {
  const [open, setOpen] = useState(start)
  return (
    <Row name={name} title={title} sub={counted(exams.length, NOUN.exam)} end={<ChevronDown className="chevron size-6" aria-hidden />} expanded={open} onClick={() => setOpen(!open)}>
      {open && (
        <ul className="rows pb-2">
          {exams.map((e) => (
            <ExamItem key={examKey(e)} e={e} now={now} />
          ))}
        </ul>
      )}
    </Row>
  )
}
