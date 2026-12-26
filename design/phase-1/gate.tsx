// «القوس»: الشكل المميز الوحيد. منحناه من قلب شعار الكلية: جانبان مقعّران يلتقيان في رأس مدبب (بوابة وشعلة في خط واحد).
// لُوئم بمنحنى بيزيه على صورة الشعار بانحراف 0.9%، ويُستعمل بارتفاع مختلف في كل اتجاه (‎--peak).
import type { CSSProperties, ReactNode } from 'react'

const C1 = [0.219, 0.386] as const
const C2 = [0.585, 0.798] as const
/** ارتفاع الذروة إلى نصف عرض البوابة كما في الشعار */
export const LOGO_RATIO = 1.063

/** نقطة على المنحنى: من الرأس (0,0) إلى الكتف (1,1) */
const at = (t: number) => {
  const [a, b, c] = [3 * (1 - t) ** 2 * t, 3 * (1 - t) * t * t, t ** 3]
  return [a * C1[0] + b * C2[0] + c, a * C1[1] + b * C2[1] + c] as const
}
const HALF = Array.from({ length: 29 }, (_, i) => at(i / 28))
const pt = (side: 1 | -1, [x, y]: readonly [number, number]) => `${(50 + side * 50 * x).toFixed(3)}% calc(var(--peak) * ${y.toFixed(4)})`

/** قصّ أي عنصر بشكل البوابة: عرضها عرض العنصر، وارتفاع ذروتها ‎--peak */
export const GATE_CLIP = `polygon(${[...HALF.map((p) => pt(1, p)), '100% 100%', '0% 100%', ...HALF.slice(1).reverse().map((p) => pt(-1, p))].join(', ')})`

/** حافة الذروة خطاً (للبوابة المضاءة) */
export function GateEdge({ className }: { className?: string }) {
  const [a, b] = [C1, C2].map(([x, y]) => [100 * x, 100 * y])
  const d = `M0 100C${100 - b[0]} ${b[1]} ${100 - a[0]} ${a[1]} 100 0C${100 + a[0]} ${a[1]} ${100 + b[0]} ${b[1]} 200 100`
  return (
    <svg className={className} viewBox="0 0 200 100" preserveAspectRatio="none" aria-hidden>
      <path d={d} fill="none" stroke="currentColor" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

/** البوابة: opening = تنفتح ضلفتاها عن المحتوى (الحركة نفسها لكل الحالات، فلا تكشف النتيجة قبل قراءتها) */
export function Gate({ className, opening, children, style }: { className?: string; opening?: boolean; children: ReactNode; style?: CSSProperties }) {
  return (
    <section className={`gate ${className ?? ''}`} style={{ clipPath: GATE_CLIP, ...style }}>
      {children}
      {opening && (
        <>
          <span className="leaf leaf-r" aria-hidden />
          <span className="leaf leaf-l" aria-hidden />
        </>
      )}
    </section>
  )
}
