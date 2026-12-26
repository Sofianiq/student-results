// بيانات وهمية بشكل بيانات الخادم، لاختبار الحالات الحدّية (edge.cjs) وفحص التصميم (ui-checks.cjs)
const ago = (days) => new Date(Date.now() - days * 864e5).toISOString()
const LONG = 'علم الأحياء المجهرية الطبية والتشخيص المختبري المتقدم 2'
// الأسماء نفسها في الفصلين عمداً: قد تتكرر مادة باسمها فيهما
const subjects = (n) => Array.from({ length: n }, (_, i) => (i === 1 ? LONG : `مادة تجريبية ${i + 1}`))
const rows = (n, failed = 0) => subjects(n).map((name, i) => (i < failed ? { name, units: 3, label: 'ضعيف', note: 'محملة', tone: 'carry' } : { name, units: 2, label: 'جيد جداً', note: 'ناجح', tone: 'ok' }))
const snap = (scope, o = {}, n = 5, failed = 0) => {
  const sections = (scope ? [scope] : [1, 2]).map((t) => ({ term: t, label: o.overallLabel ?? 'جيد', units: n * 2, rows: rows(n, failed) }))
  return { v: 1, scope, sections, overallLabel: 'جيد', units: n * sections.length * 2, status: 'pass', statusText: 'ناجح', failedTitle: '', failed: sections.flatMap((s) => s.rows.filter((r) => r.tone !== 'ok').map((r) => r.name)), round: 'الأول', rank: null, ...o }
}
const result = (term, days, data = snap(term)) => ({ term, kind: 'results', published_at: ago(days), data })
const coursework = (term, days, done, of) => ({ term, kind: 'coursework', published_at: ago(days), data: { v: 1, subjects: subjects(of).map((name, i) => ({ name, units: 2, cw: i < done ? (i ? 30.5 : 9) : null, max: 40 })) } })
const record = (id, year, stage, items, o = {}) => ({ student_id: id, full_name: 'طالب تجريبي للاختبار', year, department: 'قسم تجريبي', department_id: 'd', stage, shift: 'morning', status: 'active', verify_code: 'ABCD1234ABCD1234', items, ...o })
const payload = (login, records, o = {}) => ({ account: { login_id: login, code_changed: true }, college: { university_name: 'جامعة السراج الأهلية', college_name: 'كلية التقنيات الصحية والطبية' }, notice: null, exam_url: 'https://example.test/', records, announcements: [], appeals_open: false, appeals_note: null, appeals: [], server_time: new Date().toISOString(), ...o })
const NAME = 'عبد الرحمن عبد الكريم عبد الوهاب السامرائي'
const DB = {
  withheld: payload('1000001', [record('w1', '2026-2027', 2, [coursework(1, 45, 9, 9)], { withheld: true, withheld_note: 'راجع اللجنة', verify_code: null }), record('w0', '2025-2026', 1, [result(0, 300)])]),
  olderLater: payload('1000002', [record('n1', '2026-2027', 2, [result(1, 45)]), record('n0', '2025-2026', 1, [result(0, 1, snap(0, { status: 'pass_r2', statusText: 'ناجح (الدور الثاني)', overallLabel: 'متوسط', round: 'الثاني' }))])]),
  empty: payload('1000003', [record('e1', '2026-2027', 1, [])]),
  undecided: payload('1000004', [record('u1', '2026-2027', 4, [result(0, 1, snap(0, { status: 'incomplete', statusText: 'النتيجة غير مكتملة', overallLabel: null })), coursework(1, 9, 0, 12)])]),
  postponed: payload('1000005', [record('s1', '2026-2027', 1, [], { status: 'postponed' }), record('s0', '2025-2026', 1, [result(0, 3, snap(0, { status: 'postponed', statusText: 'مؤجل', overallLabel: null }))])]),
  heavy: payload('1000006', [
    record('h1', '2026-2027', 3, [coursework(1, 2, 4, 12), coursework(2, 1, 12, 12)], { full_name: NAME, department: 'تقنيات صحة المجتمع' }),
    record('h0', '2025-2026', 2, [result(0, 1, snap(0, { status: 'pass_carry', statusText: 'ناجح بالتحميل', round: 'الأول والثاني' }, 12, 1))], { full_name: NAME, department: 'تقنيات صحة المجتمع' }),
  ]),
  noRecords: payload('1000007', []),
  fullYear: payload('1000009', [record('y1', '2026-2027', 2, [coursework(1, 60, 5, 5), result(1, 40), coursework(2, 20, 5, 5), result(2, 10), result(0, 5, snap(0, { overallLabel: 'جيد جداً' }))])]),
  first: payload('1000008', [record('f1', '2026-2027', 1, [coursework(1, 90, 5, 5), result(1, 2, snap(1, { rank: 1 }))])], { exam_url: null }),
}
const byLogin = Object.fromEntries(Object.values(DB).map((d) => [d.account.login_id, d]))
const keys = (d) => d.records.flatMap((r) => r.items.map((it) => `${r.student_id}|${it.kind}|${it.term}|${it.published_at}`))

/** يستبدل طلبات قاعدة البيانات بهذه البيانات. net: لقطع الاتصال، أو رد بعينه، وعدد مرات التحديث */
async function serve(ctx) {
  const net = { down: false, me: 0, reply: null }
  await ctx.route('**/rest/v1/rpc/**', async (r) => {
    if (net.down) return r.abort()
    const fn = r.request().url().split('/').pop()
    const body = r.request().postDataJSON()
    if (fn === 'portal_login') return r.fulfill({ json: { ok: true, token: `t${body.p_login}`, data: byLogin[body.p_login] } })
    if (fn === 'portal_me') {
      net.me++
      return net.reply ? net.reply(r) : r.fulfill({ json: { ok: true, data: byLogin[body.p_token.slice(1)] } })
    }
    return r.fulfill({ json: null })
  })
  return net
}

module.exports = { DB, keys, serve, record, coursework }
