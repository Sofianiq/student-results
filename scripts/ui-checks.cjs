// فحص قواعد التصميم على التطبيق نفسه: كل شاشة ونافذة، بالوضعين، على 320 و360 و412، ومع تكبير خط الجهاز إلى 130% و200%
// التباين، وأصغر خط، ومساحات اللمس، والقص، والقوس والذهبي مرة واحدة، والعناوين، وما يظهر دون تمرير، وما يغطيه الشريط السفلي
// التشغيل بعد: npm run build && npx vite preview --port 4180 &      node scripts/ui-checks.cjs
// وببناء edge.cjs على 4182 تُفحص أيضاً البيانات الثقيلة: اسم رباعي طويل، ومادة بسطرين، و24 مادة
const { chromium } = require('playwright')
const { DB, serve } = require('./fixtures.cjs')
const BASE = process.env.BASE_URL || 'http://localhost:4180/'
const MOCK = process.env.MOCK_URL || 'http://localhost:4182/'
const NAV = 'nav[aria-label="التنقل"]'

/** يعمل في الصفحة: يعيد المخالفات في الشاشة المعروضة، وأدنى تباين، والمقاسات المستعملة */
function inspect({ root, zoom }) {
  const bad = []
  const box = document.querySelector(root)
  const W = document.documentElement.clientWidth
  const rgb = (s) => {
    const m = s.match(/[\d.]+/g).map(Number)
    return s.startsWith('color(srgb') ? [m[0] * 255, m[1] * 255, m[2] * 255, m[3] ?? 1] : [m[0], m[1], m[2], m[3] ?? 1]
  }
  const lum = ([r, g, b]) => {
    const f = (x) => ((x /= 255) <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
  }
  const ratio = (a, b) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
    return (x + 0.05) / (y + 0.05)
  }
  const behind = (el) => {
    for (let x = el; x; x = x.parentElement) {
      const c = rgb(getComputedStyle(x).backgroundColor)
      if (c[3] > 0.95) return c
    }
    return [255, 255, 255]
  }
  const shown = (el) => {
    const r = el.getBoundingClientRect()
    return r.width > 1 && r.height > 1 && getComputedStyle(el).visibility !== 'hidden' && !el.closest('.sr, .print-only')
  }
  const all = [...box.querySelectorAll('*')].filter(shown)
  const name = (el) => (el.innerText || el.ariaLabel || el.className || el.tagName).toString().trim().replace(/\s+/g, ' ').slice(0, 28)
  const sizes = new Set()
  let min = 99

  // ---------- النص: التباين والمقاس والقص والأرقام المنفردة ----------
  const gate = box.querySelector('.gate')
  const g = gate?.getBoundingClientRect()
  const peak = gate ? parseFloat(getComputedStyle(gate.parentElement.querySelector('.gate-edge')).height) : 0
  // عرض القوس عند ارتفاع: عكس منحنى Gate.tsx
  const halfAt = (y) => {
    const [p1, p2] = [[0.219, 0.386], [0.585, 0.798]]
    const at = (t, i) => 3 * (1 - t) ** 2 * t * p1[i] + 3 * (1 - t) * t * t * p2[i] + t ** 3
    if (y <= 0) return 0
    if (y >= 1) return 1
    let [a, b] = [0, 1]
    for (let i = 0; i < 30; i++) at((a + b) / 2, 1) < y ? (a = (a + b) / 2) : (b = (a + b) / 2)
    return at(a, 0)
  }
  const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT)
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const el = n.parentElement
    if (!n.data.trim() || !shown(el) || el.closest('option')) continue
    const s = getComputedStyle(el)
    const size = parseFloat(s.fontSize)
    sizes.add(Math.round(size * 10) / 10)
    if (size < Math.min(13 * zoom, innerWidth * 0.064) - 0.3 && !el.closest('.answer-word')) bad.push(`خط أصغر من 13: ${size} ${name(el)}`)
    if (s.letterSpacing !== 'normal' && s.letterSpacing !== '0px') bad.push(`تباعد حروف: ${name(el)}`)
    if (!el.closest(':disabled')) {
      const c = ratio(rgb(s.color), behind(el))
      min = Math.min(min, c)
      if (c < (size >= 24 ? 3 : 4.5)) bad.push(`تباين ${c.toFixed(2)}: ${name(el)}`)
    }
    const lines = new Map()
    const range = document.createRange()
    range.selectNodeContents(n)
    for (const r of range.getClientRects()) {
      if (r.left < -0.5 || r.right > W + 0.5) bad.push(`نص خارج الشاشة: ${name(el)}`)
      const y = (r.top + r.height * 0.22 - (g?.top ?? 0)) / peak
      if (gate?.contains(el) && y < 1) {
        const half = halfAt(y) * (g.width / 2)
        const mid = g.left + g.width / 2
        if (mid - r.left > half - 1 || r.right - mid > half - 1) bad.push(`يقصّه القوس: ${name(el)}`)
      }
    }
    if (el.closest('li')) {
      for (let i = 0; i < n.data.length; i++) {
        range.setStart(n, i)
        range.setEnd(n, i + 1)
        const y = Math.round(range.getBoundingClientRect().top)
        lines.set(y, (lines.get(y) ?? '') + n.data[i])
      }
      if (lines.size > 1) for (const l of lines.values()) if (/^\s*\d+\s*$/.test(l)) bad.push(`رقم منفرد في سطر: ${name(el)}`)
    }
  }
  for (const el of all) if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0 && !['visible'].includes(getComputedStyle(el).overflowX) && !el.matches('input, select')) bad.push(`محتوى مقصوص: ${name(el)}`)
  if (document.documentElement.scrollWidth > W + 1) bad.push(`تمرير أفقي ${document.documentElement.scrollWidth}`)

  // ---------- العناصر التفاعلية: المساحة والاسم والحد ----------
  for (const el of all.filter((x) => x.matches('button, a[href], input, select, textarea'))) {
    const r = el.getBoundingClientRect()
    if (r.width < 47.5 || r.height < 47.5) bad.push(`لمس ${Math.round(r.width)}×${Math.round(r.height)}: ${name(el)}`)
    const label = el.ariaLabel || el.innerText?.trim() || el.labels?.[0]?.innerText || el.querySelector('img')?.alt
    if (!label) bad.push(`بلا اسم لقارئ الشاشة: ${el.outerHTML.slice(0, 60)}`)
    if (el.matches('.btn:not(.btn-text), .field') && !el.disabled) {
      const s = getComputedStyle(el)
      const fill = rgb(s.backgroundColor)
      const around = behind(el.parentElement)
      const c = Math.max(fill[3] > 0.95 ? ratio(fill, around) : 0, s.borderTopStyle !== 'none' && rgb(s.borderTopColor)[3] > 0.9 ? ratio(rgb(s.borderTopColor), around) : 0)
      if (c < 3) bad.push(`حد العنصر ${c.toFixed(2)}: ${name(el)}`)
    }
  }
  for (const el of all.filter((x) => x.matches('img'))) if (!el.alt) bad.push(`صورة بلا وصف: ${el.src}`)

  // ---------- قواعد الشاشة ----------
  if (root === '#root') {
    if (box.querySelectorAll('.gate').length !== 1) bad.push('القوس ليس مرة واحدة')
    if (box.querySelectorAll('[data-gold]').length > 1) bad.push('الذهبي أكثر من مرة')
    if (box.querySelectorAll('h1').length !== 1) bad.push(`عناوين الصفحة: ${box.querySelectorAll('h1').length}`)
    for (const el of all.filter((x) => getComputedStyle(x).fontFamily.startsWith('"Markazi') && !x.closest('.login-name, .answer-word'))) bad.push(`خط الحالة في غير موضعه: ${name(el)}`)
  }
  return { bad: [...new Set(bad)], min, sizes: [...sizes] }
}

/** آخر عنصر في الصفحة فوق الشريط السفلي بعد التمرير إلى آخرها */
const covered = () => {
  window.scrollTo(0, document.documentElement.scrollHeight)
  const nav = document.querySelector('nav[aria-label="التنقل"]').getBoundingClientRect().top
  const last = [...document.querySelectorAll('.gate *')].filter((e) => e.innerText?.trim() && !e.children.length).map((e) => e.getBoundingClientRect().bottom)
  const over = Math.max(...last) - nav
  window.scrollTo(0, 0)
  return over
}

;(async () => {
  const browser = await chromium.launch()
  const heavy = await fetch(MOCK).then((r) => r.ok, () => false)
  if (!heavy) console.log('! بناء البيانات الثقيلة غير مشغّل على', MOCK)
  const found = new Map()
  const sizes = new Set()
  let min = 99
  let screens = 0
  const jobs = []
  for (const theme of ['light', 'dark']) for (const [w, h] of [[360, 800], [412, 915], [320, 640]]) jobs.push({ theme, w, h, zoom: 1 })
  jobs.push({ theme: 'light', w: 360, h: 800, zoom: 1.3 }, { theme: 'light', w: 360, h: 800, zoom: 2 }, { theme: 'light', w: 320, h: 640, zoom: 2 })
  const run = async ({ theme, w, h, zoom }) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, locale: 'ar', colorScheme: theme, reducedMotion: 'reduce', serviceWorkers: 'block' })
    await ctx.addInitScript(() => Object.defineProperty(navigator, 'share', { value: async () => {}, configurable: true }))
    // المتصفح المختصر يمنع الإشعارات دائماً: الإذن هنا كهاتف لم يُسأل بعد، أو كما يطلبه الفحص
    await ctx.addInitScript(() => Object.defineProperty(Notification, 'permission', { get: () => localStorage.getItem('test.permission') || 'default', configurable: true }))
    const page = await ctx.newPage()
    // حجم الخط الافتراضي في المتصفح: تتبعه وحدة rem كما تتبع إعداد الهاتف
    if (zoom !== 1) await (await ctx.newCDPSession(page)).send('Page.setFontSizes', { fontSizes: { standard: Math.round(16 * zoom), fixed: Math.round(13 * zoom) } })
    page.setDefaultTimeout(8000)
    const at = `${w} ${theme === 'dark' ? 'داكن' : 'فاتح'}${zoom === 1 ? '' : ` خط ${zoom * 100}%`}`
    const note = (where, bad) => bad.forEach((x) => found.set(`${where}: ${x}`, [...(found.get(`${where}: ${x}`) ?? []), at]))
    const check = async (where, root = '#root') => {
      await page.evaluate(() => document.fonts.ready)
      const r = await page.evaluate(inspect, { root, zoom })
      note(where, r.bad)
      if (zoom === 1) r.sizes.forEach((s) => sizes.add(s))
      min = Math.min(min, r.min)
      screens++
    }
    const fold = async (where, sels) => {
      if (zoom !== 1 || h !== 800) return
      for (const s of sels) {
        const over = await page.locator(s).first().evaluate((el, nav) => el.getBoundingClientRect().bottom - (document.querySelector(nav)?.getBoundingClientRect().top ?? innerHeight), NAV)
        if (over > 0) note(where, [`لا يظهر دون تمرير: ${s} (${Math.round(over)})`])
      }
    }
    const tab = async (l) => {
      await page.click(`${NAV} button:has-text("${l}")`)
      await page.waitForSelector(`${NAV} button[aria-current]:has-text("${l}")`)
      await page.evaluate(() => window.scrollTo(0, 0))
    }
    const sheet = async (where, open) => {
      await page.click(open)
      await page.waitForSelector('[role=dialog]')
      await page.waitForTimeout(30)
      await check(where, '.sheet')
      await page.keyboard.press('Escape')
      await page.waitForSelector('[role=dialog]', { state: 'detached' })
    }
    const end = async (where) => {
      const over = await page.evaluate(covered)
      if (over > 0) note(where, [`يغطيه الشريط السفلي (${Math.round(over)})`])
    }

    await page.goto(BASE)
    await page.waitForSelector('.digits')
    await check('الدخول')
    await fold('الدخول', ['.digits', '.field-code', 'button[type=submit]', 'text=رمز QR المطبوع'])
    if (zoom === 1 && h === 800) {
      const share = await page.evaluate(() => document.querySelector('.login-name + p').getBoundingClientRect().bottom / innerHeight)
      if (share > 1 / 3) note('الدخول', [`القوس والشعار والاسم ${(share * 100).toFixed(0)}% من الشاشة`])
    }
    await page.fill('.digits input', '1234567')
    await page.fill('.field-code', '1')
    await page.click('button[type=submit]')
    await page.waitForSelector('[role=alert]')
    await check('الدخول، خطأ')
    const ids = w === 360 && zoom === 1 ? ['5555555', '6666666', '8888888', '7654321', '1234567', '1112223', '4444444'] : ['5555555', '6666666', '1112223']
    if (heavy) {
      await serve(ctx)
      ids.push(DB.heavy.account.login_id)
    }
    for (const id of ids) {
      await page.goto('about:blank')
      await page.goto(`${id === DB.heavy.account.login_id ? MOCK : BASE}#/login?u=${id}&c=12345678`)
      await page.waitForFunction((x) => JSON.parse(localStorage.getItem('portal.data') || 'null')?.account.login_id === x, id)
      await page.waitForSelector(NAV)
      await check(`الرئيسية ${id}`)
      await fold(`الرئيسية ${id}`, ['[data-news] .btn'])
      await end(`الرئيسية ${id}`)
      await tab('النتائج')
      await page.waitForSelector('[data-answer], [data-empty]')
      await page.waitForTimeout(60)
      await check(`النتائج ${id}`)
      if (id !== '1112223') await fold(`النتائج ${id}`, ['.answer-word', '.facts'])
      await end(`النتائج ${id}`)
      if (id === '5555555' || id === '4444444') await sheet(`قائمة النتائج ${id}`, '.bar h1 button')
      if (id === '5555555') {
        await sheet('إثبات النتيجة', 'button:has-text("إثبات النتيجة")')
        await sheet('كيف تُقرأ النتيجة', 'button:has-text("كيف تُقرأ")')
        await sheet('طلب إعادة النظر', '[data-row=appeal] button')
        await page.evaluate(() => window.scrollTo(0, 0))
        await page.click('[aria-label="إخفاء الدرجات"]')
        await check('النتائج مخفية')
        await page.click('[aria-label="إظهار الدرجات"]')
      }
      await tab('السعي')
      await check(`السعي ${id}`)
      if (id === '5555555') await fold(`السعي ${id}`, ['[data-block=waiting] li:last-child'])
      await end(`السعي ${id}`)
      await page.click('.segmented button:has-text("الفصل الثاني")')
      await check('السعي غير منشور')
      await tab('حسابي')
      await check(`حسابي ${id}`)
      await end(`حسابي ${id}`)
      if (id === '5555555') {
        await sheet('اختيار الخروج', 'main button:has-text("تسجيل الخروج")')
        await sheet('تغيير الرمز', 'button:has-text("تغيير الرمز السري")')
        // إعلانات من قاعدة بيانات أقدم: بلا نوع ولا موعد
        await tab('الرئيسية')
        for (let i = 0; i < 2; i++) {
          await page.click('[data-news=announcement] .btn')
          await page.waitForSelector('[data-ann]')
          await check('إعلان')
          await page.click('[aria-label="رجوع"]')
          await page.waitForSelector('[data-news]')
        }
        await page.waitForSelector('[data-news=none]')
        await check('الرئيسية بلا جديد')
      }
    }
    // أيام الامتحانات: الجدول والمواعيد والإعلان، ثم النصوص الطويلة
    for (const id of ['9999999', '2020202', ...(heavy ? [DB.notices.account.login_id, DB.carried.account.login_id] : [])]) {
      await page.goto('about:blank')
      await page.goto(`${id.startsWith('10000') ? MOCK : BASE}#/login?u=${id}&c=12345678`)
      await page.waitForFunction((x) => JSON.parse(localStorage.getItem('portal.data') || 'null')?.account.login_id === x, id)
      await page.waitForSelector('[data-news]')
      await check(`الرئيسية ${id}`)
      await fold(`الرئيسية ${id}`, ['[data-news] .btn'])
      await end(`الرئيسية ${id}`)
      for (const hash of ['#/exams', '#/news', ...(await page.evaluate(() => JSON.parse(localStorage['portal.data']).announcements.filter((a) => a.kind !== 'exams').map((a) => `#/news/${a.id}`))), '#/news/none']) {
        await page.evaluate((h) => (location.hash = h), hash)
        await page.waitForSelector(hash === '#/exams' ? '[data-exams]' : hash === '#/news' ? '[data-news-list]' : hash.endsWith('none') ? 'text=غير متاح' : `[data-ann="${hash.slice(7)}"]`)
        if (hash === '#/exams') while (await page.locator('[aria-expanded=false]').count()) await page.locator('[aria-expanded=false]').first().click()
        await page.evaluate(() => window.scrollTo(0, 0))
        await check(`${hash} ${id}`)
        await end(`${hash} ${id}`)
      }
    }
    // إشعارات الهاتف: مفعّلة، وممنوعة من إعدادات الهاتف
    for (const [permission, saved] of [['granted', '1'], ['denied', '1']]) {
      await page.goto('about:blank')
      await page.goto(`${BASE}#/login?u=5555555&c=12345678`)
      await page.waitForSelector(NAV)
      await page.evaluate(([p, s]) => (localStorage.setItem('test.permission', p), localStorage.setItem('portal.push', s)), [permission, saved])
      await page.reload()
      await page.waitForSelector(NAV)
      await tab('حسابي')
      await sheet(`الإشعارات ${permission}`, `li[data-push=${permission === 'granted' ? 'on' : 'blocked'}] button`)
    }
    await ctx.close()
  }
  const queue = [...jobs]
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let j = queue.shift(); j; j = queue.shift()) await run(j).catch((e) => found.set(`تعذر الفحص ${j.w} ${j.theme} ${j.zoom}: ${e.message.split('\n')[0]}`, ['']))
  }))
  await browser.close()
  console.log(`فُحصت ${screens} شاشة ونافذة. أدنى تباين للنص ${min.toFixed(2)}. المقاسات: ${[...sizes].sort((a, b) => a - b).join('، ')}`)
  for (const [k, v] of found) console.log(`✗ ${k}  [${[...new Set(v)].join('؛ ')}]`)
  console.log(found.size ? `\n${found.size} مخالفة` : '\nلا مخالفات')
  process.exit(found.size ? 1 : 0)
})()
