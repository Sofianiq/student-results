// صفحة المقارنة: الاتجاهات الثلاثة جنباً إلى جنب على الحاسوب، وواحد بملء الشاشة على الهاتف.
// للصور: ‎?bare&d=a&theme=dark&login=5555555&view=result
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Phone, type Direction, type View } from './screens'
import './lab.css'

const DIRS: [Direction, string, string][] = [
  ['a', 'أ', 'كحلي وعاجي'],
  ['b', 'ب', 'أخضر الشعار'],
  ['c', 'ج', 'المدخل'],
]
const CASES: [string, string][] = [
  ['5555555', 'ناجح'],
  ['6666666', 'ناجح بالتحميل'],
  ['8888888', 'راسب'],
  ['7654321', 'مكمل'],
  ['1234567', 'من الأوائل'],
  ['4444444', 'أربع مراحل'],
]
const q = new URLSearchParams(location.search)

function Lab() {
  const [d, setD] = useState<Direction>((q.get('d') as Direction) ?? 'b')
  const [dark, setDark] = useState(q.get('theme') === 'dark')
  const [login, setLogin] = useState(q.get('login') ?? '5555555')
  const [run, setRun] = useState(0)
  const [wide, setWide] = useState(() => innerWidth >= 1120)
  useEffect(() => {
    const f = () => setWide(innerWidth >= 1120)
    addEventListener('resize', f)
    return () => removeEventListener('resize', f)
  }, [])
  return (
    <div className="lab" data-theme={dark ? 'dark' : 'light'}>
      <div className="lab-bar">
        {!wide && (
          <div className="lab-seg" role="group" aria-label="الاتجاه">
            {DIRS.map(([id, l, t]) => (
              <button key={id} type="button" aria-pressed={d === id} onClick={() => setD(id)} aria-label={`الاتجاه ${l}: ${t}`}>
                {l}
              </button>
            ))}
          </div>
        )}
        <select value={login} onChange={(e) => setLogin(e.target.value)} aria-label="الحالة">
          {CASES.map(([v, t]) => (
            <option key={v} value={v}>
              {t}
            </option>
          ))}
        </select>
        <button type="button" onClick={() => setDark(!dark)}>
          {dark ? 'فاتح' : 'داكن'}
        </button>
        <button type="button" onClick={() => setRun(run + 1)}>
          من البداية
        </button>
      </div>
      <div className="lab-stage">
        {DIRS.filter(([id]) => wide || id === d).map(([id, l, t]) => (
          <figure key={`${id}|${login}|${run}`}>
            {wide && (
              <figcaption>
                الاتجاه {l}: {t}
              </figcaption>
            )}
            <Phone d={id} dark={dark} login={login} />
          </figure>
        ))}
      </div>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  q.has('bare') ? <Phone d={(q.get('d') as Direction) ?? 'a'} dark={q.get('theme') === 'dark'} login={q.get('login') ?? '5555555'} start={(q.get('view') as View) ?? 'home'} still={q.has('still')} /> : <Lab />,
)
