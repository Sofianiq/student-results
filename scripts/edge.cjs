// حالات حدّية ببيانات كما يرسلها الخادم: بناء غير تجريبي، وطلبات قاعدة البيانات مستبدلة هنا فلا يصل شيء إلى الشبكة
// التشغيل: VITE_SUPABASE_URL=http://portal.mock VITE_SUPABASE_ANON_KEY=test npx vite build --outDir test-results/mock
//          npx vite preview --port 4182 --outDir test-results/mock &  ثم  node scripts/edge.cjs
const { chromium } = require('playwright')
const path = require('path')
const fs = require('fs')

const BASE = process.env.BASE_URL || 'http://localhost:4182/'
const OUT = process.env.SHOTS_DIR || path.join(__dirname, '..', 'test-results')
fs.mkdirSync(OUT, { recursive: true })
const NAV = 'nav[aria-label="التنقل"]'

const { DB, coursework, day, keys, record, serve } = require('./fixtures.cjs')

async function phone(browser, name) {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true, locale: 'ar', colorScheme: 'light', reducedMotion: 'reduce', serviceWorkers: 'block' })
  const page = await ctx.newPage()
  page.setDefaultTimeout(8000)
  const net = await serve(ctx)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && !/ERR_FAILED|Failed to load resource/.test(m.text()) && errors.push(m.text()))
  const ok = (cond, msg) => {
    if (!cond) throw new Error(msg)
  }
  const text = (sel) => page.locator(sel).first().innerText().then((s) => s.replace(/\u2060/g, '').replace(/\u00a0/g, ' '))
  const has = async (sel, ...parts) => {
    const s = await text(sel)
    for (const x of parts) ok(s.includes(x), `«${x}» يظهر في ${sel}. النص: ${s.slice(0, 300)}`)
  }
  const hasNot = async (sel, re, why) => {
    const s = await text(sel)
    ok(!re.test(s), `${why}: وُجد «${s.match(re)?.[0]}» في ${sel}`)
  }
  const tab = async (l) => {
    await page.click(`${NAV} button:has-text("${l}")`)
    await page.waitForSelector(`${NAV} button[aria-current]:has-text("${l}")`)
  }
  /** seen: ما اطّلع عليه الطالب؛ وبلاها كأول دخول على الجهاز */
  const enter = async (d, seen) => {
    await page.goto(BASE)
    await page.evaluate(() => localStorage.clear())
    await page.goto('about:blank')
    await page.goto(`${BASE}#/login?u=${d.account.login_id}&c=1`)
    await page.waitForFunction((x) => JSON.parse(localStorage.getItem('portal.data') || 'null')?.account.login_id === x, d.account.login_id)
    if (!seen) return
    await page.evaluate((s) => localStorage.setItem('portal.seen', JSON.stringify(s)), seen)
    await page.goto(`${BASE}#/home`)
    await page.reload()
    await page.waitForSelector(NAV)
  }
  const pdf = async (n) => {
    await page.emulateMedia({ media: 'print' })
    const f = await page.pdf({ path: path.join(OUT, `${n}.pdf`), preferCSSPageSize: true, printBackground: true })
    await page.emulateMedia({ media: 'screen' })
    ok(f.length > 100_000, 'الملف ليس فارغاً')
    return (f.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length
  }
  return { ctx, page, net, ok, has, hasNot, text, tab, enter, pdf, errors, name, shot: (n) => page.screenshot({ path: path.join(OUT, `${n}.png`) }) }
}

const cases = {
  async 'محجوبة حالياً ولها نتيجة قديمة: الحجب أولاً، والقديمة على بعد ضغطة'({ page, enter, has, tab, ok }) {
    await enter(DB.withheld, keys(DB.withheld))
    await has('[data-news=withheld]', 'النتيجة محجوبة مؤقتاً', 'راجع اللجنة')
    await tab('النتائج')
    await has('[data-empty]', 'محجوبة مؤقتاً')
    await page.click('[data-row=other-year] button')
    await page.waitForSelector('[data-answer=pass]')
    await has('.bar', '2025 – 2026')
    // والقديمة التي لم تُفتح تتقدم
    await enter(DB.withheld, keys(DB.withheld).slice(0, 1))
    ok((await page.locator('[data-news=result]').count()) === 1, 'نتيجة لم تُفتح تتقدم على إشعار الحجب')
  },
  async 'نُشرت نتيجة عام سابق بعد الاطلاع على الحالية: الجديدة تتقدم، ولا يتبدل ما يُقرأ'({ page, enter, has, tab }) {
    await enter(DB.olderLater, keys(DB.olderLater).slice(0, 1))
    await has('[data-news=result]', 'نتيجة المرحلة الأولى جاهزة')
    await tab('النتائج')
    await page.waitForTimeout(400)
    await has('.bar', '2025 – 2026')
    await has('.answer-word', 'ناجح', 'الدور الثاني')
    await tab('الرئيسية')
    await has('[data-news=none]', 'بانتظار نتيجة الفصل الثاني', 'آخر ما نُشر: نتيجة الفصل الأول')
    await tab('النتائج')
    await has('.bar', '2025 – 2026')
  },
  async 'أول دخول على الجهاز: نتيجة قبل يومين جديدة، وسعي قبل 90 يوماً ليس جديداً'({ page, enter, has, ok }) {
    await enter(DB.first)
    await has('[data-news=result]', 'نتيجة الفصل الأول جاهزة')
    ok((await page.$$eval(`${NAV} .dot`, (d) => d.length)) === 1, 'نقطة واحدة على النتائج')
    await page.click('[data-news] .btn')
    await has('[data-answer]', 'مبارك، الأول على المرحلة')
    // بلا رابط لموقع اللجنة: الرمز وPDF وحدهما
    await page.click('button:has-text("إثبات النتيجة")')
    ok((await page.locator('[role=dialog] .rows > li').count()) === 1, 'لا روابط بلا عنوان موقع اللجنة')
  },
  async 'عام مكتمل: كل صف في الرئيسية يفتح نتيجته هو، ولا تتبدل بعد التحديث'({ page, enter, has, net, ok }) {
    await enter(DB.fullYear, keys(DB.fullYear))
    await has('[data-news=none]', 'اكتملت نتائج هذا العام', 'آخر ما نُشر: نتيجة المرحلة الثانية')
    for (const [row, title] of [[1, 'نتيجة الفصل الأول'], [2, 'نتيجة الفصل الثاني'], [0, 'النتيجة السنوية']]) {
      await page.click(`[data-row=year-${row}] button`)
      await page.waitForSelector('[data-answer=pass]')
      await has('.bar', title)
      await page.goBack()
      await page.waitForSelector('[data-news]')
    }
    // نتيجة جديدة تصل والطالب يقرأ غيرها: لا تنقله إليها
    await page.click('[data-row=year-1] button')
    const newer = structuredClone(DB.fullYear)
    newer.records[0].items.at(-1).published_at = new Date().toISOString()
    net.reply = (r) => r.fulfill({ json: { ok: true, data: newer } })
    const before = net.me
    await page.evaluate(() => window.dispatchEvent(new Event('online')))
    await page.waitForSelector(`${NAV} .dot`)
    ok(net.me === before + 1, 'حُدّثت البيانات')
    await has('.bar', 'نتيجة الفصل الأول')
    await page.click(`${NAV} button:has-text("النتائج")`)
    await page.waitForFunction(() => document.querySelector('.bar').innerText.includes('السنوية'))
  },
  async 'أُضيف عام جديد إلى السجل والطالب يقرأ: يبقى في العام الذي فتحه'({ page, enter, tab, has, net }) {
    await enter(DB.olderLater, keys(DB.olderLater))
    await tab('السعي')
    await tab('النتائج')
    await page.click('.bar h1 button')
    await page.locator('[role=dialog] .block-section', { hasText: 'الأولى' }).locator('button').click()
    await has('.bar', '2025 – 2026')
    const next = structuredClone(DB.olderLater)
    next.records.unshift(record('n2', '2027-2028', 3, [coursework(1, 0, 1, 9)]))
    net.reply = (r) => r.fulfill({ json: { ok: true, data: next } })
    await page.evaluate(() => window.dispatchEvent(new Event('online')))
    await page.waitForSelector(`${NAV} .dot`)
    await has('.bar', '2025 – 2026')
    await has('[data-answer]', 'الدور الثاني')
  },
  async 'نُشر سعي الفصل الثاني والطالب يقرأ الأول: يبقى فيه، والنقطة تقوده إلى الجديد'({ page, enter, tab, has, net }) {
    const d = structuredClone(DB.empty)
    d.records[0].items = [coursework(1, 30, 5, 5)]
    net.reply = (r) => r.fulfill({ json: { ok: true, data: d } })
    await enter(DB.empty, [])
    await tab('السعي')
    await has('[data-coursework]', 'سعي الفصل الأول')
    d.records[0].items = [coursework(1, 30, 5, 5), coursework(2, 0, 1, 5)]
    d.records[0].items[0].published_at = await page.evaluate(() => JSON.parse(localStorage.getItem('portal.data')).records[0].items[0].published_at)
    await page.evaluate(() => window.dispatchEvent(new Event('online')))
    await page.waitForSelector(`${NAV} .dot`)
    await has('[data-coursework]', 'سعي الفصل الأول')
    await page.click(`${NAV} button:has-text("السعي")`)
    await page.waitForSelector('[data-coursework]:has-text("سعي الفصل الثاني")')
  },
  async 'الحركة معطلة كلياً في الهاتف: البوابة لا تبقى مغلقة'({ page, enter, tab }) {
    await enter(DB.fullYear, [])
    await page.addStyleTag({ content: '* { animation: none !important }' })
    await tab('النتائج')
    await page.waitForSelector('.leaf', { state: 'detached', timeout: 4000 })
  },
  async 'لا شيء منشور، وبلا سجل'({ page, enter, has, tab }) {
    await enter(DB.empty, [])
    await has('[data-news=none]', 'بانتظار نتيجة الفصل الأول', 'تظهر هنا فور نشرها')
    await has('[data-block=year]', 'بانتظار النشر', 'بانتظار الإعلان')
    await tab('النتائج')
    await has('[data-empty]', 'لم تُعلن بعد')
    await tab('السعي')
    await has('[data-empty]', 'لم يُنشر بعد')
    await enter(DB.noRecords)
    await has('main', 'لا بيانات لهذا الحساب بعد', 'مقرر القسم')
    await page.click('main button:has-text("تسجيل الخروج")')
    await page.waitForSelector('.digits')
  },
  async 'نتيجة غير محسومة: بلا إضاءة ولا ختم، وسعي 0 من 12'({ page, enter, has, text, tab, ok, pdf }) {
    await enter(DB.undecided)
    await has('[data-block=year]', 'لم يُرصد سعي أي مادة بعد')
    await tab('النتائج')
    await has('[data-answer=open]', 'النتيجة غير مكتملة', 'بعد اعتماد كل المواد')
    ok(!(await text('.facts')).includes('التقدير العام'), 'لا خانة تقدير فارغة')
    ok((await page.locator('[data-gold]').count()) === 0, 'الحافة غير مضاءة')
    ok((await pdf('undecided')) === 1, 'صفحة واحدة')
    ok((await page.locator('.doc-foot img').count()) === 0, 'الوثيقة بلا ختم')
  },
  async 'مؤجل: لا يُوعد بنتيجة هذا العام'({ enter, has, tab }) {
    await enter(DB.postponed, keys(DB.postponed))
    await has('[data-news=none]', 'الدراسة مؤجلة هذا العام')
    await has('[data-block=year]', 'مؤجل')
    await tab('النتائج')
    await has('[data-answer=open]', 'مؤجل')
  },
  async 'بيانات ثقيلة: اسم رباعي طويل، ومادة بسطرين، و24 مادة، ووثيقة في صفحة'({ page, enter, has, tab, ok, pdf, shot }) {
    await enter(DB.heavy)
    await has('.bar', 'عبد الرحمن')
    await page.click('[data-news] .btn')
    await has('[data-answer]', 'ناجح', 'بالتحميل')
    await shot('edge-heavy-result')
    ok((await pdf('heavy-result')) === 1, '24 مادة في صفحة واحدة')
    await tab('السعي')
    await has('[data-coursework]', 'رُصدت كل المواد')
    ok((await pdf('heavy-coursework')) === 1, 'كشف 12 مادة في صفحة واحدة')
    await page.click('.segmented button:has-text("الفصل الأول")')
    await has('[data-coursework]', 'رُصدت 4 من 12 مادة')
    await shot('edge-heavy-coursework')
    await tab('حسابي')
    await shot('edge-heavy-account')
    // رقم المادة لا ينفرد في سطر
    for (const t of ['السعي', 'النتائج']) {
      await tab(t)
      const lonely = await page.evaluate(() =>
        [...document.querySelectorAll('main li')].flatMap((li) => {
          const out = []
          const walk = document.createTreeWalker(li, NodeFilter.SHOW_TEXT)
          for (let n = walk.nextNode(); n; n = walk.nextNode()) {
            const lines = new Map()
            for (let i = 0; i < n.data.length; i++) {
              const r = document.createRange()
              r.setStart(n, i)
              r.setEnd(n, i + 1)
              const y = Math.round(r.getBoundingClientRect().top)
              lines.set(y, (lines.get(y) ?? '') + n.data[i])
            }
            if (lines.size > 1) for (const l of lines.values()) if (/^\s*\d+\s*$/.test(l)) out.push(n.data)
          }
          return out
        }),
      )
      ok(lonely.length === 0, `رقم منفرد في سطر: ${lonely}`)
    }
  },
  async 'دون اتصال: آخر نسخة محفوظة مع وقتها، وتعود عند الاتصال'({ page, enter, has, net, tab, ok, shot }) {
    await enter(DB.olderLater, keys(DB.olderLater))
    net.down = true
    await page.reload()
    await page.waitForSelector('.offline')
    await has('.offline', 'لا يوجد اتصال', 'آخر تحديث اليوم')
    ok(/\d+:\d\d/.test(await page.locator('.offline').innerText()), 'ومعها وقتها')
    ok((await page.locator('.offline').evaluate((el) => el.offsetHeight)) < 34, 'في سطر واحد')
    await tab('النتائج')
    await page.waitForSelector('[data-answer=pass]')
    await shot('edge-offline')
    net.down = false
    await page.evaluate(() => window.dispatchEvent(new Event('online')))
    await page.waitForSelector('.offline', { state: 'detached' })
    // خلل في الخدمة لا في إنترنت الطالب
    net.reply = (r) => r.fulfill({ status: 503, body: 'x' })
    await page.reload()
    await has('.offline', 'تعذر التحديث مؤقتاً')
  },
  async 'دون اتصال وبلا نسخة محفوظة: سبب واضح وإعادة محاولة'({ page, enter, has, net }) {
    await enter(DB.olderLater, [])
    await page.evaluate(() => localStorage.removeItem('portal.data'))
    net.down = true
    await page.reload()
    await page.waitForSelector('main button:has-text("إعادة المحاولة")')
    await has('main', 'لا يوجد اتصال بالإنترنت')
    net.down = false
    await page.click('main button:has-text("إعادة المحاولة")')
    await page.waitForSelector(NAV)
  },
  async 'انتهت الجلسة: عودة إلى الدخول مع السبب'({ page, enter, has, net }) {
    await enter(DB.olderLater, [])
    net.reply = (r) => r.fulfill({ json: { ok: false, code: 'session', error: 'انتهت الجلسة. سجّل الدخول مجدداً.' } })
    await page.reload()
    await page.waitForSelector('.digits')
    await has('[role=alert]', 'انتهت الجلسة')
  },
  async 'السحب إلى الأسفل يحدّث البيانات، والقصير لا يفعل'({ page, ctx, enter, net, ok, tab }) {
    await enter(DB.heavy, [])
    await tab('النتائج')
    const cdp = await ctx.newCDPSession(page)
    const pull = async (to) => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 180, y: 260 }] })
      for (let y = 280; y <= to; y += 20) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 180, y }] })
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await page.waitForTimeout(250)
    }
    const before = net.me
    await pull(320)
    ok(net.me === before, 'سحب قصير')
    await pull(560)
    ok(net.me === before + 1, `سحب كامل يحدّث مرة واحدة (${net.me - before})`)
    ok((await page.evaluate(() => (window.scrollTo(0, 600), window.scrollY))) === 600, 'الصفحة تُمرَّر')
    await pull(560)
    ok(net.me === before + 1, 'وفي وسط الصفحة لا يحدّث')
  },
  async 'طالب آخر على الجهاز نفسه: لا يبقى عام اختاره من قبله'({ page, enter, tab, has }) {
    await enter(DB.olderLater, keys(DB.olderLater))
    await tab('النتائج')
    await page.click('.bar h1 button')
    await page.locator('[role=dialog] .block-section', { hasText: 'الأولى' }).locator('button').click()
    await has('.bar', '2025 – 2026')
    await page.goto(`${BASE}#/login?u=1000001&c=1`)
    await page.waitForSelector('[data-news=withheld]')
    await tab('النتائج')
    await has('.bar', '2026 – 2027')
    await has('[data-empty]', 'محجوبة مؤقتاً')
  },
  async 'الإعلانات: يُبلَّغ الخادم بما فُتح وحده، وما فُتح بلا اتصال يصله عند عودته'({ page, enter, has, net, ok, tab }) {
    const seen = () => net.seen.reduce((a, x) => ({ ...a, ...x }), {})
    const until = async (id) => {
      for (let i = 0; i < 40 && !(id in seen()); i++) await page.waitForTimeout(50)
      ok(id in seen(), `وصل ${id}: ${JSON.stringify(net.seen)}`)
    }
    await enter(DB.exams, ['x'])
    // عُرض امتحانه في الرئيسية: اطّلع على الجدول. والإعلان الذي لم يُفتح لا يُحسب
    await has('[data-news=exam]', 'امتحان الغد', 'جدول جديد', 'باطنية')
    await until('ex')
    ok(!('old' in seen()), 'لم يُفتح بعد')
    net.down = true
    await page.click('[data-row=ann-old] button')
    await page.waitForSelector('[data-ann=old]')
    await page.waitForTimeout(150)
    ok(!('old' in seen()) && (await page.evaluate(() => localStorage['portal.opened'])) === '{"old":1}', 'بلا اتصال: محفوظ على الجهاز')
    net.down = false
    await page.evaluate(() => window.dispatchEvent(new Event('online')))
    await until('old')
    await page.waitForFunction(() => !localStorage['portal.opened'])
    // فتحه مرة أخرى لا يعيد الإبلاغ
    const calls = net.seen.length
    await tab('الرئيسية')
    await page.click('[data-row=ann-old] button')
    await page.waitForTimeout(150)
    ok(net.seen.length === calls, `مرة واحدة لكل إعلان (${calls} ثم ${net.seen.length})`)
  },
  async 'إعلان قرأه الطالب على جهاز آخر ليس جديداً، والمعدّل يعود جديداً، والمؤجل أول ما يُقرأ'({ page, enter, has, hasNot, net, ok }) {
    const now = structuredClone(DB.exams)
    now.announcements.forEach((a) => (a.seen = true))
    await enter(DB.exams, ['x'])
    const show = async (d) => {
      net.reply = (r) => r.fulfill({ json: { ok: true, data: d } })
      await page.goto('about:blank')
      await page.evaluate(() => {}).catch(() => {})
      await page.goto(BASE)
      await page.waitForSelector('[data-news]')
      await page.waitForTimeout(120)
    }
    await show(now)
    await hasNot('[data-news]', /جدول جديد/, 'مقروء')
    await hasNot('[data-block=announcements]', /جديد/, 'مقروء على جهاز آخر')
    const ex = now.announcements[0]
    await show({ ...now, announcements: [{ ...ex, seen: false, revision: 2, schedule: [{ ...ex.schedule[0], d: day(2), rows: [{ stage: 3, name: 'باطنية', was: { d: day(1), t: '09:00' } }] }, ex.schedule[1]] }] })
    await has('[data-news=exam]', 'جدول معدّل', 'باطنية', 'بعد غد', 'تغيّر الموعد: كان')
    await show({ ...now, announcements: [{ ...ex, seen: false, revision: 3, schedule: [{ ...ex.schedule[0], off: true }, ex.schedule[1]] }] })
    await has('[data-news=exam]', 'أُجّل إلى إشعار آخر', 'باطنية', 'يُعلن الموعد الجديد هنا')
    await has('[data-block=exams]', 'جراحة')
    await page.reload()
    await page.waitForSelector('[data-news]')
    await has('[data-news=exam]', 'الامتحان القادم', 'جراحة')
    await has('[data-block=exams]', 'باطنية', 'أُجّل إلى إشعار آخر')
    ok((await page.locator('[data-gold]').count()) === 0, 'تنطفئ بعد الاطلاع')
  },
  async 'لمس إشعار النشر أو الرد: يفتح ما نُشر نفسه، والرجوع إلى الرئيسية'({ page, enter, has, net, ok }) {
    const d = DB.notified
    const [now, prev] = d.records
    const id = now.student_id
    const open = (hash) => page.evaluate((h) => (location.hash = h), hash)
    await enter(d, keys(d))
    // النتيجة والسعي والطلب، والتطبيق مفتوح
    await open(`#/news/results-1-${id}`)
    await page.waitForSelector('[data-answer=pass]')
    await has('.bar', '2026 – 2027')
    ok((await page.evaluate(() => location.hash)) === '#/results', 'صفحة النتائج')
    await page.goBack()
    await page.waitForSelector('[data-news]')
    ok((await page.evaluate(() => location.hash)) === '#/home', 'زر الهاتف يعود إلى الرئيسية، لا إلى الإشعار')
    await open(`#/news/results-0-${prev.student_id}`)
    await page.waitForSelector('[data-answer=pass]')
    await has('.bar', '2025 – 2026')
    await open(`#/news/coursework-1-1a2b3c4d-${id}`)
    await has('[data-coursework]', 'رُصدت 2 من 5 مواد')
    await open('#/news/appeals-c0ffee00-1111-4222-8333-444455556666')
    await page.waitForSelector(`${NAV} button[aria-current]:has-text("حسابي")`)
    await has('main', 'مادة تجريبية 1', 'رُوجع السعي وعُدّل.')
    // التطبيق مغلق، ونسخته المحفوظة قبل النشر: يجلب الجديد ثم يفتحه
    const before = { ...d, records: [{ ...now, items: [] }, prev] }
    await page.evaluate((x) => localStorage.setItem('portal.data', JSON.stringify(x)), before)
    let late
    net.reply = (r) => new Promise((go) => (late = () => go(r.fulfill({ json: { ok: true, data: d } }))))
    await page.goto('about:blank')
    await page.goto(`${BASE}#/news/results-1-${id}`)
    await has('main', 'جارٍ التحميل')
    await page.waitForFunction(() => location.hash.startsWith('#/news/results-1-'))
    while (!late) await page.waitForTimeout(20)
    late()
    await page.waitForSelector('[data-answer=pass]')
    await has('.bar', '2026 – 2027')
    // سُحب النشر قبل أن يفتحه، أو لا اتصال: أقرب شاشة، ولا انتظار بلا نهاية
    net.reply = (r) => r.fulfill({ json: { ok: true, data: before } })
    await page.evaluate((x) => localStorage.setItem('portal.data', JSON.stringify(x)), before)
    await page.goto('about:blank')
    await page.goto(`${BASE}#/news/coursework-2-1a2b3c4d-${id}`)
    await page.waitForFunction(() => location.hash === '#/coursework')
    net.reply = null
    net.down = true
    await open(`#/news/results-0-${id}`)
    await page.waitForFunction(() => location.hash === '#/results')
    await page.waitForSelector(NAV)
    net.down = false
    // غير مسجل: يدخل أولاً ثم يُفتح
    await page.evaluate(() => localStorage.clear())
    await page.goto('about:blank')
    await page.goto(`${BASE}#/news/results-1-${id}`)
    await page.waitForSelector('.field')
  },
  async 'محمل بمادتين في سطر واحد بعيد الموعد: مرة واحدة تحت امتحاناته، ويختفي بعد انتهائه'({ page, enter, has, ok, net }) {
    const d = DB.carried
    await enter(d, keys(d))
    await has('[data-block=carried]', 'المادة المحملة', 'حاسوب', 'بعد 9 أيام', 'قاعة 7', 'مادة محملة من المرحلة الثانية')
    ok((await page.locator('[data-block=carried] [data-exam]').count()) === 1 && (await page.locator('[data-block=carried] li').count()) === 1, 'السطر مرة واحدة')
    ok(!/محملة/.test(await page.innerText('[data-block=exams]')), 'وما فوقها امتحانات صفه')
    // انتهى امتحانها: لا يبقى في الرئيسية ما لا فعل له
    const [a] = d.announcements
    net.reply = (r) => r.fulfill({ json: { ok: true, data: { ...d, announcements: [{ ...a, schedule: a.schedule.map((s) => (s.rows.some((x) => x.carried) ? { ...s, d: day(-1) } : s)) }] } } })
    await page.reload()
    await page.waitForFunction(() => !document.querySelector('[data-block=carried]'))
    await page.waitForSelector('[data-news=exam]')
  },
  async 'قاعدة بيانات أقدم: الإعلانات تعمل كما كانت، بلا طلب لا تعرفه'({ page, enter, has, net, ok }) {
    net.old = true
    const old = { ...DB.exams, announcements: [{ id: 'o1', title: 'إعلان قديم', body: 'نص الإعلان', level: 'info', pinned: false, created_at: new Date().toISOString(), created_by_name: null, department: null }] }
    net.reply = (r) => r.fulfill({ json: { ok: true, data: old } })
    await enter(DB.exams, ['x'])
    await page.reload()
    await has('[data-news=announcement]', 'إعلان جديد', 'إعلان قديم')
    await page.click('[data-news] .btn')
    await page.waitForSelector('[data-ann=o1]')
    await has('main', 'نص الإعلان')
    await page.waitForTimeout(150)
    ok(!net.seen.some((x) => 'o1' in x), 'لا يُبلَّغ بها')
    await page.click('[aria-label="رجوع"]')
    await page.waitForSelector('[data-news=none]')
  },
}

;(async () => {
  const browser = await chromium.launch()
  const queue = Object.entries(cases).filter(([n]) => !process.argv[2] || n.includes(process.argv[2]))
  const total = queue.length
  let done = 0
  let failed = 0
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let next = queue.shift(); next; next = queue.shift()) {
        const [name, run] = next
        const t = await phone(browser, name)
        try {
          await run(t)
          if (t.errors.length) throw new Error(`أخطاء في المتصفح: ${t.errors.join(' | ')}`)
          console.log(`✔ ${++done}. ${name}`)
        } catch (e) {
          failed++
          await t.shot(`failed-edge-${failed}`).catch(() => {})
          console.error(`✗ ${name}\n  ${e.message.split('\n').slice(0, 6).join('\n  ')}`)
        }
        await t.ctx.close()
      }
    }),
  )
  await browser.close()
  console.log(failed ? `\nفشل ${failed} من ${total}` : `\nنجحت كل الحالات (${total})`)
  process.exit(failed ? 1 : 0)
})()
