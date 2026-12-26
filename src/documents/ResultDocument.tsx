import { NOUN, counted, keepNumber } from '../lib/format'
import type { PortalData, ResultRow, ResultSnapshot, StudentRecord } from '../lib/types'
import { TERM_TEXT, resultView } from '../lib/view'
import { DocumentShell } from './DocumentShell'

/** نتيجة الامتحانات النهائية للحفظ PDF: بالتقديرات وحدها. الفصلان في عمودين، ونتيجة الفصل الواحد جدول */
export function ResultDocument({ data, rec, result, publishedAt }: { data: PortalData; rec: StudentRecord; result: ResultSnapshot; publishedAt: string }) {
  const v = resultView(result, rec)
  const two = result.sections.length > 1
  const units = (r: ResultRow) => (r.units == null ? '' : counted(r.units, NOUN.unit))
  return (
    <DocumentShell
      data={data}
      rec={rec}
      title="نتيجة الامتحانات النهائية"
      sub={result.scope === 0 ? 'الفصلان الأول والثاني' : TERM_TEXT[result.scope]}
      publishedAt={publishedAt}
      facts={[['الدور', result.round]]}
      verify
      open={v.tone === 'open' ? v.line : undefined}
      rows={Math.max(0, ...result.sections.map((s) => s.rows.length))}
      panel={
        <div className="doc-panel" data-open={v.tone === 'open'}>
          <span>{result.scope === 0 ? (result.status === 'carry' ? 'نتيجة الدور الأول' : 'النتيجة السنوية') : 'نتيجة الفصل'}</span>
          <p className={v.word.length > 6 ? 'is-long' : undefined}>
            {v.word} {v.qualifier && <small>{v.qualifier}</small>}
          </p>
          <span>
            {v.grade ? (
              <>
                التقدير العام <b>{v.grade}</b>
              </>
            ) : (
              v.failed.length > 0 && `في ${counted(v.failed.length, NOUN.ofSubjects)}`
            )}
            <i>{v.units}</i>
          </span>
        </div>
      }
    >
      {two ? (
        <div className="doc-columns">
          {result.sections.map((s) => (
            <section key={s.term} data-term={s.term}>
              <h2>
                {TERM_TEXT[s.term]}
                <span>
                  {s.label && <b>{s.label}</b>} {counted(s.units, NOUN.unit)}
                </span>
              </h2>
              {s.rows.map((r) => (
                <div key={r.name} className="doc-row" data-tone={r.tone}>
                  <span>{keepNumber(r.name)}</span>
                  <span>
                    <b>{r.label}</b>
                    <small>
                      {units(r)}
                      {r.note !== '—' && r.note !== r.label ? ` · ${r.note}` : ''}
                    </small>
                  </span>
                </div>
              ))}
            </section>
          ))}
        </div>
      ) : (
        <table className="doc-table" data-term={result.sections[0]?.term}>
          <thead>
            <tr>
              <th>ت</th>
              <th>المادة الدراسية</th>
              <th>الوحدات</th>
              <th>التقدير</th>
              <th>النتيجة</th>
            </tr>
          </thead>
          <tbody>
            {result.sections.flatMap((s) =>
              s.rows.map((r, i) => (
                <tr key={r.name} data-tone={r.tone}>
                  <td className="num">{i + 1}</td>
                  <td>{keepNumber(r.name)}</td>
                  <td className="num">{r.units ?? '—'}</td>
                  <td>
                    <b>{r.label}</b>
                  </td>
                  <td>{r.note}</td>
                </tr>
              )),
            )}
          </tbody>
        </table>
      )}
      <div className="doc-notes">
        {v.failed.length > 0 && (
          <p>
            <b>{v.failedTitle}:</b> {v.failed.map((x) => keepNumber(x.name)).join('، ')}. {v.next}
          </p>
        )}
        {result.scope !== 0 && <p>هذه نتيجة فصل واحد؛ والنتيجة النهائية من مواد الفصلين معاً.</p>}
      </div>
    </DocumentShell>
  )
}
