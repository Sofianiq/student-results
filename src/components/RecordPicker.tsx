import { Check } from 'lucide-react'
import { stageLabel, yearLabel } from '../lib/format'
import type { Scope, StudentRecord } from '../lib/types'
import { RESULT_TEXT, SCOPES, awaiting, latestCoursework } from '../lib/view'
import { Sheet } from './Sheet'
import { Block, Forward, Row } from './ui'

const oldestFirst = (records: StudentRecord[]) => records.map((rec, index) => ({ rec, index })).reverse()
const Chosen = () => <Check className="size-[22px]" aria-hidden />

/** ما نُشر من نتائج كل عام، وما يُنتظر في العام الحالي: من المرحلة الأولى إلى الحالية، ومن الفصل الأول إلى السنوية */
export function ResultPicker({ records, index, scope, onPick, onClose }: { records: StudentRecord[]; index: number; scope: Scope; onPick: (index: number, scope: Scope) => void; onClose: () => void }) {
  return (
    <Sheet title="المرحلة والنتيجة" onClose={onClose}>
      {oldestFirst(records).map(({ rec, index: i }) => (
        <Block
          key={rec.student_id}
          title={
            <>
              {stageLabel(rec.stage)} <span className="light num">{yearLabel(rec.year)}</span>
            </>
          }
        >
          <ul className="rows">
            {rec.withheld ? (
              <Row title="النتيجة" sub="محجوبة مؤقتاً" onClick={() => onPick(i, 0)} current={i === index} end={i === index ? <Chosen /> : <Forward />} />
            ) : (
              SCOPES.map((t) => {
                if (rec.items.some((x) => x.kind === 'results' && x.term === t)) {
                  const chosen = i === index && t === scope
                  return <Row key={t} title={RESULT_TEXT[t]} onClick={() => onPick(i, t)} current={chosen} end={chosen ? <Chosen /> : <Forward />} />
                }
                return i === 0 && <Row key={t} title={RESULT_TEXT[t]} idle end={<small>{awaiting(rec)}</small>} />
              })
            )}
            {i > 0 && !rec.withheld && !rec.items.some((x) => x.kind === 'results') && <Row title="لا نتائج منشورة" idle />}
          </ul>
        </Block>
      ))}
    </Sheet>
  )
}

/** اختيار العام في شاشة السعي */
export function YearPicker({ records, index, onPick, onClose }: { records: StudentRecord[]; index: number; onPick: (index: number) => void; onClose: () => void }) {
  return (
    <Sheet title="المرحلة الدراسية" onClose={onClose}>
      <ul className="rows">
        {oldestFirst(records).map(({ rec, index: i }) => (
          <Row
            key={rec.student_id}
            title={stageLabel(rec.stage)}
            sub={`${yearLabel(rec.year)}${latestCoursework(rec) ? '' : ' · السعي غير منشور'}`}
            onClick={() => onPick(i)}
            current={i === index}
            end={i === index ? <Chosen /> : <Forward />}
          />
        ))}
      </ul>
    </Sheet>
  )
}
