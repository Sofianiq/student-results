// اختبار شامل لبوابة الطالب في الوضع التجريبي باستخدام Playwright: سيناريوهات مستقلة تعمل بالتوازي
// التشغيل: npm run build && npx vite preview --port 4180 &  ثم  node scripts/e2e.cjs
const { chromium } = require('playwright')
const path = require('path')
const fs = require('fs')

const BASE = process.env.BASE_URL || 'http://localhost:4180/'
const OUT = process.env.SHOTS_DIR || path.join(__dirname, '..', 'test-results')
fs.mkdirSync(OUT, { recursive: true })
const NAV = 'nav[aria-label="التنقل"]'
const DIALOG = '[role=dialog]'
const CODE = '12345678'

/** هاتف 360×800 جديد: صفحة وأدواتها، وكل خطأ في المتصفح يُفشل السيناريو */
async function phone(browser, name, options = {}) {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'ar', colorScheme: 'light', reducedMotion: 'reduce', serviceWorkers: 'block', ...options })
  const page = await ctx.newPage()
  const errors = []
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(`PAGEERROR ${e.message}`))
  const ok = (cond, msg) => {
    if (!cond) throw new Error(`${name}: ${msg}`)
  }
  const text = (sel) => page.locator(sel).first().innerText().then((s) => s.replace(/\u2060/g, '').replace(/\u00a0/g, ' '))
  const t = {
    ctx,
    page,
    ok,
    text,
    errors,
    has: async (sel, ...parts) => {
      const s = await text(sel)
      for (const x of parts) ok(s.includes(x), `«${x}» يظهر في ${sel}. النص: ${s.slice(0, 300)}`)
      return s
    },
    hasNot: async (sel, re, why) => {
      const s = await text(sel)
      ok(!re.test(s), `${why}: وُجد ${s.match(re)?.[0]} في ${sel}`)
    },
    shot: (n) => page.screenshot({ path: path.join(OUT, `${n}.png`) }),
    /** ما فوق الشريط السفلي ظاهر دون تمرير */
    visible: (sel) =>
      page
        .locator(sel)
        .first()
        .evaluate((el, nav) => window.scrollY === 0 && el.getBoundingClientRect().bottom <= (document.querySelector(nav)?.getBoundingClientRect().top ?? innerHeight), NAV),
    signIn: async (id, code = CODE) => {
      await page.goto('about:blank')
      await page.goto(`${BASE}#/login?u=${id}&c=${code}`)
      await page.waitForFunction((x) => JSON.parse(localStorage.getItem('portal.data') || 'null')?.account.login_id === x, id)
      await page.waitForSelector(NAV)
    },
    tab: async (label) => {
      await page.click(`${NAV} button:has-text("${label}")`)
      await page.waitForSelector(`${NAV} button[aria-current]:has-text("${label}")`)
    },
    /** التبويبات التي عليها نقطة «جديد» */
    dots: () => page.$$eval(`${NAV} button`, (bs) => bs.filter((b) => b.querySelector('.dot')).map((b) => b.innerText.replace('، جديد', '').trim())),
    pages: async () => {
      await page.emulateMedia({ media: 'print' })
      const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true })
      const doc = await text('.doc')
      await page.emulateMedia({ media: 'screen' })
      // الوثيقة الفارغة نحو 1KB: الخط والشعار والختم أكبر من ذلك بكثير
      ok(pdf.length > 100_000, `ملف PDF فيه محتوى (${pdf.length})`)
      return { count: (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length, doc }
    },
    closed: () => page.waitForSelector(DIALOG, { state: 'detached' }),
  }
  return t
}

const scenarios = {
  async 'الدخول: الخانات السبع، واللصق، والحذف، والرسائل، ثم الرئيسية'({ page, ok, has, text, shot, visible }) {
    await page.goto(BASE)
    await page.waitForSelector('.digits')
    await has('body', 'بوابة الطالب', 'م.م سفيان محمد', 'رمز QR')
    ok((await page.locator('.digit').count()) === 7, 'سبع خانات كما في البطاقة')
    for (const s of ['.digits', '.field-code', 'button[type=submit]', 'text=رمز QR المطبوع']) ok(await visible(s), `${s} يظهر دون تمرير على 360×800`)
    await shot('01-login')
    const cells = async () => (await page.locator('.digit').allInnerTexts()).join('')
    const login = page.getByLabel('رقم الدخول')
    // الأرقام العربية تُقبل، وبعد الرقم السابع ينتقل المؤشر إلى الرمز السري
    await login.focus()
    await page.keyboard.type('١٢٣٤٥٦')
    await page.keyboard.press('Backspace')
    ok((await cells()) === '12345', 'الحذف يمسح آخر خانة')
    await page.keyboard.type('٦٧')
    ok((await cells()) === '1234567', `رقم في كل خانة: ${await cells()}`)
    ok(await page.evaluate(() => document.activeElement?.classList.contains('field-code')), 'ينتقل المؤشر إلى الرمز السري بعد الرقم السابع')
    // لصق رقم مكتوب بفواصل يحل محل القديم
    await login.fill('')
    await login.evaluate((el) => {
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
      set.call(el, '123 45-67')
      el.dispatchEvent(new Event('input', { bubbles: true }))
    })
    ok((await cells()) === '1234567', 'اللصق والتعبئة التلقائية يُقبلان بفواصل')
    // الرسائل تقول ما يُفعل
    await page.click('button[type=submit]')
    await has('[role=alert]', 'الرمز السري فارغ')
    await page.fill('.field-code', '99999999')
    await page.click('button[type=submit]')
    await page.waitForSelector('[role=alert]:has-text("غير صحيح")')
    await has('[role=alert]', 'مقرر القسم')
    ok((await page.getAttribute('.field-code', 'type')) === 'password', 'الرمز مخفي')
    await page.click('[aria-label="إظهار الرمز السري"]')
    ok((await page.getAttribute('.field-code', 'type')) === 'text', 'زر الإظهار يعمل')
    await page.fill('.field-code', '1234 5678')
    await page.keyboard.press('Enter')
    await page.waitForSelector(NAV)
    ok((await text(`${NAV} [aria-current]`)).includes('الرئيسية'), 'يبدأ من الرئيسية')
    await has('.bar', 'علي')
  },

  async 'الدخول ولوحة المفاتيح مفتوحة: الزر ظاهر'({ page, ok }) {
    await page.goto(BASE)
    await page.getByLabel('رقم الدخول').focus()
    for (const height of [500, 440, 400]) {
      await page.setViewportSize({ width: 360, height })
      const [top, bottom] = await page.locator('button[type=submit]').evaluate((el) => [el.getBoundingClientRect().top, el.getBoundingClientRect().bottom])
      ok(top > 0 && bottom <= height, `زر الدخول ظاهر حين يبقى من الشاشة ${height} (${Math.round(bottom)})`)
    }
  },

  async 'بطاقة QR: دخول مباشر، والرمز لا يبقى في العنوان، وبطاقة أخرى تبدّل الحساب'({ page, ok, signIn, has }) {
    await signIn('5555555')
    ok(!page.url().includes(CODE), 'الرمز حُذف من شريط العنوان')
    await page.evaluate((h) => (location.hash = h), `#/login?u=7654321&c=${CODE}`)
    await page.waitForFunction(() => document.querySelector('.bar')?.innerText.includes('زينب'))
    ok(!page.url().includes(CODE), 'والرمز الثاني كذلك')
    await has(NAV, 'الرئيسية')
  },

  async 'نتيجة عام سابق والعام الحالي بلا نتيجة: على الرئيسية، وبضغطة واحدة، وحالتها وتقديرها دون تمرير'({ page, ok, signIn, has, hasNot, visible, dots, tab, shot }) {
    await signIn('5555555')
    await page.waitForSelector('[data-news=result]')
    await has('[data-news]', 'نتيجة المرحلة الأولى جاهزة', '2025 – 2026', 'أُعلنت في')
    ok(await visible('[data-news] .btn-primary'), 'زر عرض النتيجة ظاهر دون تمرير')
    for (const s of ['[data-news]', '[data-block=year]']) await hasNot(s, /ناجح|راسب|مكمل|محمل/, 'لا تُكشف الحالة قبل فتح النتيجة')
    await hasNot('main', /لم تُعلن/, 'لا يُقال إنها لم تُعلن')
    ok((await dots()).join() === 'الرئيسية,السعي,النتائج', `النقاط على الجديد وحده: ${await dots()}`)
    await shot('02-home-new-result')
    await page.click('[data-news] .btn-primary')
    await page.waitForSelector('[data-answer=pass]')
    await has('.bar', 'النتيجة السنوية', '2025 – 2026')
    for (const s of ['.answer-word', '.facts', 'text=التقدير العام']) ok(await visible(s), `${s} ظاهر دون تمرير`)
    await has('[data-answer]', 'ناجح', 'جيد', 'الأول', '40 وحدة')
    await shot('03-result-pass')
    // السعي يبقى في العام الحالي، ولا نسبة ولا مجموع قبل اكتماله
    await tab('السعي')
    await has('[data-coursework]', 'رُصدت 1 من 9 مواد')
    await has('.bar', 'المرحلة الثانية')
    await hasNot('main', /%|المجموع/, 'لا نسبة ولا مجموع قبل رصد كل المواد')
    ok(await visible('[data-block=waiting] li:last-child'), 'المواد التسع في شاشة واحدة')
    await shot('04-coursework')
    ok((await dots()).join() === 'الرئيسية', 'بقيت الإعلانات التي لم تُفتح')
    // المهم في القوس أولاً، ثم العادي؛ وما فُتح لا يعود
    await tab('الرئيسية')
    for (const [eyebrow, title] of [['إعلان مهم', 'موعد امتحانات الدور الثاني'], ['إعلان جديد', 'استلام وثائق النجاح']]) {
      await has('[data-news=announcement]', eyebrow, title)
      await page.click('[data-news] .btn-primary')
      await page.waitForSelector('[data-ann]')
      await has('main', title)
      await page.click('[aria-label="رجوع"]')
      await page.waitForSelector('[data-news]')
    }
    ok((await dots()).join() === '', 'لا نقاط بعد فتح كل جديد')
    await page.waitForSelector('[data-news=none]')
    await has('[data-news]', 'بانتظار نتيجة الفصل الأول', 'آخر ما نُشر: نتيجة المرحلة الأولى')
    await page.click('[data-news] .btn')
    await page.waitForSelector('[data-answer=pass]')
  },

  async 'أيام الامتحانات: امتحان الغد في القوس، وجدول مرحلته وحدها، والتقويم والمشاركة'({ page, ctx, ok, signIn, has, hasNot, visible, dots, shot }) {
    const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
    const day = (n) => new Date(Date.parse(`${new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Baghdad' }).format()}T00:00:00Z`) + n * 864e5)
    await signIn('9999999')
    await has('[data-news=exam]', 'امتحان الغد', 'جدول جديد', 'الفيزياء الشعاعية', DAYS[day(1).getUTCDay()], '9:00 صباحاً', 'قاعة 3')
    ok(await visible('[data-news] .btn'), 'الامتحان وزر الجدول دون تمرير')
    ok((await page.locator('[data-gold]').count()) === 1, 'تُضاء البوابة لجدول لم يره')
    await hasNot('[data-block=exams]', /الفيزياء الشعاعية|الفيزياء العامة/, 'لا يتكرر امتحان القوس، ولا يظهر امتحان مرحلة أخرى')
    await has('[data-block=exams]', 'التشريح الشعاعي للرأس والأطراف العليا', 'بعد 3 أيام', 'علم الأمراض', 'الموعد السابق')
    // ما لم يُقرأ من الإعلانات قبل وضع العام
    ok(await page.evaluate(() => document.querySelector('[data-block=announcements]').getBoundingClientRect().top < document.querySelector('[data-block=year]').getBoundingClientRect().top), 'الإعلانات الجديدة أولاً')
    await shot('30-home-exam')

    await page.click('[data-news] .btn')
    await page.waitForSelector('[data-exams="4"]')
    ok((await page.title()).startsWith('جدول الامتحانات'), 'عنوان الصفحة')
    ok((await page.$$eval('[data-block=mine] [data-exam=next]', (x) => x.length)) === 4, 'امتحانات مرحلته الباقية')
    await hasNot('[data-block=mine]', /الفيزياء العامة|اللغة الإنجليزية/, 'لا امتحان مرحلة أخرى، وما انتهى مطوي')
    await page.click('[data-row=done] button')
    await has('[data-row=done]', 'اللغة الإنجليزية 2', 'انتهى')
    await has('[data-block=notes]', 'تعليمات القاعة', 'إحضار هوية الجامعة')
    await page.click('[data-row=stage-3] button')
    await has('[data-row=stage-3]', 'التصوير المقطعي', 'الرنين المغناطيسي 1')
    await shot('31-exams')
    // التقويم: ما بقي من امتحاناته وحده، بمعرّفات لا تتكرر
    const [file] = await Promise.all([page.waitForEvent('download'), page.click('[data-row=calendar] button')])
    const ics = fs.readFileSync(await file.path(), 'utf8').replace(/\r\n /g, '')
    ok(file.suggestedFilename().endsWith('.ics') && (ics.match(/BEGIN:VEVENT/g) || []).length === 4 && ics.includes('SUMMARY:امتحان الفيزياء الشعاعية') && !ics.includes('الفيزياء العامة'), 'ملف التقويم')
    ok(ics.includes(`DTSTART:${day(1).toISOString().slice(0, 10).replace(/-/g, '')}T060000Z`), 'الوقت بتوقيت الكلية')
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.evaluate(() => Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }))
    await page.click('[data-row=share] button')
    await page.waitForSelector('.toast:has-text("نُسخ النص")')
    const copied = await page.evaluate(() => navigator.clipboard.readText())
    ok(copied.startsWith('امتحانات تقنيات الأشعة والسونار') && copied.split('\n').length === 5, 'نص المشاركة')

    // الرجوع إلى الرئيسية: الجدول لم يعد جديداً
    await page.click('[aria-label="رجوع"]')
    await page.waitForSelector('[data-news=exam]')
    await hasNot('[data-news]', /جدول جديد/, 'قُرئ الجدول')
    ok((await page.locator('[data-gold]').count()) === 0, 'تنطفئ البوابة')
    ok((await dots()).includes('الرئيسية'), 'بقيت إعلانات لم تُفتح')
  },

  async 'المادة المحملة: في الرئيسية باسمها وموعدها، وما لم يذكره الجدول باسمه معه امتحانات مرحلته'({ page, ctx, ok, signIn, has, hasNot, tab, shot }) {
    const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
    const day = (n) => new Date(Date.parse(`${new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Baghdad' }).format()}T00:00:00Z`) + n * 864e5)
    await signIn('2020202')
    // امتحانها بين امتحانات صفه بترتيب موعده، ومعه أنه لمادة محملة ومن أي مرحلة
    await has('[data-news=exam]', 'امتحان الغد', 'الفيزياء الشعاعية')
    const rows = await page.$$eval('[data-block=exams] [data-exam]', (x) => x.map((e) => e.innerText.replace(/\u2060/g, '').replace(/\u00a0/g, ' ')))
    ok(/الكيمياء العامة/.test(rows[0]) && /مادة محملة من المرحلة الأولى/.test(rows[0]) && /قاعة 1/.test(rows[0]) && /بعد غد/.test(rows[0]), `أول ما بعد الغد: ${rows[0]}`)
    ok(!rows.slice(1).some((r) => /محملة/.test(r)), 'امتحانات مرحلته بلا علامة')
    // الثانية لم يذكرها الجدول باسمها: لا موعد يُخمَّن
    await has('[data-block=carried]', 'المادة المحملة', 'فيزياء الذرة', 'مادة محملة من المرحلة الأولى، الفصل الثاني', 'لم يُنشر موعد امتحان باسمها')
    await hasNot('[data-row=carried]', /الكيمياء/, 'لا يتكرر ما ظهر موعده')
    // ومعها امتحانات مرحلتها بأيامها: قد يكتبها الجدول باسم آخر. وما انتهى لا يُذكر
    const lines = await page.$$eval('[data-row=lines-1] .row-tight', (x) => x.map((e) => e.innerText.replace(/[\u2060\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim()))
    const short = (n) => `${DAYS[day(n).getUTCDay()]} ${day(n).getUTCDate()}/${day(n).getUTCMonth() + 1}`
    ok(lines.join('|') === [`الفيزياء العامة ${short(1)}`, `الكيمياء العامة ${short(2)}`, `تشريح الهيكل العظمي ${short(3)}`].join('|'), `امتحانات مرحلتها: ${lines.join('|')}`)
    ok(await page.evaluate(() => document.querySelector('[data-block=carried]').getBoundingClientRect().top < document.querySelector('[data-block=year]').getBoundingClientRect().top), 'قبل وضع العام')
    await shot('34-home-carried')
    await page.click('[data-row=lines-1] button')
    await page.waitForSelector('[data-exams="5"]')
    ok(await page.evaluate(() => { const r = document.querySelector('[data-row=stage-1]').getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight }), 'امتحانات مرحلتها أمامه')
    ok((await page.getAttribute('[data-row=stage-1] button', 'aria-expanded')) === 'true', 'ومفتوحة')
    await has('[data-row=stage-1]', 'الفيزياء العامة', 'تشريح الهيكل العظمي')
    await has('[data-block=carried]', 'فيزياء الذرة', 'تُراجع امتحانات مرحلتها أدناه')
    await has('[data-block=mine]', 'الكيمياء العامة', 'مادة محملة من المرحلة الأولى')
    await shot('35-exams-carried')
    // التقويم والمشاركة يميزانها
    const [file] = await Promise.all([page.waitForEvent('download'), page.click('[data-row=calendar] button')])
    const ics = fs.readFileSync(await file.path(), 'utf8').replace(/\r\n /g, '').replace(/\u00a0/g, ' ')
    ok((ics.match(/BEGIN:VEVENT/g) || []).length === 5 && /SUMMARY:امتحان الكيمياء العامة/.test(ics) && /مادة محملة من المرحلة الأولى/.test(ics), 'في التقويم')
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.evaluate(() => Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }))
    await page.click('[data-row=share] button')
    await page.waitForSelector('.toast:has-text("نُسخ النص")')
    ok((await page.evaluate(() => navigator.clipboard.readText())).replace(/\u00a0/g, ' ').includes('الكيمياء العامة (محملة من المرحلة الأولى) (قاعة 1)'), 'في النص المشارك')
    // الرجوع إلى حيث كان
    await page.click('[aria-label="رجوع"]')
    await page.waitForSelector('[data-news]')

    // لا جدول بعد: الاسم وحده، ولا شيء يُضغط. ومن لا يحمل مادة لا يرى شيئاً
    await signIn('6666666')
    await has('[data-block=carried]', 'المواد المحملة', 'الكيمياء العامة', 'فيزياء الذرة', 'لم يُنشر موعد امتحان باسمها بعد')
    ok((await page.locator('[data-row=carried]').count()) === 2 && (await page.locator('[data-block=carried] button').count()) === 0, 'مادتان بلا زر')
    await signIn('9999999')
    ok((await page.locator('[data-block=carried]').count()) === 0 && !/محملة/.test(await page.innerText('main')), 'لا محملة')
    await tab('النتائج')
  },

  async 'الإعلان: قائمته، وموعده ونصه ورابطه، والرجوع، والرابط المباشر'({ page, ok, signIn, has, hasNot, shot }) {
    await signIn('9999999')
    await has('[data-block=announcements]', 'استلام هويات الطلبة', 'مهم', 'ندوة الوقاية من الإشعاع في المختبرات', 'القاعة الكبرى')
    await page.click('[data-row=ann-demo-cards] button')
    await page.waitForSelector('[data-ann=demo-cards]')
    await has('[data-ann]', 'إعلان مهم', 'استلام هويات الطلبة', 'الكلية')
    ok((await page.$$eval('.prose ul li', (x) => x.map((e) => e.innerText.replace(/\u00a0/g, ' ')))).join('|') === 'الهوية القديمة|صورة شخصية حديثة عدد 2', 'قائمة من النص العادي')
    ok((await page.getAttribute('.prose a', 'href')) === 'tel:07700000000', 'رقم الهاتف يُضغط')
    const link = page.locator('a.btn')
    ok((await link.getAttribute('href')) === 'https://example.com/id-card' && (await link.getAttribute('rel')) === 'noreferrer' && (await link.innerText()).includes('example.com'), 'الرابط واسم موقعه')
    ok((await page.locator('[data-row=calendar]').count()) === 0, 'لا تقويم لإعلان بلا موعد')
    await shot('32-announcement')
    // زر الهاتف كزر الرجوع
    await page.goBack()
    await page.waitForSelector('[data-news]')
    await page.click('[data-row=ann-demo-talk] button')
    await has('[data-ann]', 'بعد 6 أيام', '10:00 صباحاً', 'القاعة الكبرى', 'قسم تقنيات الأشعة والسونار')
    await shot('33-event')
    const [file] = await Promise.all([page.waitForEvent('download'), page.click('[data-row=calendar] button')])
    ok(fs.readFileSync(await file.path(), 'utf8').includes('LOCATION:القاعة الكبرى'), 'موعد واحد في التقويم')
    await page.click('[aria-label="رجوع"]')
    await page.waitForSelector('[data-news]')
    // كل الإعلانات، ومنها الجدول الذي يعرض القوس امتحانه
    await page.evaluate(() => (location.hash = '#/news'))
    await page.waitForSelector('[data-news-list]')
    await has('main', 'جدول امتحانات الفصل الأول', 'استلام وثائق النجاح', 'إعلان واحد لم يُقرأ')
    await page.click('[data-row=ann-demo-exams] button')
    await page.waitForSelector('[data-exams]')
    // رابط مباشر إلى إعلان، وإلى إعلان انتهى
    await page.goto('about:blank')
    await page.goto(`${BASE}#/news/demo-forms`)
    await has('[data-ann=demo-forms]', 'استلام وثائق النجاح')
    await page.click('[aria-label="رجوع"]')
    await page.waitForSelector('[data-news]')
    await page.evaluate(() => (location.hash = '#/news/gone'))
    await page.waitForSelector('text=الإعلان غير متاح')
    await hasNot('main', /undefined|null/, 'لا قيمة فارغة')
  },

  async 'الشريط السفلي يقود إلى النتيجة الجديدة، والحالات الأخرى بالهيكل نفسه'({ page, ok, signIn, has, visible, tab, shot }) {
    for (const [id, tone, word, parts] of [
      ['6666666', 'carry', 'ناجح', ['بالتحميل', 'الانتقال إلى المرحلة الثانية', 'المواد المحملة', 'الكيمياء العامة', 'العام الدراسي اللاحق']],
      ['8888888', 'fail', 'راسب', ['لم تُجتز 5 مواد', 'مواد لم تُجتز', 'مقرر القسم']],
      ['7654321', 'carry', 'مكمل', ['مواد الدور الثاني', 'علم الأمراض', 'نتيجة فصل واحد']],
    ]) {
      await signIn(id)
      await tab('النتائج')
      await page.waitForSelector(`[data-answer=${tone}]`)
      await has('.answer-word', word)
      await has('main', ...parts)
      ok((await visible('.answer-word')) && (await visible('.facts')), `${word}: الحالة وما تحتها دون تمرير`)
      // ما لم يُجتز أولاً، قبل بقية المواد
      ok(await page.evaluate(() => document.querySelector('[data-block=failed]').getBoundingClientRect().top < [...document.querySelectorAll('.block-title')].at(-1).getBoundingClientRect().top), `${word}: ما لم يُجتز أولاً`)
      ok((await page.locator('[data-gold]').count()) === (id === '6666666' ? 1 : 0), `${word}: الحافة المضاءة لكل ناجح وحده`)
      await shot(`05-result-${id}`)
    }
  },

  async 'فتح نتيجة جديدة: البوابة تنفتح مرة واحدة، بلا كشف قبلها'({ page, ok, signIn, tab }) {
    await signIn('5555555')
    await page.click('[data-news] .btn-primary')
    await page.waitForSelector('.leaf')
    ok((await page.locator('[data-gold]').count()) === 0, 'لا تُضاء الحافة قبل انفتاح البوابة')
    // الضلفتان في منتصف الحركة لا توسّعان الصفحة فتنزاح
    await page.evaluate(() => document.getAnimations().filter((a) => /^leaf/.test(a.animationName)).forEach((a) => (a.pause(), (a.currentTime = 380))))
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= 360 && Math.round(visualViewport.width) === 360), 'لا تنزاح الشاشة أثناء الحركة')
    await page.evaluate(() => document.getAnimations().forEach((a) => a.play()))
    const started = Date.now()
    await page.waitForSelector('.leaf', { state: 'detached' })
    ok(Date.now() - started < 900, 'الحركة أقل من 0.6 ثانية')
    await page.waitForSelector('[data-gold]')
    await tab('الرئيسية')
    await tab('النتائج')
    await page.waitForSelector('[data-answer]')
    ok((await page.locator('.leaf').count()) === 0, 'لا تتكرر بعد الاطلاع')
  },

  async 'السعي: اكتمال الرصد، والفصل غير المنشور، وكشف PDF في صفحة'({ page, ok, signIn, tab, has, hasNot, pages }) {
    await signIn('7654321')
    await tab('السعي')
    await has('[data-coursework]', 'رُصدت كل المواد', 'المجموع 148 من 260')
    ok((await page.locator('[data-block=waiting]').count()) === 0, 'لا قائمة انتظار بعد الاكتمال')
    let p = await pages()
    ok(p.count === 1 && p.doc.includes('كشف السعي الفصلي') && p.doc.includes('زينب حيدر') && p.doc.includes('148'), 'كشف مكتمل في صفحة واحدة')
    await page.click('.segmented button:has-text("الفصل الثاني")')
    await has('[data-empty]', 'لم يُنشر بعد')
    ok((await page.locator('[aria-label="حفظ كشف السعي PDF"]').count()) === 0, 'لا PDF لما لم يُنشر')
    await signIn('1234567')
    await tab('السعي')
    await has('[data-coursework]', 'رُصدت 6 من 7 مواد')
    await has('[data-block=waiting]', 'اللغة الإنجليزية')
    await hasNot('main', /نظري|عملي|%|المجموع/, 'مجموع كل مادة وحده')
    p = await pages()
    ok(p.count === 1 && p.doc.includes('رُصدت 6 من 7 مواد') && !p.doc.includes('187') && p.doc.includes('نسخة للاطلاع'), 'كشف غير مكتمل بلا مجموع عام')
  },

  async 'المراحل الأربع: سجل النتائج بحالة كل عام، من الأقدم إلى الأحدث'({ page, ok, signIn, tab, has, closed }) {
    await signIn('4444444')
    await tab('النتائج')
    await page.click('.bar h1 button')
    const titles = (await page.locator(`${DIALOG} .block-title`).allInnerTexts()).map((x) => x.replace(/\u2060/g, '').replace(/\u00a0/g, ' '))
    ok(titles.map((x) => /الأولى|الثانية|الثالثة|الرابعة/.exec(x)?.[0]).join() === 'الأولى,الثانية,الثالثة,الرابعة', `ترتيب المراحل: ${titles}`)
    // السجل بحالة كل عام، والمعروضة مؤشَّرة
    const record = (await page.locator(`${DIALOG} .rows button`).allInnerTexts()).map((x) => x.replace(/\s+/g, ' ').trim())
    ok(record.join('|') === 'النتيجة السنوية ناجح|النتيجة السنوية ناجح (الدور الثاني)|النتيجة السنوية ناجح|نتيجة الفصل الأول ناجح', `سجل النتائج: ${record}`)
    ok((await page.locator(`${DIALOG} [aria-current=true]`).innerText()).includes('نتيجة الفصل الأول'), 'المعروضة الآن مؤشَّرة')
    await page.keyboard.press('Escape')
    await closed()
    for (const [stage, year] of [['الأولى', '2023 – 2024'], ['الثانية', '2024 – 2025'], ['الثالثة', '2025 – 2026']]) {
      await page.click('.bar h1 button')
      await page.locator(`${DIALOG} .block-section`, { hasText: stage }).locator('button').click()
      await closed()
      await page.waitForFunction((y) => document.querySelector('.bar').innerText.replace(/\u2060/g, '').replace(/\u00a0/g, ' ').includes(y), year)
      await has('[data-answer]', 'ناجح')
    }
    await tab('السعي')
    await page.click('.bar h1 button')
    ok((await page.locator(`${DIALOG} .rows > li`).count()) === 4, 'اختيار العام يتسع لأربع مراحل')
    await page.click(`${DIALOG} button:has-text("المرحلة الأولى")`)
    await has('[data-empty]', 'لم يُنشر بعد')
  },

  async 'إثبات النتيجة: الرمز والنسخ والمشاركة وPDF، ودليل القراءة'({ ctx, page, ok, signIn, tab, has, pages, closed }) {
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.addInitScript(() => Object.defineProperty(navigator, 'share', { value: async (d) => void (window.shared = d), configurable: true }))
    await signIn('1234567')
    await tab('النتائج')
    // العام السابق: النتيجة السنوية بفصليها
    await page.click('.bar h1 button')
    await page.click(`${DIALOG} button:has-text("النتيجة السنوية")`)
    await closed()
    await has('main', 'الفصل الأول', 'الفصل الثاني', 'بقرار', 'في الدور الثاني')
    let p = await pages()
    ok(p.count === 1, 'النتيجة السنوية في صفحة واحدة')
    for (const x of ['نتيجة الامتحانات النهائية', 'نسخة للاطلاع', 'رمز التحقق', 'معتمد من اللجنة الامتحانية', 'علي حسين كاظم الموسوي']) ok(p.doc.includes(x), `الوثيقة فيها «${x}»`)
    ok((await page.locator('.doc .doc-qr svg path').count()) === 1, 'وفيها رمز QR')
    ok((await page.locator('main img, main .doc-qr').count()) === 0, 'والشاشة بلا ختم ولا QR')
    await page.click('button:has-text("إثبات النتيجة")')
    await has(DIALOG, 'DEMO-0001-PREV', 'الوثيقة الرسمية تصدر من اللجنة')
    await page.click(`${DIALOG} button:has-text("نسخ رابط التحقق")`)
    await page.waitForSelector('.toast:has-text("نُسخ")')
    ok((await page.evaluate(() => navigator.clipboard.readText())).includes('#/verify/'), 'نُسخ رابط التحقق')
    await page.click(`${DIALOG} button:has-text("مشاركة")`)
    ok((await page.evaluate(() => window.shared.url)).includes('#/verify/'), 'ومشاركته')
    // حفظ PDF يفتح نافذة الطباعة باسم ملف مفهوم
    await page.evaluate(() => (window.print = () => (window.printed = document.title)))
    await page.click(`${DIALOG} button:has-text("حفظ النتيجة PDF")`)
    await page.waitForFunction(() => window.printed)
    ok((await page.evaluate(() => window.printed)) === 'النتيجة السنوية المرحلة الأولى - علي حسين كاظم الموسوي', 'اسم الملف: النتيجة والمرحلة والاسم')
    await closed()
    await page.click('button:has-text("كيف تُقرأ النتيجة؟")')
    await has(DIALOG, 'ناجح بالتحميل', 'مكمل', 'راسب', 'امتياز', '90 – 100', 'عند ملاحظة خطأ')
  },

  async 'إخفاء الدرجات: في كل الشاشات، ويبقى بعد إعادة الفتح'({ page, ok, signIn, tab, hasNot, closed, shot }) {
    await signIn('8888888')
    await tab('النتائج')
    await page.waitForSelector('[data-answer]')
    await page.click('[aria-label="إخفاء الدرجات"]')
    const secret = /راسب|ضعيف|جيد|متوسط|مقبول|امتياز|لم تُجتز|38/
    await hasNot('main', secret, 'النتيجة مخفية')
    ok((await page.locator('[data-block=failed], [data-answer]').count()) === 0, 'ولا يُستدل عليها من ترتيب المواد')
    await shot('06-hidden')
    await page.reload()
    await page.waitForSelector(NAV)
    for (const t of ['الرئيسية', 'السعي', 'النتائج', 'حسابي']) {
      await tab(t)
      await hasNot('main', secret, `الإخفاء باقٍ في «${t}» بعد إعادة الفتح`)
    }
    await tab('النتائج')
    await page.click('.bar h1 button')
    await hasNot(DIALOG, secret, 'وفي سجل النتائج')
    await page.keyboard.press('Escape')
    await closed()
    await page.click('main button:has-text("إظهار النتيجة")')
    await page.waitForSelector('[data-answer=fail]')
  },

  async 'إشعارات الهاتف: دعوة تُغلق، وتفعيل بموافقة الهاتف، وإيقاف من حسابي'({ page, ctx, ok, signIn, tab }) {
    await ctx.addInitScript(() => {
      Object.defineProperty(Notification, 'permission', { get: () => localStorage.getItem('test.permission') || 'default' })
      Notification.requestPermission = async () => (localStorage.setItem('test.permission', 'granted'), 'granted')
    })
    await signIn('1234567')
    const row = (state) => page.locator(`li[data-push=${state}]`)
    await page.click('button[aria-label="إخفاء دعوة الإشعارات"]')
    ok((await page.locator('li[data-push]').count()) === 0, 'الدعوة أُغلقت')
    await tab('حسابي')
    await row('off').locator('button').click()
    await page.waitForSelector('text=فُعّلت الإشعارات على هذا الهاتف')
    await row('on').locator('button').click()
    await page.click(`${DIALOG} button:has-text("إيقاف الإشعارات")`)
    await row('off').waitFor()
    await page.evaluate(() => localStorage.setItem('test.permission', 'denied'))
    await page.reload()
    await row('blocked').locator('button').click()
    await page.waitForSelector(`${DIALOG} >> text=من إعدادات الهاتف`)
  },

  async 'حسابي: البيانات، والمظهر، وتغيير الرمز، والخروج بتأكيد'({ page, ok, signIn, tab, has, closed, shot }) {
    await signIn('1234567')
    await tab('حسابي')
    await has('[data-account]', 'علي حسين كاظم الموسوي', '1234567', 'تقنيات الأشعة والسونار', 'المرحلة الثانية', 'الصباحية')
    await has('main', 'م.م سفيان محمد', 'الإصدار')
    await shot('07-account')
    const theme = () => page.evaluate(() => [document.documentElement.classList.contains('dark'), document.querySelector('meta[name=theme-color]').content, localStorage.getItem('portal.theme')].join())
    await page.click('.segmented button:has-text("داكن")')
    ok((await theme()) === 'true,#04100b,dark', `الداكن: ${await theme()}`)
    await page.click('.segmented button:has-text("تلقائي")')
    ok((await theme()) === 'false,#064a33,', 'التلقائي يتبع الجهاز')
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.waitForFunction(() => document.documentElement.classList.contains('dark'))
    await page.emulateMedia({ colorScheme: 'light' })
    // تغيير الرمز: القصير وغير المطابق لا يُقبلان
    await page.click('button:has-text("تغيير الرمز السري")')
    const field = (n) => page.locator(DIALOG).getByLabel(n, { exact: true })
    const save = () => page.click(`${DIALOG} button[type=submit]`)
    await field('الرمز الحالي').fill(CODE)
    await field(/^الرمز الجديد/).fill('abc')
    await save()
    await has('[role=alert]', '6 خانات على الأقل')
    await field(/^الرمز الجديد/).fill('newcode2026')
    await field('تأكيد الرمز الجديد').fill('newcode2027')
    await save()
    await has('[role=alert]', 'التأكيد لا يطابق')
    await field('تأكيد الرمز الجديد').fill('newcode2026')
    await save()
    await page.waitForSelector('.toast:has-text("تم تغيير الرمز")')
    await closed()
    // الخروج بتأكيد: يمسح بيانات الطالب من الجهاز
    await page.click('main button:has-text("تسجيل الخروج")')
    await page.click(`${DIALOG} button:has-text("إلغاء")`)
    await closed()
    await page.click('main button:has-text("تسجيل الخروج")')
    await page.click(`${DIALOG} button:has-text("خروج من هذا الجهاز")`)
    await page.waitForSelector('.digits')
    ok(await page.evaluate(() => !localStorage.getItem('portal.data') && !localStorage.getItem('portal.token')), 'لا تبقى بيانات على الجهاز')
    await page.getByLabel('رقم الدخول').fill('1234567')
    await page.fill('.field-code', 'newcode2026')
    await page.click('button[type=submit]')
    await page.waitForSelector(NAV)
  },

  async 'طلب إعادة النظر: التحقق، ومنع التكرار، ومتابعة الرد'({ page, ok, signIn, tab, has, dots, closed }) {
    await signIn('7654321')
    ok((await dots()).includes('حسابي'), 'رد جديد: نقطة على «حسابي»')
    await has('[data-row=answer]', 'رد جديد', 'الفيزياء الشعاعية')
    await tab('النتائج')
    await page.click('[data-row=appeal] button')
    await has(DIALOG, 'خلال أسبوع من إعلان النتائج')
    const send = () => page.click(`${DIALOG} button[type=submit]`)
    await send()
    await has(`${DIALOG} [role=alert]`, 'المادة غير مختارة')
    await page.selectOption(`${DIALOG} select`, 'علم الأمراض')
    await page.fill(`${DIALOG} textarea`, 'قصير')
    await send()
    await has(`${DIALOG} [role=alert]`, '10 أحرف')
    await page.fill(`${DIALOG} textarea`, 'المطلوب مراجعة ورقة الامتحان النهائي، فالدرجة أقل من المتوقع.')
    await send()
    await page.waitForSelector(`${DIALOG} :text("استلمت اللجنة الطلب")`)
    await page.click(`${DIALOG} button:has-text("تم")`)
    await closed()
    await page.click('[data-row=appeal] button')
    ok(/<option value="علم الأمراض" disabled/.test(await page.locator(`${DIALOG} select`).innerHTML()), 'لا طلب ثانٍ للمادة نفسها قبل الرد')
    await page.keyboard.press('Escape')
    await closed()
    await tab('حسابي')
    await has('[data-block=appeals]', 'علم الأمراض', 'بانتظار اللجنة', 'مقبول', 'رد اللجنة الامتحانية', 'رد جديد')
    ok(!(await dots()).includes('حسابي'), 'تزول النقطة بعد الاطلاع على الرد')
    await tab('الرئيسية')
    ok((await page.locator('[data-row=answer]').count()) === 0, 'ويزول من الرئيسية')
  },

  async 'نتيجة محجوبة: لا درجات ولا رمز تحقق، ويبقى السعي'({ page, ok, signIn, tab, has, hasNot, shot }) {
    await signIn('1112223')
    await has('[data-news=withheld]', 'النتيجة محجوبة مؤقتاً', 'يرجى مراجعة اللجنة الامتحانية')
    await page.click('[data-news] .btn')
    await has('[data-empty]', 'محجوبة مؤقتاً', 'يرجى مراجعة اللجنة الامتحانية')
    await hasNot('main', /التقدير|رمز التحقق|إثبات/, 'لا نتيجة ولا إثبات')
    ok((await page.locator('.doc').count()) === 0, 'ولا وثيقة للطباعة')
    await shot('08-withheld')
    await tab('السعي')
    await has('[data-coursework]', 'رُصدت 6 من 7 مواد')
  },

  async 'بطاقة التثبيت: شريط أندرويد السفلي يتبع وضع الهاتف، والتطبيق قابل للتثبيت'({ page, ok }) {
    const m = await (await page.request.get(`${BASE}manifest.webmanifest`)).json()
    // لون البطاقة واحد للوضعين ويثبت في الهاتف منذ التثبيت: بلا لون يتبع الشريط السفلي وضع الهاتف
    ok(!('theme_color' in m), `لا لون ثابتاً للشريط السفلي (${m.theme_color})`)
    ok(m.background_color === '#064a33', 'شاشة الإقلاع بلون الحقل')
    // شروط التثبيت في كروم: الاسم، وأيقونتا 192 و512، وصفحة البداية، وطريقة العرض
    ok(m.name && m.short_name && m.start_url && m.display === 'standalone' && ['192x192', '512x512'].every((s) => m.icons.some((i) => i.sizes === s)), 'شروط التثبيت مستوفاة')
    await page.goto(BASE)
    ok((await page.getAttribute('meta[name=theme-color]', 'content')) === '#064a33', 'والشريط العلوي من الصفحة نفسها')
  },

  async 'النوافذ: زر الرجوع يغلقها ولا يغادر الشاشة، والتركيز يعود إلى زرها'({ page, ok, signIn, tab, closed }) {
    await signIn('5555555')
    await tab('السعي')
    await tab('النتائج')
    await page.waitForSelector('[data-answer]')
    const here = page.url()
    const opener = 'button:has-text("إثبات النتيجة")'
    await page.click(opener)
    await page.waitForSelector(DIALOG)
    await page.goBack()
    await closed()
    ok(page.url() === here && (await page.locator('[data-answer]').count()) === 1, 'الرجوع يغلق النافذة وحدها')
    await page.click(opener)
    for (let i = 0; i < 9; i++) await page.keyboard.press('Tab')
    ok(await page.evaluate((d) => !!document.activeElement.closest(d), DIALOG), 'التنقل بلوحة المفاتيح يبقى داخلها')
    await page.click(`${DIALOG} [aria-label="إغلاق"]`)
    await closed()
    ok((await page.evaluate(() => document.activeElement.innerText)).includes('إثبات النتيجة'), 'التركيز يعود إلى زرها')
    // لا أثر لها في سجل التنقل: الرجوع التالي إلى الشاشة السابقة
    await page.waitForFunction(() => !history.state?.sheet)
    await page.goBack()
    await page.waitForSelector('[data-coursework]')
    // اختيار من القائمة ثم الرجوع
    await page.click('.bar h1 button')
    await page.click(`${DIALOG} button:has-text("المرحلة الأولى")`)
    await closed()
    await page.waitForSelector('[data-empty]')
  },
}

;(async () => {
  const browser = await chromium.launch()
  const queue = Object.entries(scenarios).filter(([n]) => !process.argv[2] || n.includes(process.argv[2]))
  const total = queue.length
  let done = 0
  let failed = 0
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let next = queue.shift(); next; next = queue.shift()) {
        const [name, run] = next
        // حركة البوابة تُختبر بمدتها الحقيقية
        const t = await phone(browser, name, name.startsWith('فتح نتيجة') ? { reducedMotion: 'no-preference' } : {})
        t.page.setDefaultTimeout(8000)
        try {
          await run(t)
          if (t.errors.length) throw new Error(`أخطاء في المتصفح: ${t.errors.join(' | ')}`)
          console.log(`✔ ${++done}. ${name}`)
        } catch (e) {
          failed++
          await t.page.screenshot({ path: path.join(OUT, `failed-${failed}.png`) }).catch(() => {})
          console.error(`✗ ${name}\n  ${e.message.split('\n').slice(0, 6).join('\n  ')}`)
        }
        await t.ctx.close()
      }
    }),
  )
  await browser.close()
  console.log(failed ? `\nفشل ${failed} من ${total}` : `\nنجحت كل السيناريوهات (${total})`)
  process.exit(failed ? 1 : 0)
})()
