import { Download, Scale } from 'lucide-react'
import { useEffect, useState } from 'react'
import { AppealSheet } from '../components/Appeals'
import { Frame, HideButton, PickerTitle } from '../components/Frame'
import { Arch } from '../components/Gate'
import { YearPicker } from '../components/RecordPicker'
import { Block, Button, Count, IconButton, Row, Secret, Segmented, printPage } from '../components/ui'
import { CourseworkDocument } from '../documents/CourseworkDocument'
import type { AppealResult } from '../lib/api'
import { useShared } from '../lib/context'
import { NOUN, counted, fmtDate, fmtNum, itemKey, keepNumber, stageLabel, yearLabel } from '../lib/format'
import type { Item, NewAppeal, PortalData, Term } from '../lib/types'
import { TERM_TEXT, courseworkView, latestCoursework } from '../lib/view'

type CourseworkItem = Extract<Item, { kind: 'coursework' }>

export function Coursework({
  data,
  index,
  onIndex,
  markSeen,
  onAppeal,
}: {
  data: PortalData
  index: number
  onIndex: (i: number) => void
  markSeen: (k: string[]) => void
  onAppeal: (a: NewAppeal) => Promise<AppealResult>
}) {
  const { hidden } = useShared()
  const rec = data.records[index]
  const [choice, setChoice] = useState<{ id: string; term: Term } | null>(null)
  const term = choice?.id === rec.student_id ? choice.term : (latestCoursework(rec)?.term ?? 1)
  const item = rec.items.find((x): x is CourseworkItem => x.kind === 'coursework' && x.term === term)
  const [open, setOpen] = useState<'year' | 'appeal' | null>(null)
  const key = item ? itemKey(rec, item) : null
  useEffect(() => {
    if (key) markSeen([key])
  }, [key, markSeen])

  const v = item && courseworkView(item.data)
  // عمود الدرجات بعرض أطول قيمة فيه، فتصطف الأرقام و«‎/ 40»
  const digits = Math.max(2, ...(v?.recorded.map((s) => fmtNum(s.cw).length) ?? []))
  const terms = (
    <div className="px-4 pt-4">
      <Segmented<Term> label="الفصل الدراسي" value={term} onChange={(t) => setChoice({ id: rec.student_id, term: t })} options={([1, 2] as const).map((t) => ({ value: t, label: TERM_TEXT[t] }))} />
    </div>
  )
  return (
    <>
      <Frame
        bar={
          <>
            <PickerTitle title="السعي" sub={`${stageLabel(rec.stage)} ${yearLabel(rec.year)}`} onClick={() => setOpen('year')} />
            {item && (
              <>
                <IconButton label="حفظ كشف السعي PDF" onClick={() => printPage(`سعي ${TERM_TEXT[term]} - ${rec.full_name}`)}>
                  <Download className="size-[22px]" aria-hidden /> PDF
                </IconButton>
                <HideButton />
              </>
            )}
          </>
        }
      >
        {v && item ? (
          <>
            <Arch eyebrow={`سعي ${TERM_TEXT[term]}`} headline={v.headline} data-coursework>
              {v.meta && (
                <p className="num font-medium">
                  <Secret hidden={hidden} width={150}>
                    {v.meta}
                  </Secret>
                </p>
              )}
            </Arch>
            {terms}
            {v.recorded.length > 0 && (
              <div className="px-4 pt-2">
                <ul className="rows [&>li:first-child]:border-0">
                  {v.recorded.map((s) => (
                    <Row
                      key={s.name}
                      title={keepNumber(s.name)}
                      sub={s.units == null ? null : counted(s.units, NOUN.unit)}
                      end={
                        <span className="num" dir="ltr" role="img" aria-label={hidden ? 'السعي مخفي' : `السعي ${fmtNum(s.cw)} من ${s.max}`}>
                          <b className="inline-block text-right text-lg leading-none" style={{ minWidth: `${digits}ch` }}>
                            <Secret hidden={hidden} width={34}>
                              {fmtNum(s.cw)}
                            </Secret>
                          </b>{' '}
                          <span className="text-muted">/ {s.max}</span>
                        </span>
                      }
                    />
                  ))}
                </ul>
              </div>
            )}
            {v.waiting.length > 0 && (
              <Block
                data-block="waiting"
                title={
                  <>
                    بانتظار الرصد <Count n={v.waiting.length} />
                  </>
                }
              >
                <ul className="rows rows-tight">
                  {v.waiting.map((s) => (
                    <li key={s.name} className="row row-tight">
                      {keepNumber(s.name)}
                    </li>
                  ))}
                </ul>
              </Block>
            )}
            <p className="num px-4 pt-4 text-center text-xs text-muted">معتمد من اللجنة الامتحانية · {fmtDate(item.published_at)}</p>
            {data.appeals_open && (
              <div className="px-4 pt-4">
                <Button kind="quiet" className="w-full" icon={<Scale className="size-[22px]" aria-hidden />} onClick={() => setOpen('appeal')} data-appeal-open>
                  طلب إعادة النظر في درجة
                </Button>
              </div>
            )}
          </>
        ) : (
          <>
            <Arch eyebrow={`سعي ${TERM_TEXT[term]}`} headline="لم يُنشر بعد" data-empty>
              <p className="mt-2 text-muted">يظهر هنا فور نشره من اللجنة الامتحانية.</p>
            </Arch>
            {terms}
          </>
        )}
      </Frame>
      {open === 'year' && (
        <YearPicker
          records={data.records}
          index={index}
          onPick={(i) => {
            setOpen(null)
            onIndex(i)
            window.scrollTo({ top: 0 })
          }}
          onClose={() => setOpen(null)}
        />
      )}
      {item && open === 'appeal' && <AppealSheet data={data} rec={rec} item={item} onCreate={onAppeal} onClose={() => setOpen(null)} />}
      {item && <CourseworkDocument data={data} rec={rec} term={term} snapshot={item.data} publishedAt={item.published_at} />}
    </>
  )
}
