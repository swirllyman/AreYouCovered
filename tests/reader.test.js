const t = require('node:test'), a = require('node:assert');
const { labCost, parseSBC, matchPlan, understand, cardDed } = require('../reader.js'), { PLANS, SILVER_CSR } = require('../plans.js');
// Wording copied from real Summary of Benefits and Coverage papers.
t('lab cost wording', () => {
  const c = (s, want, ded = 1000) => a.equal(labCost(s, ded), want, s);
  c('40% coinsurance', 'p40'); c('0% coinsurance', 'z'); c('No Charge after deductible', 'z'); c('No charge', 'f', 0);
  c('Lab & professional services: $20 Copay X-rays & imaging: $30 Copay Deductible does not apply.', 'c20');
  c('X-ray: $30 / visit; deductible does not apply for x-ray & diagnostic imaging. Lab: $20 / visit; deductible does not apply for laboratory & professional services.', 'c20');
  c('$50 / Visit (X-Ray) $25 / Visit (Blood Work)', 'd25'); c('$60 / visit, deductible does not apply', 'c60');
  c('40% coinsurance for outpatient laboratory & professional services; 40% coinsurance for outpatient x-ray & diagnostic imaging', 'p40'); c('Not covered', null); c('X-rays & imaging: $30 Copay', null);
});
// [text, x, y] on a page, each about 5 wide per letter and 10 tall
const page = (rows, p = 1) => rows.map(([s, x, y]) => ({ s, x, x2: x + s.length * 5, y, h: 10, p }));
const SBC = [...page([['Summary of Benefits and Coverage: What this Plan Covers', 30, 20], ['Coverage Period: 1/1/2027-12/31/2027', 500, 20], ['LifeWise Health Plan of Washington: LifeWise Cascade Bronze', 30, 34],
  ['Important Questions', 30, 120], ['Generally, you must pay all of the costs', 420, 140], ['What is the overall', 30, 152], ['In-network: $7,000 Individual / $14,000', 180, 152], ['deductible?', 30, 164], ['Family.', 180, 164],
  ['Are there services covered', 30, 200], ['Yes.', 180, 200], ['The out-of-pocket limit is the most', 420, 290], ['What is the out-of-pocket', 30, 302], ['$11,800 Individual / $23,600', 180, 302], ['limit for this plan?', 30, 314], ['What is not included in', 30, 350]]),
  ...page([['Preventive care', 130, 100], ['No charge', 260, 100], ['Not covered', 420, 100], ['Diagnostic test (x-ray,', 130, 130], ['40% coinsurance', 260, 136], ['Not covered', 420, 136], ['blood work)', 130, 142], ['Imaging (CT/PET scans,', 130, 170], ['$300 copay', 260, 176]], 2)];
t('a plan summary', () => { const r = understand(SBC, PLANS, SILVER_CSR);
  a.deepEqual([r.kind, r.ded, r.max, r.lab, r.year, r.ins, r.plan], ['sbc', 7000, 11800, 'p40', 2027, 'lifewise', 'lifewise-lifewise-cascade-bronze']); });
t('one page on its own', () => { const r = parseSBC(SBC.filter(w => w.p === 2).map(w => ({ ...w, p: 1 }))); a.deepEqual([r.ded, r.lab], [null, 'p40']); });
t('cards', () => {
  const m = (s, ins, plan, csr = 0) => a.deepEqual(matchPlan(s, PLANS, SILVER_CSR, cardDed(s)), { ins, plan, csr }, s);
  m('LifeWise LifeWise Cascade Select Silver Deductible $2,800 / $5,600', 'lifewise', 'lifewise-lifewise-cascade-select-silver'); m('LifeWise Cascade Silver', 'lifewise', 'lifewise-lifewise-cascade-silver');
  m('Molina Healthcare Cascade Silver Deductible (Ind/Fam) $550', 'molina', 'molina-molina-cascade-silver', 2);
  m('Premera Blue Cross PPO', 'premera', ''); m('Corner Cafe', '', '');
});
t('every listed plan is found from its own name', () => { const N = require('../plans.js').INSURERS; for (const p of PLANS) { const r = matchPlan(N[p.ins] + ' ' + p.name, PLANS, SILVER_CSR, null); a.equal(r.ins, p.ins); a.ok(r.plan === p.id || r.plan === '', p.id + ' gave ' + r.plan); } });
