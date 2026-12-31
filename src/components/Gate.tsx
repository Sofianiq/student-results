import { useEffect, type HTMLAttributes, type ReactNode } from 'react'

// «القوس»: الشكل المميز الوحيد في التطبيق. منحناه من قلب شعار الكلية: جانبان مقعّران يلتقيان في رأس مدبب،
// بوابة وشعلة في خط واحد. لُوئم بمنحنى بيزيه على صورة الشعار بانحراف 0.9%. ارتفاعه الرمز ‎--peak.
const C1 = [0.219, 0.386] as const
const C2 = [0.585, 0.798] as const

/** نقطة على المنحنى: من الرأس (0,0) إلى الكتف (1,1) */
const at = (t: number) => {
  const [a, b, c] = [3 * (1 - t) ** 2 * t, 3 * (1 - t) * t * t, t ** 3]
  return [a * C1[0] + b * C2[0] + c, a * C1[1] + b * C2[1] + c] as const
}
const HALF = Array.from({ length: 33 }, (_, i) => at(i / 32))
const point = (side: 1 | -1, [x, y]: readonly [number, number]) => `${(50 + side * 50 * x).toFixed(3)}% calc(var(--peak) * ${y.toFixed(4)})`
const CLIP = `polygon(${[...HALF.map((p) => point(1, p)), '100% 100%', '0% 100%', ...HALF.slice(1).reverse().map((p) => point(-1, p))].join(', ')})`

/** حافة القوس. المضاءة هي الذهبي الوحيد في الشاشة */
function Edge({ lit }: { lit: boolean }) {
  const [a, b] = [C1, C2].map(([x, y]) => [100 * x, 100 * y])
  return (
    <svg className={lit ? 'gate-edge is-lit' : 'gate-edge'} viewBox="0 0 200 100" preserveAspectRatio="none" aria-hidden data-gold={lit || undefined}>
      <path d={`M0 100C${100 - b[0]} ${b[1]} ${100 - a[0]} ${a[1]} 100 0C${100 + a[0]} ${a[1]} ${100 + b[0]} ${b[1]} 200 100`} fill="none" stroke="currentColor" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

/**
 * ما يقوله القوس: أهم ما في الشاشة. رأس القوس ضيق، ففيه سطر صغير دائماً (eyebrow إلزامي)،
 * ثم الجملة حيث يتسع، ثم تفصيلها. وتُزاح المسافة مع تكبير الخط فلا تُقص (‎.arch في components.css).
 */
export function Arch({ eyebrow, headline, meta, heading, children, className, ...rest }: Omit<HTMLAttributes<HTMLDivElement>, 'title'> & { eyebrow: ReactNode; headline: ReactNode; meta?: ReactNode; /** عنوان الصفحة، حين لا يكون في الشريط */ heading?: boolean; [data: `data-${string}`]: unknown }) {
  const H = heading ? 'h1' : 'p'
  return (
    <div {...rest} className={className ? `arch ${className}` : 'arch'}>
      <p className="eyebrow">{eyebrow}</p>
      <H className="headline">{headline}</H>
      {meta && <p className="meta">{meta}</p>}
      {children}
    </div>
  )
}

/**
 * الصفحة بوابةً ترتفع في الحقل.
 * lit: تُضاء حافتها لجديد لم يُفتح، ولكل ناجح، ولباب الدخول.
 * opening: تنفتح ضلفتاها عن نتيجة جديدة؛ ولا تُضاء الحافة قبل انفتاحها حتى لا تكشف الحالة.
 */
export function Gate({ lit, opening, onOpened, children }: { lit?: boolean; opening?: boolean; onOpened?: () => void; children: ReactNode }) {
  // هاتف عطّل الحركة كلياً لا يُبلغ عن انتهائها: لا تبقى البوابة مغلقة
  useEffect(() => {
    if (!opening || !onOpened) return
    const id = setTimeout(onOpened, 2000)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opening])
  return (
    <main className="page">
      <Edge lit={!!lit && !opening} />
      <div className="gate" style={{ clipPath: CLIP }}>
        {children}
        {opening && (
          <>
            <span className="leaf leaf-r" aria-hidden onAnimationEnd={onOpened} />
            <span className="leaf leaf-l" aria-hidden />
          </>
        )}
      </div>
    </main>
  )
}
