import { BookOpen, KeyRound, LogOut } from 'lucide-react'
import { useState } from 'react'
import { AppealList } from '../components/Appeals'
import { ChangeCode } from '../components/ChangeCode'
import { Frame, HideButton } from '../components/Frame'
import { Arch } from '../components/Gate'
import { Guide } from '../components/Guide'
import { InstallRow } from '../components/Install'
import { Sheet } from '../components/Sheet'
import { Block, Button, Row, Secret, Segmented } from '../components/ui'
import { isDemo } from '../lib/api'
import { useShared } from '../lib/context'
import type { ThemeChoice } from '../lib/device'
import { SHIFT_LABEL, stageLabel, yearLabel } from '../lib/format'
import { latestResult } from '../lib/logic'
import type { ApiResult, PortalData } from '../lib/types'
import { RESULT_TEXT, awaiting, resultStatus } from '../lib/view'

const THEMES: { value: ThemeChoice; label: string }[] = [
  { value: 'auto', label: 'تلقائي' },
  { value: 'light', label: 'فاتح' },
  { value: 'dark', label: 'داكن' },
]

export function Account({
  data,
  theme,
  onTheme,
  onChangeCode,
  onSignOut,
  onOpenRecord,
  seen,
  markSeen,
}: {
  data: PortalData
  theme: ThemeChoice
  onTheme: (t: ThemeChoice) => void
  onChangeCode: (current: string, next: string) => Promise<ApiResult>
  onSignOut: () => void
  onOpenRecord: (index: number) => void
  seen: Set<string>
  markSeen: (k: string[]) => void
}) {
  const { hidden, notify } = useShared()
  const rec = data.records[0]
  const [open, setOpen] = useState<'code' | 'guide' | 'out' | null>(null)
  const close = () => setOpen(null)
  const icon = 'size-[22px] shrink-0'
  return (
    <>
      <Frame
        bar={
          <>
            <h1>حسابي</h1>
            <HideButton />
          </>
        }
      >
        <Arch
          eyebrow={
            <>
              رقم الدخول <b className="num text-ink">{data.account.login_id}</b>
            </>
          }
          headline={rec.full_name}
          data-account
        >
          <p className="pt-1">{rec.department}</p>
          <p className="text-muted">
            {stageLabel(rec.stage)}، {SHIFT_LABEL[rec.shift]}
          </p>
        </Arch>

        <Block title="السجل الأكاديمي" data-block="records">
          <ul className="rows">
            {/* من المرحلة الأولى إلى الحالية، كترتيب بقية الشاشات */}
            {data.records
              .map((r, i) => ({ r, i, res: latestResult(r) }))
              .reverse()
              .map(({ r, i, res }) => {
                if (res?.kind !== 'results')
                  return <Row key={r.student_id} title={stageLabel(r.stage)} sub={yearLabel(r.year)} end={r.withheld ? awaiting(r) : <small>{awaiting(r)}</small>} {...(r.withheld ? { onClick: () => onOpenRecord(i) } : { idle: true })} />
                const s = resultStatus(r, res, seen)
                return (
                  <Row
                    key={r.student_id}
                    title={stageLabel(r.stage)}
                    sub={`${yearLabel(r.year)} · ${RESULT_TEXT[res.term]}`}
                    end={
                      <b>
                        <Secret hidden={hidden && s.secret} width={56}>
                          {s.text}
                        </Secret>
                      </b>
                    }
                    onClick={() => onOpenRecord(i)}
                  />
                )
              })}
          </ul>
        </Block>

        <AppealList data={data} seen={seen} markSeen={markSeen} />

        <Block title="الإعدادات" data-block="settings">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line py-3">
            <span className="min-w-[72px] flex-1">المظهر</span>
            <div className="min-w-[232px] flex-[3]">
              <Segmented<ThemeChoice> label="المظهر" value={theme} onChange={onTheme} options={THEMES} />
            </div>
          </div>
          <ul className="rows">
            <Row icon={<KeyRound className={icon} aria-hidden />} title="تغيير الرمز السري" sub={data.account.code_changed ? 'رمز خاص، غير المطبوع في البطاقة' : 'الرمز الحالي هو المطبوع في البطاقة'} onClick={() => setOpen('code')} />
            <Row icon={<BookOpen className={icon} aria-hidden />} title="دليل الطالب" sub="حالات النتيجة، والتقديرات، والتحقق" onClick={() => setOpen('guide')} />
            <InstallRow />
          </ul>
        </Block>

        <div className="px-4 pt-6">
          <Button kind="danger" className="w-full" icon={<LogOut className="flip size-[22px]" aria-hidden />} onClick={() => setOpen('out')}>
            تسجيل الخروج
          </Button>
        </div>
        <footer className="px-4 pt-6 text-center text-xs text-muted">
          <p>
            {data.college.college_name}، {data.college.university_name}
          </p>
          <p>
            إعداد وتطوير: <b>م.م سفيان محمد</b>
          </p>
          <p className="num">
            الإصدار {__APP_VERSION__}
            {isDemo ? '، وضع تجريبي' : ''}
          </p>
        </footer>
      </Frame>
      {open === 'code' && (
        <ChangeCode
          onChange={onChangeCode}
          onClose={close}
          onDone={() => {
            close()
            notify('تم تغيير الرمز السري. يُستعمل الجديد في الدخول القادم.')
          }}
        />
      )}
      {open === 'guide' && <Guide onClose={close} />}
      {open === 'out' && (
        <Sheet title="تسجيل الخروج" onClose={close}>
          <p className="pb-4">تُمسح البيانات المحفوظة من هذا الجهاز. وللدخول مجدداً يلزم رقم الدخول والرمز السري.</p>
          <div className="grid gap-3">
            <Button kind="danger" icon={<LogOut className="flip size-[22px]" aria-hidden />} onClick={onSignOut}>
              خروج من هذا الجهاز
            </Button>
            <Button kind="quiet" onClick={close}>
              إلغاء
            </Button>
          </div>
        </Sheet>
      )}
    </>
  )
}
