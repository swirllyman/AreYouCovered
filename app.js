{
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const LANGS = [['en', 'English'], ['es', 'Español'], ['zh-Hans', '简体中文'], ['zh-Hant', '繁體中文'], ['vi', 'Tiếng Việt'], ['ru', 'Русский'], ['uk', 'Українська'], ['ko', '한국어'], ['tl', 'Tagalog'], ['ar', 'العربية'], ['fa', 'فارسی / دری'], ['so', 'Soomaali'], ['am', 'አማርኛ'], ['pa', 'ਪੰਜਾਬੀ'], ['pt', 'Português'], ['fr', 'Français']];
const RTL = ['ar', 'fa'], SCRIPT = { ar: 'Noto Sans Arabic', fa: 'Noto Sans Arabic', am: 'Noto Sans Ethiopic', pa: 'Noto Sans Gurmukhi' };
const store = (area, k, v) => { try { if (v === undefined) return JSON.parse(self[area].getItem(k)); self[area].setItem(k, JSON.stringify(v)); } catch { return null; } };

// ---------- answers so far ----------
// preset: a key of PRESETS, or 'list' when tests are picked one by one (picking: that list is folded out).
// ins, plan and preset can also be 'skip'. No plan: full prices are shown. No tests: the regular checkup ones.
// own: numbers from the person's own plan papers, { name, ded, max, lab, year }. Used when plan is 'own'; ins can then be 'other'.
// ded: 'no' | 'yes' | 'unsure', whether the yearly deductible is already met.
const st = { ins: '', plan: '', csr: 0, preset: '', tests: [], picking: false, ded: '', own: null };
let note = '', form = null, busy = false; // what the upload found, and its numbers while they are being checked
let EN = {}, T = {}, lang = 'en', any = store('localStorage', 'ayc-custom'), sample = null;
const restore = d => { if (d && typeof d === 'object') for (const k in st) if (typeof d[k] === typeof st[k]) st[k] = d[k]; };
const save = () => store('sessionStorage', 'ayc2', st);

// ---------- words and numbers ----------
const t = (k, v = {}) => esc(T[k] ?? EN[k] ?? k).replace(/\{(\w+)\}/g, (m, n) => n in v ? `<bdi>${esc(v[n])}</bdi>` : m);
const plain = (k, v = {}) => (T[k] ?? EN[k] ?? k).replace(/\{(\w+)\}/g, (m, n) => v[n] ?? m);
const usd = n => '$' + Math.round(n).toLocaleString('en-US'); // same form in every language, as on the plan card

const cents = n => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const planOf = id => id === 'own' ? st.own && { ...st.own, id, ins: st.ins, name: st.own.name || plain('ownPlan') } : PLANS.find(p => p.id === id);
const current = () => { const p = planOf(st.plan); return p?.csr && st.csr ? { ...p, ...SILVER_CSR[st.csr] } : p; };
const picked = () => TESTS.filter(x => st.tests.includes(x.id));
const FULL = { lab: 'z', ded: Infinity, max: Infinity }; // stands in for a skipped plan: the person pays the whole price
const needsDed = p => !!p && 'pzd'.includes(parseCost(p.lab).kind) && p.ded > 0;

// ---------- one page: the panel shows the answer, each question is one drop-down menu ----------
const ARM = `<svg viewBox="-40 40 440 230" aria-hidden="true" preserveAspectRatio="xMidYMid slice"><g fill="none" stroke-linejoin="round">
<path d="M-60 250Q120 170 205 150T470 0" stroke="#8a4a2f" stroke-width="112"/><path d="M-62 238Q112 160 200 140T464-10" stroke="#a75f3e" stroke-width="92"/>
<path d="M322 118Q400 72 480 12" stroke="#2f4fb8" stroke-width="150"/><path d="M318 104Q396 58 476-4" stroke="#4169d8" stroke-width="124"/><path d="M291 58q28 32 42 116" stroke="#24409c" stroke-width="9" stroke-linecap="round"/></g>
<path d="M176 118q14 14 40 10" fill="none" stroke="#7a3f27" stroke-width="5" stroke-linecap="round"/>
<g transform="rotate(-24 178 158)"><rect x="108" y="137" width="140" height="48" rx="24" fill="#d9a878"/><rect x="108" y="133" width="140" height="48" rx="24" fill="#fbe0bd"/><rect x="153" y="133" width="50" height="48" fill="#fff6e8"/>
<path d="M178 170c-16-10-15-24-6-24 4 0 6 3 6 5 0-2 2-5 6-5 9 0 10 14-6 24z" fill="#e2433f"/><g fill="#d9a878"><circle cx="124" cy="150" r="2.4"/><circle cx="136" cy="150" r="2.4"/><circle cx="124" cy="163" r="2.4"/><circle cx="136" cy="163" r="2.4"/><circle cx="220" cy="150" r="2.4"/><circle cx="232" cy="150" r="2.4"/><circle cx="220" cy="163" r="2.4"/><circle cx="232" cy="163" r="2.4"/></g></g></svg>`;
const opt = (v, l, cur) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${l}</option>`;
const fold = (title, body) => `<details name="info"><summary>${title}</summary><div>${body}</div></details>`;
const list = (rows, cls = 'list') => `<dl class="${cls}">${rows.map(([k, v, small]) => `<div><dt>${k}${small ? `<small>${small}</small>` : ''}</dt><dd>${v}</dd></div>`).join('')}</dl>`;

// One question as a menu. Its help line shows only while it is unanswered.
const ask = (id, question, value, choices, help = '') => `<div class="q${value === '' ? ' todo' : ''}"><label for="${id}">${question}</label><select id="${id}">${value === '' ? `<option value="" selected disabled>${t('choose')}</option>` : ''}${(value === 'skip' ? [['skip', t('skipped')], ...choices] : choices).map(([v, l]) => opt(v, l, value)).join('')}</select></div>${value === '' ? (help ? `<p class="help">${help}</p>` : '') + skips(id !== 'ded') : ''}`;
const skips = jump => `<p class="skips"><button type="button" id="skip">${t('skip')}</button>${jump ? `<button type="button" id="jump">${t('showPrices')}</button>` : ''}</p>`;

const LAB = { c: 'visit', d: 'visit', q: 'share', p: 'share', f: 'free', z: 'free' };
function checkForm() {
  const c = form.lab ? parseCost(form.lab) : { n: '', kind: '' }, num = (id, k, v) => `<label>${t(k)}<input id="${id}" inputmode="numeric" autocomplete="off" value="${v ?? ''}"></label>`, kind = LAB[c.kind] || 'visit';
  return `<form id="own" novalidate><h2 tabindex="-1">${t(form.read ? 'checkNums' : 'typeNums')}</h2>${form.name ? `<p>${esc(form.name)}</p>` : ''}${form.year && form.year < YEAR ? `<p class="warn">${t('oldYear', { y: form.year })}</p>` : ''}
  ${num('f_ded', 'f_ded', form.ded)}${num('f_max', 'f_max', form.max)}<div class="pair"><label for="f_lab">${t('f_lab')}</label><input id="f_lab" inputmode="numeric" autocomplete="off" value="${kind === 'free' ? '' : c.n}"${kind === 'free' ? ' disabled' : ''}><select id="f_kind" aria-label="${t('f_lab')}">${['visit', 'share', 'free'].map(k => opt(k, t(k === 'free' ? 'free' : 'per_' + k), kind)).join('')}</select></div>
  <label class="tick"><input type="checkbox" id="f_after"${!c.kind || 'dpz'.includes(c.kind) ? ' checked' : ''}><span>${t('f_after')}</span></label><p id="f_msg" class="warn" role="alert"></p>
  <button class="main">${t('useNums')}</button><p class="skips"><button type="button" id="nums_back">${t('back')}</button></p></form>`;
}
const uploader = () => self.claude ? '' : `<label class="upload${busy ? ' busy' : ''}"><input type="file" id="file" multiple accept="image/*,application/pdf,.pdf"${busy ? ' disabled' : ''}><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V5M7 9.500l5-5 5 5M4 16v4h16v-4"/></svg><span><b>${t(busy ? 'reading' : 'upload')}</b><small>${t('h_upload')}</small></span></label>`;
function questions() {
  if (form) return checkForm();
  const said = note ? `<p class="note" role="status">${t(note)}</p>` : '';
  return said + menus() + (st.plan ? '' : uploader() + `<details><summary>${t('notListed')}</summary><div><p>${t('notListedHelp')}</p><p class="skips"><button type="button" id="nums">${t('typeNums')}</button></p></div></details>`);
}
function menus() {
  const p = planOf(st.plan), now = current();
  let h = ask('ins', t('q_ins'), st.ins, [...Object.entries(INSURERS), ...(st.ins === 'other' ? [['other', plain('otherIns')]] : [])].map(([k, n]) => [k, esc(n)]));
  if (INSURERS[st.ins] || st.plan === 'own') h += ask('plan', t('q_plan'), st.plan, [...(st.plan === 'own' ? [p] : []), ...PLANS.filter(x => x.ins === st.ins)].map(x => [x.id, esc(x.name)]), t('h_plan'));
  if (st.plan === 'own') h += `<p class="skips"><button type="button" id="nums">${t('changeNums')}</button></p>`;
  if (!st.plan) return h;
  h += ask('preset', t('q_tests'), st.preset, [...Object.keys(PRESETS), 'list'].map(k => [k, t('p_' + k)]));
  if (st.preset === 'list') h += st.picking
    ? `<fieldset><legend>${t('h_list')}</legend><div class="checks">${TESTS.map(x => `<label><input type="checkbox" data-test="${x.id}"${st.tests.includes(x.id) ? ' checked' : ''}><span>${t('t_' + x.id)}</span></label>`).join('')}</div><button type="button" class="main" id="see"${st.tests.length ? '' : ' disabled'}>${t('seeCost')}</button></fieldset>${st.tests.length ? '' : skips()}`
    : `<button type="button" class="q" id="repick"><span>${picked().map(x => t('t_' + x.id)).join(', ')}</span><em>${t('change')}</em></button>`;
  if (st.preset && !st.picking && needsDed(now)) h += ask('ded', t('q_ded', { d: usd(now.ded) }), st.ded, ['no', 'yes', 'unsure'].map(k => [k, t(k)]), t('h_ded'));
  if (p?.csr && ready()) h += ask('csr', t('l_csr'), String(st.csr), [p.ded, ...SILVER_CSR.slice(1).map(x => x.ded)].map((d, i) => [String(i), esc(usd(d))]));
  return h;
}
const ready = () => !form && st.plan && st.tests.length && !st.picking && (!needsDed(current()) || st.ded);

// What each place would cost. best: the place with the lowest usual cost.
function prices() {
  const p = current() || FULL, used = !needsDed(p) || p === FULL || st.ded === 'no' ? 0 : st.ded === 'yes' ? p.ded : null;
  const rows = sitesFor(st.ins, picked(), PUBLISHED).map(x => ({ ...x, label: x.name || plain(x.key), e: estimate(p, x.tests, { site: x.site, screening: false, used }) }));
  return { p, rows, hosp: rows.at(-1), best: rows.slice(0, -1).reduce((a, x) => x.e.typical < a.e.typical ? x : a), ...range(rows) };
}
const panel = () => { if (!ready()) return `<h1 tabindex="-1">${t('h1')}</h1><p>${t('intro')}</p>${ARM}`;
  const { low, high, expected } = prices(), end = (k, x, n) => `<div><dt>${t(k)}</dt><dd>${esc(usd(n))}</dd><dd>${esc(x.label)}</dd></div>`;
  const notes = [!planOf(st.plan) && t('fullPrice'), st.preset === 'skip' && t('asCheckup')].filter(Boolean).join(' ');
  return `<div class="answer" role="status"><h1 tabindex="-1">${t('expected')}</h1><b>${esc(usd(expected))}</b><dl>${end('lowest', low, low.e.low)}${end('highest', high, high.e.high)}</dl>${notes ? `<p>${notes}</p>` : ''}</div>`; };

const link = (u, l) => `<a href="${u}" target="_blank" rel="noopener">${esc(l)}</a>`;
const CARE = ['pcp', 'spec', 'urgent', 'er', 'lab', 'rx', 'xray', 'mri'];
function care() {
  const p = current(), waits = k => 'dpzm'.includes(parseCost(p[k]).kind) && p.ded > 0;
  const price = c => { const { kind, n, pct, first } = parseCost(c), a = usd(n);
    return first ? t('first2', { a }) : { c: esc(a), d: esc(a), p: n + '%', q: n + '%', z: t('free'), f: t('free'), m: `${esc(a)} + ${pct}%` }[kind]; };
  const rows = ks => list(ks.map(k => [t(k), price(p[k])]), 'grid'), now = CARE.filter(k => !waits(k)), later = CARE.filter(waits);
  return `${now.length ? `<h3>${t('now')}</h3>${rows(now)}` : ''}${later.length ? `<h3>${t('later', { d: usd(p.ded) })}</h3>${rows(later)}` : ''}
  <p>${t('maxLine', { a: usd(p.max) })} ${p.rxDed ? t('rxLine', { a: usd(p.rxDed) }) : ''} ${t('netLine')}</p>
  <p class="small">${t('src1')}: ${link(SOURCES.board[1], 'Washington Health Benefit Exchange')}${p.src === SOURCES.board ? '' : ', ' + link(p.src[1], p.src[0])}. ${t('premiumNote')} ${link('https://www.wahealthplanfinder.org/', 'wahealthplanfinder.org')}</p>`;
}
// Every test with its price before insurance, the total, and what the plan leaves the person to pay.
function each() {
  const { rows, low, high, expected } = prices(), tests = perTest(rows), line = (l, ns, cls = '') => `<tr${cls}><th scope="row">${l}</th>${ns.map(n => `<td>${esc(cents(n))}</td>`).join('')}</tr>`;
  return `<table><thead><tr><td></td>${['lowest', 'usual', 'highest'].map(k => `<th scope="col">${t(k)}</th>`).join('')}</tr></thead><tbody>${tests.map(x => line(t('t_' + x.id), x.price)).join('')}</tbody>
  <tfoot>${line(t('total'), [0, 1, 2].map(i => tests.reduce((a, x) => a + x.price[i], 0)))}${planOf(st.plan) ? line(t('youPay'), [low.e.low, expected, high.e.high], ' class="pay"') : ''}</tfoot></table><p class="small">${t('beforeIns')}</p>`;
}
function info() {
  const plan = planOf(st.plan), other = plan?.pcp ? fold(t('care'), care()) : ''; if (!ready()) return other;
  const { p, rows, hosp, best } = prices(), c = parseCost(p.lab), full = needsDed(p) && st.ded !== 'yes';
  const why = !plan ? t('fullPrice') : full ? t('why_' + c.kind, { d: usd(p.ded), p: c.n, a: usd(c.n) }) : c.kind === 'z' ? t('why_free') : 'cd'.includes(c.kind) ? t('why_c', { a: usd(c.n) }) : t('why_share', { p: c.n });
  const tips = [hosp.e.typical - best.e.typical >= 3 && (best.name ? t('tip_place', { place: best.name }) : t('tip_lab')), t('tip_net'), picked().some(x => x.screen) && best.e.typical > 0 && t('tip_free')].filter(Boolean);
  return fold(t('tips'), `<ul>${tips.map(x => `<li>${x}</li>`).join('')}</ul>`)
    + fold(t('perTest'), each())
    + fold(t('places'), list(rows.map(x => [esc(x.label), esc(usd(x.e.typical)), x.e.high >= x.e.typical * 1.5 && x.e.high - x.e.typical > 5 ? t('upTo', { a: usd(x.e.high) }) : ''])))
    + fold(t('whyTitle'), `<p>${why}</p><p>${t('howRange')}</p><p>${t('included', { list: picked().map(x => plain('t_' + x.id)).join(', ') })}</p><p>${t('notIncluded')}</p><p>${t(rows[0].real ? 'estimateReal' : 'estimate')}</p>
    <p class="small">${t('src2')}: ${link('https://healthcostinstitute.org/wp-content/uploads/images/pdfs/HCCI_labprices_brief_051223.pdf', 'Health Care Cost Institute')}${rows[0].real ? ', ' + link(PUBLISHED[st.ins].source, INSURERS[st.ins]) : ''}. ${t('src3')}: ${link('https://www.hhs.gov/healthcare/about-the-aca/preventive-care', 'HHS')}.</p>`) + other;
}

// after: the id of the menu just used, so the keyboard lands on the next question.
function draw(after) {
  save();
  $$('[data-t]').forEach(e => e.innerHTML = t(e.dataset.t));
  $('#panel').innerHTML = panel(); $('#panel').className = ready() ? 'done' : st.ins || form || note || busy ? 'small' : '';
  $('#ask').innerHTML = questions();
  $('#info').innerHTML = info();
  $('#ai').hidden = lang === 'en';
  if (!after) return;
  if (form) { $('#own h2').focus({ preventScroll: true }); $('#own').scrollIntoView({ block: 'nearest' }); return; }
  ($('.todo select') || $(st.picking ? '[data-test]' : '#' + after) || $('#panel h1'))?.focus({ preventScroll: true });
  if (ready()) scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
}

let turn = 0;
async function setLang(code) {
  const mine = ++turn; // a slow file must not overwrite a newer choice
  let d = EN, dir = RTL.includes(code) ? 'rtl' : 'ltr', loc = code;
  if (code === 'custom' && any) { d = any.words; dir = any.dir; loc = any.code; }
  else if (code !== 'en') { try { d = await (await fetch(`lang/${code}.json`)).json(); } catch { code = loc = 'en'; dir = 'ltr'; } }
  if (mine !== turn) return;
  lang = code; T = d; keepWords(code);
  const h = document.documentElement; h.lang = loc; h.dir = dir;
  const f = SCRIPT[code]; h.style.setProperty('--script', f ? `"${f}"` : '"Noto Sans"');
  if (f) $('#font').href = `https://fonts.googleapis.com/css2?family=Wix+Madefor+Display:wght@500;700;800&family=${f.replaceAll(' ', '+')}:wght@500;700;800&display=swap`;
  store('localStorage', 'ayc-lang', code); langList(); draw();
}
const langList = () => { $('#lang').innerHTML = LANGS.map(([c, n]) => opt(c, n, lang)).join('') + (any ? opt('custom', esc(any.name), lang) : '') + (sample ? `<option value="more">${t('moreLang')}…</option>` : ''); };


// Turns what reader.js found into answers. A listed plan is used only when the papers show the same numbers.
function took(r) {
  form = null; if (!r) { note = 'readFail'; return; }
  const ins = r.ins || st.ins, plan = planOf(r.plan);
  if (r.kind === 'card') { used.ins(ins); used.plan(r.plan); st.csr = r.csr; note = r.plan ? 'readOk' : 'readPart'; return; }
  const real = plan && { ...plan, ...(r.csr ? SILVER_CSR[r.csr] : {}) };
  if (real && real.ded === r.ded && real.max === r.max && real.lab === r.lab) { used.ins(ins); used.plan(r.plan); st.csr = r.csr; note = 'readOk'; return; }
  note = ''; form = { read: true, ins: INSURERS[ins] ? ins : 'other', name: r.name, ded: r.ded, max: r.max, lab: r.lab, year: r.year };
}
async function upload(files) {
  busy = true; note = ''; draw();
  let r = null; try { r = await readFiles(files, PLANS, SILVER_CSR); } catch {}
  busy = false; took(r); draw('ins');
}
const YEAR = 2027; // the plan year this app covers
document.addEventListener('submit', e => { if (e.target.id !== 'own') return; e.preventDefault();
  const val = id => { const s = $(id).value.replace(/[$,%\s]/g, ''); return /^\d+(\.\d+)?$/.test(s) ? Math.round(+s) : NaN; }, kind = $('#f_kind').value, after = $('#f_after').checked;
  const ded = val('#f_ded'), max = val('#f_max'), n = kind === 'free' ? 0 : val('#f_lab');
  if (!(ded >= 0 && max >= ded && n >= 0 && (kind !== 'share' || n <= 100))) { $('#f_msg').innerHTML = t('badNums'); return; }
  const wait = after && ded > 0, lab = !n ? (wait ? 'z' : 'f') : { visit: wait ? 'd' : 'c', share: wait ? 'p' : 'q' }[kind] + n;
  Object.assign(st, { ins: form.ins, plan: 'own', csr: 0, ded: '', own: { name: form.name, ded, max, lab, year: form.year || null } }); form = null; draw('plan'); });

const used = {
  ins: v => Object.assign(st, { ins: v, plan: v === 'skip' ? 'skip' : '', csr: 0, ded: '' }),
  plan: v => Object.assign(st, { plan: v, csr: 0, ded: '' }),
  preset: v => Object.assign(st, { preset: v, picking: v === 'list', tests: [...(PRESETS[v === 'skip' ? 'checkup' : v] || [])] }),
  ded: v => { st.ded = v; },
  csr: v => { st.csr = +v; },
};
document.addEventListener('change', e => { const el = e.target, id = el.dataset.test;
  if (el.id === 'file') { if (el.files[0]) upload([...el.files]); }
  else if (el.id === 'f_kind') { $('#f_lab').disabled = el.value === 'free'; }
  else if (used[el.id]) { note = '';  used[el.id](el.value); draw(el.id); }
  else if (id) { const x = TESTS.find(y => y.id === id);
    st.tests = el.checked ? [...st.tests.filter(i => i !== x.not), id] : st.tests.filter(i => i !== id);
    $$('[data-test]').forEach(y => y.checked = st.tests.includes(y.dataset.test)); $('#see').disabled = !st.tests.length; save(); }
  else if (el.id === 'lang') { const want = el.value === 'more'; $('#other').hidden = !want; if (want) $('#otherName').focus(); else setLang(el.value); } });
// Tapping the question itself opens its menu too.
document.addEventListener('click', e => { const q = e.target.closest('.q label'); if (q) try { $('#' + q.htmlFor).showPicker(); } catch {}
  const id = e.target.closest('button')?.id;
  // Skip: the one open question. Jump: every question still open. Both can be answered later.
  if (id === 'skip' || id === 'jump') { do {
    if (!st.ins) used.ins('skip'); else if (!st.plan) used.plan('skip'); else if (!st.preset || (st.picking && !st.tests.length)) used.preset('skip'); else if (st.picking) st.picking = false; else st.ded = 'unsure';
  } while (id === 'jump' && !ready()); draw(id); }
  if (id === 'nums') { form = st.plan === 'own' ? { ...st.own, ins: st.ins, read: true } : { ins: INSURERS[st.ins] ? st.ins : 'other', name: '' }; draw('ins'); }
  if (id === 'nums_back') { form = null; draw('ins'); }
  if (id === 'see' || id === 'repick') { st.picking = id === 'repick'; draw('repick'); } });

// Any other language: the viewer's own Claude translates the page's fixed words. No choices are sent.
$('#other').addEventListener('submit', async e => { e.preventDefault();
  const name = $('#otherName').value.trim().slice(0, 40), msg = $('#otherMsg'); if (!name || !sample) return;
  msg.innerHTML = t('translating');
  try {
    const r = await sample.json(`Translate the values of this JSON from English into the language named ${JSON.stringify(name)}. It is a health insurance cost tool, so use plain, everyday words and the usual local terms for deductible and copay. Keep every key, every {placeholder}, dollar amounts and the name Healthplanfinder unchanged. Reply with only JSON: {"name": the language's own name, "code": its BCP 47 code, "dir": "ltr" or "rtl", "words": the translated object}.\n${JSON.stringify(EN)}`);
    const holes = s => (s.match(/\{\w+\}/g) || []).sort().join(), words = {};
    for (const k in EN) if (typeof r.words?.[k] === 'string' && holes(r.words[k]) === holes(EN[k])) words[k] = r.words[k];
    if (Object.keys(words).length < Object.keys(EN).length * .9) throw 0;
    any = { name: String(r.name).slice(0, 40), code: String(r.code), dir: r.dir === 'rtl' ? 'rtl' : 'ltr', words };
    store('localStorage', 'ayc-custom', any); msg.textContent = ''; $('#other').hidden = true; setLang('custom');
  } catch { msg.innerHTML = t('failed'); }
});

const start = async d => {
  restore(store('sessionStorage', 'ayc2')); restore(d?.st);
  const o = st.own; if (!(o && o.max >= o.ded && /^[cdpqfz]\d*$/.test(o.lab))) st.own = null;
  if (!INSURERS[st.ins] && st.ins !== 'skip' && !(st.ins === 'other' && st.own)) st.ins = '';
  if (st.plan !== 'skip' && planOf(st.plan)?.ins !== st.ins) st.plan = '';
  EN = T = await (await fetch('lang/en.json')).json();
  const want = store('localStorage', 'ayc-lang') || (navigator.languages || []).map(l => l === 'zh-TW' || l === 'zh-HK' ? 'zh-Hant' : l.startsWith('zh') ? 'zh-Hans' : l.startsWith('fil') ? 'tl' : l.split('-')[0]).find(l => LANGS.some(x => x[0] === l)) || 'en';
  await setLang(want);
  sample = await self.claude?.use?.('sample') || null; if (sample) langList();
};
const hot = self.claude?.hot; hot?.snapshot?.(() => ({ st }));
if (hot?.ready) hot.ready(start); else start(hot?.data);
}
