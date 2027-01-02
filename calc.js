// Works out what someone may pay for a set of lab tests. Plain arithmetic, no guessing.
const parseCost = c => {
  const m = /^([a-z])(\d+)?(?:\/(\d+))?(\*)?$/.exec(c);
  return { kind: m[1], n: +(m[2] || 0), pct: +(m[3] || 0), first: !!m[4] };
};

// One exact scenario. prices: billed-under-plan price of each test that is not free.
function payOnce(plan, prices, { used, perTest }) {
  const total = prices.reduce((a, b) => a + b, 0);
  const c = parseCost(plan.lab);
  const dedLeft = Math.max(0, plan.ded - used);
  const maxLeft = Math.max(0, plan.max - used);
  let pay;
  if (c.kind === 'c') pay = perTest ? prices.reduce((a, p) => a + Math.min(c.n, p), 0) : Math.min(c.n, total);
  else if (c.kind === 'f') pay = 0;
  else if (c.kind === 'q') pay = total * c.n / 100;
  else {
    const ded = Math.min(total, dedLeft);
    pay = ded + (c.kind === 'p' ? (total - ded) * c.n / 100 : c.kind === 'd' ? Math.min(c.n, total - ded) : 0); // 'z' pays nothing after the deductible
  }
  return Math.min(pay, maxLeft);
}

// opts: site 'lab'|'hosp', screening bool, used number|null (null = not sure), maxed bool
function estimate(plan, tests, { site, screening, used, maxed }) {
  const price = i => tests.reduce((a, t) => a + t[site][i], 0);
  // Each price is [median, 90th percentile, lowest found]; the last one is optional.
  const out = { typical: 0, low: 0, high: 0, priceTypical: price(0), priceHigh: price(1) };
  if (maxed || !tests.length) return out;
  const paid = tests.filter(t => !(screening && t.screen));
  const useds = used == null ? [0, plan.ded] : [used];
  const all = [];
  for (const set of screening ? [paid, tests] : [tests])
    for (const i of [0, 1, 2])
      for (const u of useds)
        for (const perTest of [false, true]) all.push(payOnce(plan, set.map(t => t[site][i] ?? t[site][0]), { used: u, perTest }));
  out.low = Math.min(...all);
  out.high = Math.max(...all);
  // Typical: median price, nothing assumed free, deductible unused unless we were told.
  out.typical = payOnce(plan, tests.map(t => t[site][0]), { used: used ?? 0, perTest: false });
  return out;
}
// The places to show for these tests: named labs where the insurer published every price, then national figures.
function sitesFor(ins, tests, published) {
  const labs = Object.entries(published[ins]?.labs || {}).filter(([, r]) => tests.every(t => r[t.id] != null))
    .map(([name, r]) => ({ name, tests: tests.map(t => ({ ...t, lab: [r[t.id], r[t.id]] })), site: 'lab', real: true }));
  // No rates from this insurer: national figures, with the best rate any insurer here published as the low end.
  const best = t => Math.min(t.lab[0], ...Object.values(published).flatMap(p => Object.values(p.labs)).map(r => r[t.id] ?? Infinity));
  const indep = { key: 'indep', tests: tests.map(t => ({ ...t, lab: [...t.lab, best(t)] })), site: 'lab' };
  return [...(labs.length ? labs : [indep]), { key: 'hospital', tests, site: 'hosp' }];
}
// Lowest, expected and highest over all places. Expected: the average usual cost at labs outside a hospital.
function range(rows) {
  const out = rows.filter(x => x.site === 'lab'), pick = (k, sign) => rows.reduce((a, x) => (x.e[k] - a.e[k]) * sign > 0 ? x : a);
  return { low: pick('low', -1), high: pick('high', 1), expected: out.reduce((a, x) => a + x.e.typical, 0) / out.length };
}
// The price of each test before insurance, as [lowest, expected, highest], matching the places range() uses.
function perTest(rows) {
  const out = rows.filter(x => x.site === 'lab'), low = (x, i) => x.tests[i].lab[2] ?? x.tests[i].lab[0], sum = a => a.reduce((x, y) => x + y, 0);
  const total = x => sum(x.tests.map((_, i) => low(x, i))), best = out.reduce((a, x) => total(x) < total(a) ? x : a);
  return best.tests.map((t, i) => ({ id: t.id, price: [low(best, i), sum(out.map(x => x.tests[i].lab[0])) / out.length, rows.at(-1).tests[i].hosp[1]] }));
}
if (typeof module !== 'undefined') module.exports = { parseCost, payOnce, estimate, sitesFor, range, perTest };
