{
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const LANGS = [['en', 'English'], ['es', 'Español'], ['zh-Hans', '简体中文'], ['zh-Hant', '繁體中文'], ['vi', 'Tiếng Việt'], ['ru', 'Русский'], ['uk', 'Українська'], ['ko', '한국어'], ['tl', 'Tagalog'], ['ar', 'العربية'], ['fa', 'فارسی / دری'], ['so', 'Soomaali'], ['am', 'አማርኛ'], ['pa', 'ਪੰਜਾਬੀ'], ['pt', 'Português'], ['fr', 'Français']];
const RTL = ['ar', 'fa'], SCRIPT = { ar: 'Noto Sans Arabic', fa: 'Noto Sans Arabic', am: 'Noto Sans Ethiopic', pa: 'Noto Sans Gurmukhi' };
const store = (area, k, v) => { try { if (v === undefined) return JSON.parse(self[area].getItem(k)); self[area].setItem(k, JSON.stringify(v)); } catch { return null; } };

// ---------- state ----------
const st = { ins: 'ambetter', plan: 'ambetter-ambetter-cascade-silver', csr: 0, tests: [...PRESETS.checkup], screening: true, unsure: true, used: 0, maxed: false, touched: false, fIns: '', fMetal: '', fText: '', sort: 'ded', cmp: [], q: '' };
let EN = {}, T = {}, lang = 'en', any = store('localStorage', 'ayc-custom'), sample = null;
const restore = d => { if (d && typeof d === 'object') for (const k in st) if (typeof d[k] === typeof st[k]) st[k] = d[k]; };
const save = () => store('sessionStorage', 'ayc', st);

// ---------- words and numbers ----------
const t = (k, v = {}) => esc(T[k] ?? EN[k] ?? k).replace(/\{(\w+)\}/g, (m, n) => n in v ? `<bdi>${esc(v[n])}</bdi>` : m);
const plain = (k, v = {}) => (T[k] ?? EN[k] ?? k).replace(/\{(\w+)\}/g, (m, n) => v[n] ?? m);
const usd = n => '$' + Math.round(n).toLocaleString('en-US'); // same form in every language, as on the plan card
const cost = c => { const { kind, n, pct, first } = parseCost(c), a = usd(n);
  if (first) return t('first2', { a });
  return { c: esc(a), f: esc(usd(0)), q: n + '%', d: t('after', { a }), p: t('after', { a: n + '%' }), z: t('after', { a: usd(0) }), m: t('both', { a, p: pct }) }[kind]; };

const planOf = id => PLANS.find(p => p.id === id) || PLANS[0];
const current = () => { const p = planOf(st.plan); return p.csr && st.csr ? { ...p, ...SILVER_CSR[st.csr] } : p; };
const picked = () => TESTS.filter(x => st.tests.includes(x.id));
const run = (p, x) => estimate(p, x.tests, { site: x.site, screening: st.screening, used: st.unsure ? null : Math.min(st.used, p.ded), maxed: st.maxed });

// ---------- drawing ----------
const CAP = { gold: 'var(--cap,#e9a800)', lavender: 'var(--lav)' };
const tube = k => k === 'cup' ? `<svg viewBox="0 0 26 48" aria-hidden="true"><rect x="2" y="16" width="22" height="7" rx="2" fill="#e8792b"/><path d="M4 23h18l-1.5 20a3 3 0 0 1-3 3h-9a3 3 0 0 1-3-3z" fill="var(--field)" stroke="var(--ink)" stroke-width="1.6"/><path class="fill" d="M5.6 31h14.8l-.9 12a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2z" fill="#f2c230"/></svg>`
  : k === 'swab' ? `<svg viewBox="0 0 26 48" aria-hidden="true"><path d="M13 18v28" stroke="var(--ink)" stroke-width="2.4" stroke-linecap="round"/><rect x="8.5" y="2" width="9" height="18" rx="4.5" fill="var(--field)" stroke="var(--ink)" stroke-width="1.6"/><rect class="fill" x="9.5" y="3" width="7" height="16" rx="3.5" fill="var(--blood)"/></svg>`
  : `<svg viewBox="0 0 26 48" aria-hidden="true"><path d="M6 11h14v29a7 7 0 0 1-14 0z" fill="var(--field)" stroke="var(--ink)" stroke-width="1.6"/><path class="fill" d="M7.2 21h11.6v19a5.8 5.8 0 0 1-11.6 0z" fill="var(--blood)"/><rect x="4" y="2" width="18" height="11" rx="2.5" fill="${CAP[k]}"/></svg>`;
const seg = (name, val, opts) => `<div class="seg" role="group">${opts.map(([v, l]) => `<button type="button" data-seg="${name}" data-v="${v}" aria-pressed="${String(val) === String(v)}">${l}</button>`).join('')}</div>`;
const opt = (v, l, cur) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${l}</option>`;
const insOpts = cur => Object.entries(INSURERS).map(([k, n]) => opt(k, esc(n), cur)).join('');

function drawLabs() {
  const p = planOf(st.plan);
  $('#labs').innerHTML = `<div class="ask">
  <div class="head"><h1>${t('h1')}</h1><p class="mute">${t('private')}</p></div>
  <fieldset><legend>${t('yourPlan')}</legend><div class="two">
    <label class="fld"><span>${t('insurer')}</span><select id="ins">${insOpts(st.ins)}</select></label>
    <label class="fld"><span>${t('plan')}</span><select id="plan">${PLANS.filter(x => x.ins === st.ins).map(x => opt(x.id, esc(x.name), st.plan)).join('')}</select></label></div>
    ${p.csr ? `<label class="fld"><span>${t('silverVer')}</span><select id="csr">${[0, 1, 2, 3].map(i => opt(String(i), i ? `${t('ded')} ${esc(usd(SILVER_CSR[i].ded))}` : t('standard'), String(st.csr))).join('')}</select></label><p class="mute">${t('silverHelp')}</p>` : ''}
  </fieldset>
  <fieldset><legend>${t('tests')}</legend>
    <div class="chips">${Object.keys(PRESETS).map(k => `<button type="button" data-preset="${k}">${t('p_' + k)}</button>`).join('')}<button type="button" class="clear" data-preset="">${t('clear')}</button></div>
    <input type="search" id="q" value="${esc(st.q)}" placeholder="${t('findTest')}" aria-label="${t('findTest')}">
    <div class="tests" id="tests"></div></fieldset>
  <fieldset><legend>${t('reason')}</legend>${seg('screening', st.screening, [['true', t('routine')], ['false', t('symptom')]])}<p class="mute" id="sHelp">${t('screenHelp')}</p></fieldset>
  <fieldset id="dedBox"></fieldset></div>
  <section class="res" id="result" aria-label="${t('youPay')}"><div class="in" id="out"></div></section><a class="bar" href="#result" id="bar"></a>`;
  drawTests(); drawDed(); drawOut();
}
function drawTests() {
  const q = st.q.trim().toLowerCase();
  const hit = TESTS.filter(x => !q || (plain('t_' + x.id) + ' ' + EN['t_' + x.id] + ' ' + x.code).toLowerCase().includes(q));
  $('#tests').innerHTML = hit.map(x => `<button type="button" class="test" data-test="${x.id}" aria-pressed="${st.tests.includes(x.id)}">${tube(x.tube)}<span>${t('t_' + x.id)}<small>${x.code}</small></span></button>`).join('') || `<p class="mute">${t('noTest')}</p>`;
}
function drawDed() {
  const p = current(), matters = 'pz'.includes(parseCost(p.lab).kind) && p.ded > 0;
  $('#dedBox').innerHTML = `<legend>${t('used')}</legend>${matters ? `<div class="used"><input type="range" id="used" min="0" max="${p.ded}" step="50" value="${Math.min(st.used, p.ded)}" aria-label="${t('used')}"${st.unsure ? ' disabled' : ''}><output id="usedOut">${st.unsure ? '?' : esc(usd(Math.min(st.used, p.ded)))}</output></div>
  <label class="check"><input type="checkbox" id="unsure"${st.unsure ? ' checked' : ''}>${t('notSure')}</label>` : `<p class="mute">${t('usedNone')}</p>`}
  <label class="check"><input type="checkbox" id="maxed"${st.maxed ? ' checked' : ''}>${t('maxed')}</label>`;
}
const questions = v => [['ask1'], ['ask2', { codes: picked().map(x => x.code).join(', ') }], ['ask3'], ['ask4']].map(([k, a]) => v(k, a));
function drawOut() {
  save();
  $('#sHelp').hidden = !st.screening;
  const list = picked(), p = current(), out = $('#out'), bar = $('#bar');
  if (!list.length) { out.innerHTML = `<h2>${t('youPay')}</h2><p>${t('pick')}</p>`; bar.hidden = true; return; }
  const rows = sitesFor(st.ins, list, PUBLISHED).map(x => ({ ...x, label: x.name ? esc(x.name) : t(x.key), e: run(p, x) }));
  const top = Math.max(...rows.map(x => x.e.high), 1), c = parseCost(p.lab), real = rows[0].real, hosp = rows.at(-1);
  const best = rows.slice(0, -1).reduce((a, x) => x.e.typical < a.e.typical ? x : a);
  const site = ({ e, label, real }) => { const w = x => x / top * 100;
    return `<div class="site"><h3>${label}</h3><strong>${t('about', { a: usd(e.typical) })}</strong><div class="track" aria-hidden="true"><i style="inset-inline-start:min(${w(e.low)}%,100% - 14px);width:${w(e.high - e.low)}%"></i><b style="inset-inline-start:clamp(7px,${w(e.typical)}%,100% - 7px)"></b></div>${Math.round(e.low) === Math.round(e.high) ? '' : `<p>${t('range', { a: usd(e.low), b: usd(e.high) })}</p>`}${real ? `<small>${t('real')}</small>` : ''}</div>`; };
  const diff = Math.round(hosp.e.typical - best.e.typical), open = $$('#out details').map(d => d.open);
  const why = st.maxed ? [t('why_max')] : [t('why_' + c.kind, { a: usd(c.n), d: usd(p.ded), p: c.n }), ...(st.unsure && 'pz'.includes(c.kind) ? [t('why_unsure')] : []), t('why_range')];
  out.innerHTML = `${st.touched ? '' : `<p class="fine">${t('example')}</p>`}<div class="rack">${list.map(x => tube(x.tube)).join('')}</div>
  <h2>${t('youPay')}</h2><div class="pay" aria-live="polite">${rows.map(site).join('')}</div>
  ${diff >= 5 ? `<p class="save">${t('save', { a: usd(diff) })}</p>` : ''}
  <div><details${open[0] ? ' open' : ''}><summary>${t('how')}</summary><div>${why.map(x => `<p>${x}</p>`).join('')}<p>${t('price')}</p><dl>${rows.map(x => `<dt>${x.label}</dt><dd>${esc(usd(x.e.priceTypical))}</dd>`).join('')}</dl></div></details>
  <details${open[1] ? ' open' : ''}><summary>${t('askTitle')}</summary><div><ol>${questions(t).map(x => `<li>${x}</li>`).join('')}</ol><button type="button" class="solid" id="copy">${t('copy')}</button></div></details></div>
  <p class="fine"><b>${t('notIncluded')}</b></p><p class="fine">${t(real ? 'estimateReal' : 'estimate')}</p>`;
  bar.hidden = false;
  bar.innerHTML = `<b class="t">${t('youPay')}</b>${[best, hosp].map(x => `<span>${x.label}<b>${esc(usd(x.e.typical))}</b></span>`).join('')}`;
}

// ---------- plan browser ----------
const FACTS = ['ded', 'max', 'lab', 'pcp'], MORE = ['spec', 'urgent', 'er', 'rx', 'xray', 'mri'];
const val = (p, k) => k === 'ded' || k === 'max' || k === 'rxDed' ? esc(usd(p[k])) : cost(p[k]);
const facts = (p, ks) => `<dl class="facts">${ks.map(k => `<div><dt>${t(k)}</dt><dd>${val(p, k)}</dd></div>`).join('')}</dl>`;
function drawPlans() {
  $('#plans').innerHTML = `<div class="head"><h1>${t('plansH1')}</h1><p class="mute" id="count" role="status"></p></div>
  <div class="tools"><label class="fld"><span>${t('search')}</span><input type="search" id="fText" value="${esc(st.fText)}"></label>
  <label class="fld"><span>${t('insurer')}</span><select id="fIns"><option value="">${t('allIns')}</option>${insOpts(st.fIns)}</select></label>
  <label class="fld"><span>${t('sort')}</span><select id="sort">${['ded', 'max', 'lab'].map(k => opt(k, t('s_' + k), st.sort)).join('')}</select></label>
  ${seg('fMetal', st.fMetal, [['', t('all')], ...['bronze', 'silver', 'gold', 'catastrophic'].map(m => [m, t(m)])])}</div>
  <p class="note">${t('cascadeNote')}</p><div class="list" id="list"></div><button type="button" class="quiet" id="showMore">${t('morePlans')}</button><button class="solid" id="go" hidden></button>`;
  drawList();
}
const PAGE = 12;
let shown = PAGE;
function drawList(n = PAGE) {
  save(); shown = n;
  const q = st.fText.trim().toLowerCase(), tests = picked().length ? picked() : TESTS;
  const labCost = p => estimate(p, tests, { site: 'hosp', screening: false, used: 0 }).typical + p.ded / 1e6;
  const hit = PLANS.filter(p => (!st.fIns || p.ins === st.fIns) && (!st.fMetal || p.metal === st.fMetal) && (!q || (p.name + ' ' + INSURERS[p.ins]).toLowerCase().includes(q)))
    .sort((a, b) => (st.sort === 'lab' ? labCost(a) - labCost(b) : a[st.sort] - b[st.sort]) || a.name.localeCompare(b.name));
  $('#count').innerHTML = t('plansSub', { n: hit.length });
  $('#list').innerHTML = hit.slice(0, shown).map(p => `<article class="plan"><div><h3>${esc(p.name)}</h3><p class="lv"><i class="${p.metal}"></i>${t(p.metal)}<span aria-hidden="true">·</span>${esc(INSURERS[p.ins])}</p></div>${facts(p, FACTS)}
  <div class="acts"><button type="button" class="quiet" data-use="${p.id}">${t('useThis')}</button><label class="check"><input type="checkbox" data-cmp="${p.id}"${st.cmp.includes(p.id) ? ' checked' : ''}>${t('compare')}<span class="sr">${esc(p.name)}</span></label></div>
  <details><summary>${t('more')}</summary>${facts(p, p.rxDed ? [...MORE, 'rxDed'] : MORE)}<a href="${p.src[1]}" target="_blank" rel="noopener">${t('source')}: ${esc(p.src[0])}</a></details></article>`).join('') || `<p style="padding:32px 0">${t('noPlan')}</p>`;
  $('#showMore').hidden = hit.length <= shown;
  drawGo();
}
const drawGo = () => { const b = $('#go'); b.hidden = st.cmp.length < 2; b.innerHTML = t('compareN', { n: st.cmp.length }); $$('[data-cmp]').forEach(c => c.disabled = st.cmp.length >= 4 && !c.checked); };
function drawCmp() {
  const ps = st.cmp.map(planOf);
  $('#cmp').innerHTML = `<div class="top"><h2>${t('compare')}</h2><button type="button" class="quiet" id="shut">${t('close')}</button></div><div class="scroll" tabindex="0"><table><thead><tr><td></td>${ps.map(p => `<th scope="col">${esc(p.name)}<small>${esc(INSURERS[p.ins])}</small></th>`).join('')}</tr></thead><tbody>${[...FACTS, ...MORE, ...(ps.some(p => p.rxDed) ? ['rxDed'] : [])].map(k => `<tr><th scope="row">${t(k)}</th>${ps.map(p => `<td>${k === 'rxDed' && !p.rxDed ? '' : val(p, k)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  $('#cmp').showModal();
}

// ---------- page ----------
function drawAll() {
  $$('[data-t]').forEach(e => e.innerHTML = t(e.dataset.t));
  drawLabs(); drawPlans();
  const a = (u, l) => `<a href="${u}" target="_blank" rel="noopener">${esc(l)}</a>`;
  $('#foot').innerHTML = `<h2>${t('sources')}</h2><ul><li>${t('src1')}: ${a(SOURCES.board[1], 'Washington Health Benefit Exchange')}, ${a(SOURCES.kaiser[1], 'Kaiser Permanente')}, ${a('https://www.simplivera.com/plans?state=WA&metal_level=Gold', 'SimpliVera')}</li><li>${t('src2')}: ${a('https://healthcostinstitute.org/wp-content/uploads/images/pdfs/HCCI_labprices_brief_051223.pdf', 'Health Care Cost Institute')}, ${a(PUBLISHED.ambetter.source, 'Coordinated Care (Centene)')}, ${a(PUBLISHED.lifewise.source, 'LifeWise')}</li><li>${t('src3')}: ${a('https://www.hhs.gov/healthcare/about-the-aca/preventive-care', 'HHS')}</li></ul><p>${t('premiumNote')} ${a('https://www.wahealthplanfinder.org/', 'wahealthplanfinder.org')}</p>`;
  route();
}
function route() {
  const plans = location.hash === '#plans';
  $('#plans').hidden = !plans; $('#labs').hidden = plans;
  $$('nav a').forEach(a => a.toggleAttribute('aria-current', (a.hash === '#plans') === plans));
}
async function setLang(code) {
  let d = EN, dir = RTL.includes(code) ? 'rtl' : 'ltr', loc = code;
  if (code === 'custom' && any) { d = any.words; dir = any.dir; loc = any.code; }
  else if (code !== 'en') { try { d = await (await fetch(`lang/${code}.json`)).json(); } catch { code = loc = 'en'; dir = 'ltr'; } }
  lang = code; T = d;
  const h = document.documentElement; h.lang = loc; h.dir = dir;
  const f = SCRIPT[code]; h.style.setProperty('--script', f ? `"${f}"` : '"Noto Sans"');
  if (f) $('#font').href = `https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&family=${f.replaceAll(' ', '+')}:wght@400;500;600;700;800&display=swap`;
  $('#aiNote').hidden = code === 'en';
  store('localStorage', 'ayc-lang', code); langList(); drawAll();
}
const langList = () => { $('#lang').innerHTML = LANGS.map(([c, n]) => opt(c, n, lang)).join('') + (any ? opt('custom', esc(any.name), lang) : '') + (sample ? `<option value="more">${t('moreLang')}…</option>` : ''); };

const touch = () => { st.touched = true; };
document.addEventListener('click', e => {
  const b = e.target.closest('button,a.bar'); if (!b) return; const d = b.dataset;
  if (b.id === 'bar') { e.preventDefault(); $('#result').scrollIntoView({ behavior: 'smooth' }); }
  else if (d.test) { touch(); const x = TESTS.find(y => y.id === d.test), on = st.tests.includes(x.id);
    st.tests = on ? st.tests.filter(i => i !== x.id) : [...st.tests.filter(i => i !== x.not), x.id];
    $$('[data-test]').forEach(y => y.setAttribute('aria-pressed', st.tests.includes(y.dataset.test))); drawOut(); }
  else if ('preset' in d) { touch(); st.tests = [...(PRESETS[d.preset] || [])]; st.q = $('#q').value = ''; drawTests(); drawOut(); }
  else if (d.seg) { st[d.seg] = d.seg === 'screening' ? d.v === 'true' : d.v; $$(`[data-seg="${d.seg}"]`).forEach(x => x.setAttribute('aria-pressed', x === b)); if (d.seg === 'screening') { touch(); drawOut(); } else drawList(); }
  else if (d.use) { touch(); const p = planOf(d.use); Object.assign(st, { plan: p.id, ins: p.ins, csr: 0, used: 0 }); drawLabs(); location.hash = '#labs'; scrollTo(0, 0); }
  else if (b.id === 'showMore') { const n = shown; drawList(n + PAGE); $$('[data-use]')[n]?.focus({ preventScroll: true }); }
  else if (b.id === 'go') drawCmp();
  else if (b.id === 'shut') $('#cmp').close();
  else if (b.id === 'copy') navigator.clipboard.writeText(questions(plain).map(x => '• ' + x).join('\n')).then(() => { b.innerHTML = t('copied'); setTimeout(() => b.innerHTML = t('copy'), 1600); }, () => getSelection().selectAllChildren(b.previousElementSibling));
});
document.addEventListener('input', e => { const { id, value } = e.target;
  if (id === 'q') { st.q = value; drawTests(); save(); }
  else if (id === 'fText') { st.fText = value; drawList(); }
  else if (id === 'used') { touch(); st.used = +value; $('#usedOut').textContent = usd(st.used); drawOut(); } });
document.addEventListener('change', e => { const el = e.target, { id, value } = el, refocus = () => $('#' + id)?.focus();
  if (id === 'ins') { touch(); st.ins = value; const same = planOf(st.plan); st.plan = (PLANS.find(p => p.ins === value && p.metal === same.metal) || PLANS.find(p => p.ins === value)).id; st.csr = 0; drawLabs(); refocus(); }
  else if (id === 'plan') { touch(); st.plan = value; st.csr = 0; drawLabs(); refocus(); }
  else if (id === 'csr') { touch(); st.csr = +value; drawDed(); drawOut(); }
  else if (id === 'unsure') { touch(); st.unsure = el.checked; drawDed(); drawOut(); refocus(); }
  else if (id === 'maxed') { touch(); st.maxed = el.checked; drawOut(); }
  else if (id === 'fIns' || id === 'sort') { st[id] = value; drawList(); }
  else if (el.dataset.cmp) { st.cmp = el.checked ? [...st.cmp, el.dataset.cmp] : st.cmp.filter(x => x !== el.dataset.cmp); drawGo(); save(); }
  else if (id === 'lang') { const more = value === 'more'; $('#other').hidden = !more; if (more) $('#otherName').focus(); else setLang(value); } });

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

addEventListener('hashchange', () => { route(); if (location.hash !== '#result') scrollTo(0, 0); });
const start = async d => {
  restore(store('sessionStorage', 'ayc')); restore(d?.st);
  EN = T = await (await fetch('lang/en.json')).json();
  const want = store('localStorage', 'ayc-lang') || (navigator.languages || []).map(l => l === 'zh-TW' || l === 'zh-HK' ? 'zh-Hant' : l.startsWith('zh') ? 'zh-Hans' : l.startsWith('fil') ? 'tl' : l.split('-')[0]).find(l => LANGS.some(x => x[0] === l)) || 'en';
  await setLang(want);
  const seen = new IntersectionObserver(es => $('#bar')?.classList.toggle('off', es[0].isIntersecting), { rootMargin: '0px 0px -120px' }); 
  const watch = () => { seen.disconnect(); if ($('#result')) seen.observe($('#result')); };
  watch(); const mo = new MutationObserver(watch); mo.observe($('#labs'), { childList: true });
  sample = await self.claude?.use?.('sample') || null; if (sample) langList();
};
const hot = self.claude?.hot; hot?.snapshot?.(() => ({ st }));
if (hot?.ready) hot.ready(start); else start(hot?.data);
}
