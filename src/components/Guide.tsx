import type { ReactNode } from 'react'
import { yearLabel } from '../lib/format'
import { Sheet } from './Sheet'
import { Block } from './ui'

const Term = ({ word, children }: { word: string; children: ReactNode }) => (
  <li className="py-2.5">
    <b className="block">{word}</b>
    <span className="text-muted">{children}</span>
  </li>
)

const SCALE: [string, string][] = [
  ['امتياز', '90 – 100'],
  ['جيد جداً', '80 – 89'],
  ['جيد', '70 – 79'],
  ['متوسط', '60 – 69'],
  ['مقبول', '50 – 59'],
  ['ضعيف', 'أقل من 50'],
]

/**
 * دليل الطالب: قراءة النتيجة والسعي والتحقق، وما يُفعل عند ملاحظة خطأ.
 * تعريف الحالات من القواعد الملزمة في نظام اللجنة (CLAUDE.md هناك، الأقسام 1 و3 و3-ب، وتعليمات 11 لسنة 2026)، ولا يُعدَّل إلا معها.
 */
export function Guide({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title="كيف تُقرأ النتيجة؟" onClose={onClose}>
      <Block title="حالة الطالب">
        <ul className="rows">
          <Term word="ناجح">اجتياز كل المواد من الدور الأول.</Term>
          <Term word="ناجح (الدور الثاني)">اجتياز كل المواد بعد امتحانات الدور الثاني.</Term>
          <Term word="ناجح بقرار">اجتياز مادة أو أكثر بدرجات أُضيفت بقرار رسمي.</Term>
          <Term word="ناجح بالتحميل">نجاح وانتقال إلى المرحلة التالية، مع مادة أو مادتين يُؤدّى امتحانها في العام الدراسي اللاحق. في المراحل الثلاث الأولى فقط.</Term>
          <Term word="مكمل">بقيت مادة أو أكثر من الدور الأول، وامتحانها في الدور الثاني. ليست نتيجة نهائية.</Term>
          <Term word="راسب">
            بقيت ثلاث مواد أو أكثر من الفصلين معاً بعد الدور الثاني، أو أي مادة في المرحلة الرابعة. ومن العام {yearLabel('2026-2027')}: من لم يجتز في الدور الأول أكثر من نصف المواد، أو غاب بلا عذر عن امتحان، راسب ولا يدخل الدور الثاني.
          </Term>
          <Term word="النتيجة غير مكتملة">لم تُعتمد كل المواد بعد.</Term>
        </ul>
      </Block>
      <Block title="تقدير المادة">
        <p className="pb-2 text-muted">تُعلن النتائج بالتقديرات دون الدرجات. ودرجة النجاح 50.</p>
        <ul className="rows">
          {SCALE.map(([label, range]) => (
            <li key={label} className="flex justify-between py-2">
              <b>{label}</b>
              <span className="num text-muted">{range}</span>
            </li>
          ))}
        </ul>
        <p className="border-t border-line pt-2 text-muted">«غائب» و«محروم» و«مؤجل»: حالة الطالب في امتحان المادة كما رصدتها اللجنة.</p>
      </Block>
      <Block title="السعي">
        <p className="text-muted">مجموع سعي كل مادة كما رصده التدريسي. «بانتظار الرصد» تعني أن سعي المادة لم يُعتمد بعد. ويظهر المجموع العام بعد رصد كل المواد.</p>
      </Block>
      <Block title="التحقق من النتيجة">
        <p className="text-muted">لكل نتيجة رمز تحقق ورابط يفتحها في موقع اللجنة الامتحانية. يُشارك الرابط مع أي جهة لتتأكد من النتيجة دون مراجعة الكلية.</p>
      </Block>
      <Block title="عند ملاحظة خطأ">
        <p className="text-muted">
          الخطأ في الاسم أو السعي أو النتيجة يُراجع فيه مقرر القسم أو اللجنة الامتحانية في أقرب وقت. وحين تفتح اللجنة باب الطلبات يظهر أسفل السعي والنتيجة زر «طلب إعادة النظر في درجة»، ويُتابع الرد في «حسابي».
        </p>
      </Block>
      <Block title="حماية الحساب">
        <p className="text-muted">الرمز السري لصاحبه وحده. ويُغيَّر الرمز المطبوع في البطاقة من «حسابي».</p>
      </Block>
    </Sheet>
  )
}
