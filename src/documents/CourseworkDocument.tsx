import { fmtNum, keepNumber } from '../lib/format'
import { courseworkComplete, courseworkSummary, recordedText } from '../lib/logic'
import type { CourseworkSnapshot, PortalData, StudentRecord, Term } from '../lib/types'
import { TERM_TEXT } from '../lib/view'
import { DocumentShell } from './DocumentShell'

/** كشف السعي للحفظ PDF. لا مجموع قبل رصد كل المواد */
export function CourseworkDocument({ data, rec, term, snapshot, publishedAt }: { data: PortalData; rec: StudentRecord; term: Term; snapshot: CourseworkSnapshot; publishedAt: string }) {
  const sum = courseworkSummary(snapshot)
  return (
    <DocumentShell data={data} rec={rec} title="كشف السعي الفصلي" sub={TERM_TEXT[term]} publishedAt={publishedAt} rows={snapshot.subjects.length + 1}>
      <table className="doc-table" data-term={term}>
        <thead>
          <tr>
            <th>ت</th>
            <th>المادة الدراسية</th>
            <th>الوحدات</th>
            <th>السعي</th>
            <th>من</th>
          </tr>
        </thead>
        <tbody>
          {snapshot.subjects.map((s, i) => (
            <tr key={s.name} data-tone={s.cw == null ? 'muted' : undefined}>
              <td className="num">{i + 1}</td>
              <td>{keepNumber(s.name)}</td>
              <td className="num">{s.units ?? '—'}</td>
              <td className="num">
                <b>{s.cw == null ? 'لم يُرصد' : fmtNum(s.cw)}</b>
              </td>
              <td className="num">{s.max}</td>
            </tr>
          ))}
          <tr className="doc-sum">
            {courseworkComplete(sum) ? (
              <>
                <td colSpan={3}>المجموع</td>
                <td className="num">
                  <b>{fmtNum(sum.sum)}</b>
                </td>
                <td className="num">{fmtNum(sum.max)}</td>
              </>
            ) : (
              <td colSpan={5}>{recordedText(sum)}</td>
            )}
          </tr>
        </tbody>
      </table>
      <div className="doc-notes">
        <p>السعي هو مجموع السعي الفصلي لكل مادة كما رصده التدريسي.</p>
      </div>
    </DocumentShell>
  )
}
