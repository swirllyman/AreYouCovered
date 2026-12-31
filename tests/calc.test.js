const t = require('node:test'), a = require('node:assert');
const { PLANS, TESTS, SILVER_CSR, CASCADE } = require('../plans.js');
const { payOnce, estimate, parseCost } = require('../calc.js');
const P = (lab, ded = 1000, max = 5000) => ({ lab, ded, max });
const near = (x, y) => a.ok(Math.abs(x - y) < 0.005, `${x} vs ${y}`);
const o = (used = 0, perTest = false) => ({ used, perTest });
t('copay per visit, capped at the price', () => { near(payOnce(P('c40'), [100, 50], o()), 40); near(payOnce(P('c40'), [12], o()), 12); });
t('copay per test', () => near(payOnce(P('c40'), [100, 10], o(0, true)), 50));
t('deductible not met: full price', () => near(payOnce(P('p40'), [300], o()), 300));
t('deductible met: coinsurance', () => near(payOnce(P('p40'), [300], o(1000)), 120));
t('deductible met part way through', () => near(payOnce(P('p40'), [300], o(900)), 100 + 80));
t('nothing after deductible', () => near(payOnce(P('z'), [300], o(900)), 100));
t('never above the yearly maximum', () => { near(payOnce(P('p40', 1000, 1000), [300], o(950)), 50); near(payOnce(P('c40'), [100], o(4990)), 10); });
t('no-deductible coinsurance', () => near(payOnce(P('q15'), [100], o()), 15));
t('81 plans, unique ids, valid codes, sane limits', () => {
  a.equal(PLANS.length, 81); a.equal(new Set(PLANS.map(p => p.id)).size, 81);
  for (const p of PLANS) { a.ok(p.ded <= p.max && p.max <= 12000, p.name); for (const k of ['lab','pcp','spec','urgent','er','rx','xray','mri']) a.ok('cdpqzfm'.includes(parseCost(p[k]).kind)); a.match(p.src[1], /^https:/); }
});
t('range always holds the typical figure, for every plan', () => {
  for (const p of [...PLANS, ...SILVER_CSR.filter(Boolean)]) for (const site of ['lab','hosp']) for (const screening of [true,false]) for (const used of [null, 0, 500, p.ded]) {
    const e = estimate(p, TESTS, { site, screening, used, maxed: false });
    a.ok(e.low <= e.typical + 1e-9 && e.typical <= e.high + 1e-9, p.name);
  }
});
t('screening can bring free tests to $0', () => near(estimate(CASCADE.Bronze, [TESTS[0]], { site: 'lab', screening: true, used: 0 }).low, 0));
t('yearly maximum reached: $0', () => near(estimate(CASCADE.Bronze, TESTS, { site: 'hosp', used: 0, maxed: true }).high, 0));
const { sitesFor } = require('../calc.js'), { PUBLISHED } = require('../plans.js');
t('published lab rates are used where we have them', () => {
  const four = ['lipid', 'cmp', 'cbc', 'a1c'].map(id => TESTS.find(x => x.id === id));
  const s = sitesFor('ambetter', four, PUBLISHED); a.deepEqual(s.map(x => x.name || x.key), ['Labcorp', 'Quest', 'hospital']);
  near(estimate(CASCADE.Silver, s[0].tests, { site: 'lab', used: 0 }).typical, 28.77);
  near(sitesFor('lifewise', four, PUBLISHED).slice(0, 2).map(x => estimate(CASCADE.Silver, x.tests, { site: 'lab', used: 0 }).priceTypical)[1], 32.73);
  a.deepEqual(sitesFor('kpwa', four, PUBLISHED).map(x => x.key), ['indep', 'hospital']);
});
t('a lab with no rate for a test is left out', () => a.deepEqual(sitesFor('ambetter', [TESTS.find(x => x.id === 'strep')], PUBLISHED).map(x => x.name || x.key), ['Labcorp', 'hospital']));
const { range } = require('../calc.js');
t('lowest <= expected <= highest, for every plan, insurer and test set', () => {
  const { PRESETS } = require('../plans.js'), full = { ins: 'skip', lab: 'z', ded: Infinity, max: Infinity };
  for (const p of [...PLANS, full]) for (const ids of Object.values(PRESETS)) for (const used of [null, 0, p.ded]) {
    if (p === full && used !== 0) continue;
    const r = range(sitesFor(p.ins, ids.map(i => TESTS.find(x => x.id === i)), PUBLISHED).map(x => ({ ...x, e: estimate(p, x.tests, { site: x.site, used }) })));
    a.ok(r.low.e.low <= r.expected + 1e-9 && r.expected <= r.high.e.high + 1e-9 && Number.isFinite(r.high.e.high), p.id);
  }
});
t('no plan: the full price', () => {
  const four = ['lipid', 'cmp', 'cbc', 'a1c'].map(id => TESTS.find(x => x.id === id));
  const r = range(sitesFor('skip', four, PUBLISHED).map(x => ({ ...x, e: estimate({ lab: 'z', ded: Infinity, max: Infinity }, x.tests, { site: x.site, used: 0 }) })));
  near(r.low.e.low, 8.21 + 6.47 + 4.76 + 5.95); near(r.expected, 34.89); near(r.high.e.high, 521.35);
});
const { perTest } = require('../calc.js');
t('the breakdown adds up to the full-price range', () => {
  for (const ins of ['skip', 'ambetter', 'lifewise']) for (const ids of Object.values(require('../plans.js').PRESETS)) {
    const rows = sitesFor(ins, ids.map(i => TESTS.find(x => x.id === i)), PUBLISHED).map(x => ({ ...x, e: estimate({ lab: 'z', ded: Infinity, max: Infinity }, x.tests, { site: x.site, used: 0 }) }));
    const r = range(rows), s = [0, 1, 2].map(i => perTest(rows).reduce((a, x) => a + x.price[i], 0));
    near(s[0], r.low.e.low); near(s[1], r.expected); near(s[2], r.high.e.high);
  }
});
