import qrcode from 'qrcode-generator'
import { useMemo, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { SHIFT_LABEL, fmtDate, formatCode, stageLabel, yearLabel } from '../lib/format'
import { verifyUrl } from '../lib/logic'
import type { PortalData, StudentRecord } from '../lib/types'

// وثائق PDF (A4 عمودية): تظهر عند الطباعة وحدها. الترويسة الرسمية والختم وQR مكانها هنا لا في الشاشة.
// تركيبها كالنتيجة الرسمية التي تطبعها اللجنة، ولوحتها خضراء لا سوداء، وعليها «نسخة للاطلاع»: فلا تُظن الوثيقة الرسمية.

/** رمز QR بصيغة SVG */
function Qr({ value }: { value: string }) {
  const { n, d } = useMemo(() => {
    const qr = qrcode(0, 'M')
    qr.addData(value)
    qr.make()
    const count = qr.getModuleCount()
    let path = ''
    for (let r = 0; r < count; r++) for (let c = 0; c < count; c++) if (qr.isDark(r, c)) path += `M${c},${r}h1v1h-1z`
    return { n: count, d: path }
  }, [value])
  return (
    <svg viewBox={`-2 -2 ${n + 4} ${n + 4}`} shapeRendering="crispEdges" role="img" aria-label="رمز التحقق من النتيجة">
      <rect x={-2} y={-2} width={n + 4} height={n + 4} fill="#fff" />
      <path d={d} />
    </svg>
  )
}

export function DocumentShell({
  data,
  rec,
  title,
  sub,
  publishedAt,
  facts,
  panel,
  verify,
  open,
  rows,
  children,
}: {
  data: PortalData
  rec: StudentRecord
  title: string
  sub: string
  publishedAt: string
  facts?: [string, string][]
  panel?: ReactNode
  /** رمز التحقق وQR: للنتيجة وحدها */
  verify?: boolean
  /** نتيجة غير نهائية: لا تُختم، ويُكتب سببها. الحالات نفسها في نتيجة اللجنة المطبوعة */
  open?: string
  /** أكثر عدد صفوف في عمود: ما زاد على عشرة يصغر خطه فتبقى الوثيقة في صفحة */
  rows: number
  children: ReactNode
}) {
  const link = verify ? verifyUrl(data.exam_url, rec.verify_code) : null
  // خارج التطبيق: الطباعة تخفي التطبيق كله وتُبقي الوثيقة
  return createPortal(
    <article className="doc print-only" style={{ '--k': Math.max(0.62, Math.min(1, 10.5 / Math.max(1, rows))) } as CSSProperties}>
      <header className="doc-head">
        <img src="./logo.png" alt="شعار الكلية" />
        <div className="doc-org">
          <span>جمهورية العراق، وزارة التعليم العالي والبحث العلمي</span>
          <b>{data.college.university_name}</b>
          <span>{data.college.college_name}</span>
        </div>
        <dl className="num">
          {verify && (
            <div>
              <dt>رمز التحقق</dt>
              <dd dir="ltr">{formatCode(rec.verify_code ?? '')}</dd>
            </div>
          )}
          <div>
            <dt>تاريخ النشر</dt>
            <dd>{fmtDate(publishedAt)}</dd>
          </div>
          <div>
            <dd className="doc-copy">نسخة للاطلاع</dd>
          </div>
        </dl>
      </header>
      <div className="doc-title">
        <h1>{title}</h1>
        <p className="num">
          {sub}، {yearLabel(rec.year)}
        </p>
      </div>
      <div className="doc-top" data-panel={!!panel}>
        <div>
          <p className="doc-name">{rec.full_name}</p>
          <p>{rec.department}</p>
          <dl>
            {[['المرحلة', stageLabel(rec.stage).replace(/^\S+?\u00a0/, '')], ['الدراسة', SHIFT_LABEL[rec.shift].replace('الدراسة ', '')], ...(facts ?? [])].map(([k, x]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{x}</dd>
              </div>
            ))}
          </dl>
        </div>
        {panel}
      </div>
      {children}
      <footer className="doc-foot">
        {!open && <img src="./seal.png" alt="ختم: معتمد من اللجنة الامتحانية" />}
        <p>
          <b>{open ?? 'معتمد من اللجنة الامتحانية'}</b>
          نسخة إلكترونية للاطلاع؛ الوثيقة الرسمية تصدر من اللجنة الامتحانية.
        </p>
        {link && (
          <div className="doc-qr">
            <Qr value={link} />
            <span>امسح للتحقق</span>
          </div>
        )}
      </footer>
    </article>,
    document.body,
  )
}
