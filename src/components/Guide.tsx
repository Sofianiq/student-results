import { BookOpenCheck, X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { cx } from './ui'

/** نافذة سفلية (Bottom sheet) تُغلق بالزر أو بالنقر خارجها أو بمفتاح Esc */
export function Sheet({ open, onClose, title, icon, children }: { open: boolean; onClose: () => void; title: string; icon?: ReactNode; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    panel.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      prev?.focus?.()
    }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="no-print fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="presentation">
      <div className="sheet-backdrop absolute inset-0 bg-[#0b1630]/55 backdrop-blur-[2px]" onClick={onClose} aria-hidden />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="sheet-panel safe-bottom relative flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-line bg-surface shadow-2xl outline-none sm:rounded-3xl"
      >
        <div className="mx-auto mt-2.5 h-1.5 w-12 shrink-0 rounded-full bg-line-strong sm:hidden" aria-hidden />
        <header className="flex shrink-0 items-center gap-2.5 border-b border-line px-5 py-3.5">
          <span className="text-gold">{icon}</span>
          <h2 className="flex-1 font-bold">{title}</h2>
          <button type="button" className="flex size-9 items-center justify-center rounded-full text-muted active:bg-surface-2" onClick={onClose} aria-label="إغلاق">
            <X className="size-5" />
          </button>
        </header>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-5 last:mb-1">
      <h3 className="mb-2 text-sm font-bold text-navy-text">{title}</h3>
      {children}
    </section>
  )
}

function Row({ term, tone, children }: { term: string; tone?: 'ok' | 'carry' | 'fail' | 'muted'; children: ReactNode }) {
  const chip = tone === 'ok' ? 'bg-ok-soft text-ok' : tone === 'carry' ? 'bg-warn-soft text-warn' : tone === 'fail' ? 'bg-bad-soft text-bad' : 'bg-surface-2 text-muted'
  return (
    <li className="flex items-start gap-3 py-2">
      <span className={cx('chip mt-0.5 shrink-0 whitespace-nowrap', chip)}>{term}</span>
      <span className="text-sm leading-relaxed text-ink">{children}</span>
    </li>
  )
}

const SCALE: [string, string][] = [
  ['امتياز', '90 – 100'],
  ['جيد جداً', '80 – 89'],
  ['جيد', '70 – 79'],
  ['متوسط', '60 – 69'],
  ['مقبول', '50 – 59'],
  ['ضعيف', 'أقل من 50'],
]

/** دليل الطالب: قراءة النتيجة والسعي والتحقق، وماذا يفعل إذا وجد خطأً (يقلل استفسارات الطلبة للجنة) */
export function Guide({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="دليل الطالب: كيف أقرأ نتيجتي؟" icon={<BookOpenCheck className="size-5" />}>
      <Section title="حالة النتيجة">
        <ul className="divide-y divide-line">
          <Row term="ناجح" tone="ok">
            اجتزت كل المواد.
          </Row>
          <Row term="ناجح بقرار" tone="ok">
            اجتزت مادة أو أكثر بإضافة درجات القرار التي يقررها مجلس الكلية وفق التعليمات.
          </Row>
          <Row term="ناجح (الدور الثاني)" tone="ok">
            اجتزت كل المواد بعد امتحانات الدور الثاني.
          </Row>
          <Row term="مكمل" tone="carry">
            لم تجتز عدداً محدوداً من المواد (مادة أو مادتين وفق تعليمات الكلية)، ولك امتحان الدور الثاني فيها.
          </Row>
          <Row term="ناجح بالتحميل" tone="ok">
            نجحت مع مادة أو مادتين محمّلتين تؤدي امتحانها لاحقاً وفق التعليمات. في النتيجة السنوية تعني الانتقال إلى المرحلة التالية.
          </Row>
          <Row term="راسب" tone="fail">
            لم تجتز عدداً من المواد يتجاوز الحد المسموح به للتحميل.
          </Row>
          <Row term="غير مكتملة" tone="muted">
            لم تُعتمد كل المواد بعد؛ تكتمل النتيجة بعد اعتمادها من اللجنة الامتحانية.
          </Row>
        </ul>
      </Section>

      <Section title="ما يظهر أمام كل مادة">
        <ul className="divide-y divide-line">
          <Row term="التقدير">تقديرك في المادة، ولا تُعرض الدرجات الرقمية في البوابة.</Row>
          <Row term="ناجح (د2)" tone="ok">
            اجتزت المادة في الدور الثاني.
          </Row>
          <Row term="محملة" tone="carry">
            مادة محمّل بها وتؤدي امتحانها لاحقاً.
          </Row>
          <Row term="غائب · محروم · مؤجل" tone="muted">
            حالتك في امتحان المادة كما رصدتها اللجنة الامتحانية.
          </Row>
        </ul>
      </Section>

      <Section title="سلّم التقديرات (درجة النجاح 50)">
        <div className="grid grid-cols-3 gap-2 text-center text-sm">
          {SCALE.map(([label, range]) => (
            <div key={label} className="rounded-2xl border border-line bg-surface-2 px-2 py-2">
              <div className="font-bold">{label}</div>
              <div className="tabular text-xs text-muted">{range}</div>
            </div>
          ))}
        </div>
      </Section>

      <Section title="السعي الفصلي">
        <p className="text-sm leading-relaxed text-ink">
          يظهر مجموع سعيك في كل مادة من درجته القصوى كما رصده التدريسي. عبارة «لم يُرصد بعد» تعني أن سعي المادة لم يُدخل بعد، وتتحدث البوابة تلقائياً عند نشر اللجنة له.
        </p>
      </Section>

      <Section title="التحقق من النتيجة">
        <p className="text-sm leading-relaxed text-ink">
          لكل نتيجة رمز تحقق ورمز QR يفتحان صفحة التحقق الرسمية في موقع اللجنة الامتحانية. يمكنك مشاركة رابط التحقق مع أي جهة لتتأكد من نتيجتك مباشرة دون الحاجة إلى مراجعة الكلية.
        </p>
      </Section>

      <Section title="إذا لاحظت خطأً">
        <p className="text-sm leading-relaxed text-ink">
          البوابة تعرض ما نشرته اللجنة الامتحانية فقط. إذا لاحظت خطأً في اسمك أو سعيك أو نتيجتك فراجع مقرر قسمك أو اللجنة الامتحانية في أقرب وقت، ومعك صورة من الصفحة (أو ملف PDF المحفوظ). وحين تفتح اللجنة باب طلبات إعادة النظر يظهر أسفل السعي والنتيجة زر «طلب إعادة النظر في درجة مادة»، وتتابع حالة طلبك ورد اللجنة في «حسابي».
        </p>
      </Section>

      <Section title="حماية حسابك">
        <p className="text-sm leading-relaxed text-ink">لا تشارك رمزك السري مع أحد، وغيّره من «حسابي» إذا كنت تستخدم الرمز المطبوع على البطاقة.</p>
      </Section>
    </Sheet>
  )
}
