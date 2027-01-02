// Reads an insurance card or a plan's Summary of Benefits and Coverage (SBC). Everything runs on the person's device.
// The parsing functions are plain and tested; readFile() at the bottom loads the PDF and photo readers when needed.
// A "word" is { s, x, x2, y, h, p }: text, left and right edge, height on the page (0 at the top), size, page number.

const money = s => +s.replace(/[$.,\s]/g, '');
const AMOUNT = /\$\s?(?:\d{1,3}(?:[.,]\s?\d{3})+|\d+)/; // photos can turn $9,200 into $9.200 or $9, 200
const flat = ws => ws.map(w => w.s).join(' ').replace(/\s+/g, ' ');

// Words grouped into lines, top to bottom. Each line is split into pieces wherever there is a wide gap.
function toPieces(words) {
  const lines = [];
  for (const w of [...words].filter(w => w.s.trim()).sort((a, b) => a.p - b.p || a.y - b.y || a.x - b.x)) {
    const l = lines.findLast(l => l.p === w.p && Math.abs(l.y - w.y) < Math.max(2.5, w.h * .35));
    l ? l.ws.push(w) : lines.push({ p: w.p, y: w.y, ws: [w] });
  }
  return lines.flatMap(l => { const out = [];
    for (const w of l.ws.sort((a, b) => a.x - b.x)) { const o = out.at(-1), gap = o ? w.x - o.x2 : 0;
      if (o && gap < Math.max(5, w.h * .8)) { o.s += (gap > w.h * .1 ? ' ' : '') + w.s; o.x2 = Math.max(o.x2, w.x2); } else out.push({ ...w, y: l.y }); }
    return out; });
}

// "$20 copay, deductible does not apply" and its many cousins, as a cost code (see plans.js). Null when unclear.
function labCost(text, ded) {
  const s = text.replace(/[’`]/g, "'"), toks = [...s.matchAll(/\$\s?[\d,]+|\d+\s?%|no charge|covered at 100%/gi)].map(m => ({ v: m[0], at: m.index }));
  if (!toks.length) return null;
  const tags = [...s.matchAll(/x-?\s?rays?|imaging|lab(?:s|oratory)?\b|blood/gi)].map(m => ({ lab: /lab|blood/i.test(m[0]), at: m.index })), lab = tags.find(x => x.lab);
  if (tags.length && !lab) return null; // an X-ray price on its own says nothing about lab tests
  let tok = toks[0];
  if (lab && toks.length > 1) tok = toks[0].at < tags[0].at ? toks.findLast(x => x.at < lab.at) || tok : toks.find(x => x.at > lab.at) || tok;
  const free = ded === 0 || /deductible\s+(does\s+not|doesn'?t|do\s+not)\s+apply|deductible\s+(is\s+)?waived|no\s+deductible|not\s+subject\s+to\s+(the\s+)?deductible|before\s+(the\s+)?deductible/i.test(s);
  const n = /\d/.test(tok.v) && !/covered/i.test(tok.v) ? parseFloat(tok.v.replace(/[$,%\s]/g, '')) : 0;
  return !n ? (free ? 'f' : 'z') : tok.v.includes('%') ? (free ? 'q' : 'p') + Math.round(n) : (free ? 'c' : 'd') + Math.round(n);
}

const DIAG = /diagnos\w*\s+test|x-?ray,?\s*blood/i;
// The federal SBC form has the same questions in the same order for every insurer.
function parseSBC(words) {
  const ps = toPieces(words), all = flat(ps), at = (re, from) => ps.find(q => re.test(q.s) && (!from || q.p > from.p || (q.p === from.p && q.y > from.y)));
  const q1 = at(/what\s+is\s+the\s+overall/i), q2 = at(/are\s+there\s+services/i, q1), q6 = at(/is\s*not\s*included/i, q1), q5 = at(/what\s+is\s+the\s+out[-–\s]*of/i, q1) || ps.find(q => q1 && q.p === q1.p && q.y > q1.y && (!q6 || q.y < q6.y) && Math.abs(q.x - q1.x) < q1.h * 2 && /out.{0,3}of.{0,3}pocket/i.test(q.s));
  if (!q1 && !at(DIAG) && !/summary of benefits and coverage/i.test(all)) return null; // one page on its own is fine
  // The first dollar amount beside a question: one person, in network.
  const beside = (q, next) => { if (!q) return null;
    const end = next && next.p === q.p ? next.y : q.y + q.h * 6, band = ps.filter(w => w.p === q.p && w.x > q.x + q.h * 3 && w.y > q.y - q.h * 2.2 && w.y < end - q.h * .5);
    const txt = flat(band), net = txt.search(/in-?\s?network\D{0,30}\$|(?<!non-|out-of-)network\s*:\s*\$/i), m = AMOUNT.exec(net > 0 ? txt.slice(net) : txt);
    return m ? money(m[0]) : /not applicable|\bnone\b|no deductible/i.test(txt) ? 0 : null; };
  let ded = beside(q1, q2); const d = at(DIAG);
  let lab = null, max = beside(q5, q6);
  // A photo can lose a question but keep its answer: the first "individual" amount is the deductible, the next one the yearly most.
  if (ded == null || max == null) { const own = ps.filter(w => w.p === 1 && /indiv|person|member/i.test(w.s) && AMOUNT.test(w.s) && (!q6 || w.p < q6.p || w.y < q6.y)).map(w => money(AMOUNT.exec(w.s)[0]));
    if (ded == null && !q1) ded = own[0] ?? null;
    if (max == null && !q5 && ded != null) max = own.find((n, i) => i > 0 && n >= Math.max(ded, 1000)) ?? null; }
  if (d) {
    const label = ps.filter(w => w.p === d.p && Math.abs(w.x - d.x) < d.h * 1.5), next = label.find(w => w.y > d.y && /imaging/i.test(w.s)), prev = label.filter(w => w.y < d.y - 1).at(-1);
    const right = Math.max(d.x2, ...label.filter(w => w.y >= d.y && (!next || w.y < next.y)).map(w => w.x2));
    const top = prev ? prev.y : d.y - d.h * 5, end = next ? next.y : d.y + d.h * 6;
    const near = ps.filter(w => w.p === d.p && w.x > right - d.h * .5 && w.y > top && w.y < end);
    // First column only: merge pieces that overlap sideways and keep the leftmost group.
    let col = null; for (const w of [...near].sort((a, b) => a.x - b.x)) { if (!col) col = { x2: w.x2, ws: [w] }; else if (w.x < col.x2 - d.h * .5 && w.x < col.ws[0].x + d.h * 3) { col.ws.push(w); col.x2 = Math.max(col.x2, w.x2); } }
    // The answer sits level with its question: keep the run of lines that touches it, and drop runs from the rows above and below.
    const runs = []; for (const w of (col?.ws || []).sort((a, b) => a.y - b.y || a.x - b.x)) { const r = runs.at(-1); r && w.y - r.at(-1).y < d.h * 1.75 ? r.push(w) : runs.push([w]); }
    const mid = d.y + d.h * .6, off = r => Math.max(0, r[0].y - mid, mid - r.at(-1).y); runs.sort((a, b) => off(a) - off(b));
    for (const r of runs.slice(0, 2)) if (lab == null) lab = labCost(flat(r), ded);
  }
  const title = ps.find(w => w.p === 1 && w !== ps[0] && /:\s*\S/.test(w.s) && !/summary of|coverage (period|for)|plan type|www|http|premium|note:|\$|deductible/i.test(w.s) && (!q1 || w.y < q1.y) && w.s.length < 140 && w.s.length > 9);
  if (ded > 0 && /AI\s?\/\s?AN|american indian/i.test(title?.s || '')) lab = null; // first column is tribal providers only: let the person fill in the rest
  const year = /coverage period\D{0,30}\d{1,2}\/\d{1,2}\/(20\d\d)/i.exec(all);
  if (max < ded) max = null;
  return { ded, max, lab, year: year ? +year[1] : null, name: title ? title.s.replace(/^.*?:\s*/, '').trim().slice(0, 70) : '', text: title ? title.s : all.slice(0, 600), all: all.slice(0, 3000) };
}

// Insurer names as they appear on cards and papers, most specific first.
const BRANDS = [['chpw', /community health plan|\bchpw\b/], ['ambetter', /ambetter|coordinated care/], ['kpnw', /kaiser.*northwest|northwest.*kaiser|\bkp wa\b/], ['kpwa', /kaiser/], ['lifewise', /life\s?wise/], ['molina', /molina/], ['premera', /premera/], ['bridgespan', /bridge\s?span/], ['regenceor', /regence.*oregon|oregon.*regence/], ['regence', /regence/], ['uhc', /united\s?health\s?care|\buhc\b/], ['wellpoint', /wellpoint/]];
const words1 = s => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ');
const close = (a, b) => { if (a === b) return true; if (a.length < 5 || a.length !== b.length) return false; let n = 0; for (let i = 0; i < a.length; i++) n += a[i] !== b[i]; return n < 2; };

// Which of the listed plans a text talks about. plan is '' unless exactly one fits.
function matchPlan(text, plans, silver, ded) {
  const low = text.toLowerCase().replace(/\s+/g, ' '), ins = BRANDS.find(([, re]) => re.test(low))?.[0] || '', have = words1(text), has = w => have.some(h => close(w, h));
  const brand = new Set(['lifewise', 'premera', 'regence', 'molina', 'wellpoint', 'kaiser', 'permanente', 'kp', 'wa', 'unitedhealthcare', 'uhc', 'ambetter', 'network']);
  const fits = plans.filter(p => p.ins === ins).map(p => ({ p, ws: words1(p.name).filter(w => !brand.has(w)) })).filter(x => x.ws.every(has)).sort((a, b) => b.ws.length - a.ws.length);
  const top = fits.filter(x => x.ws.length === fits[0].ws.length), plan = top.length === 1 ? top[0].p : null;
  const csr = plan?.csr && ded != null ? Math.max(0, silver.findIndex(x => x && x.ded === ded)) : 0;
  return { ins, plan: plan ? plan.id : '', csr };
}
// Cards print the yearly deductible. Used only to pick the right version of a Silver plan.
const cardDed = text => { const m = /ded(?:uctible|uct|\.|\b)[^$\d]{0,40}\$?\s?(\d[\d,]*)/i.exec(text); return m ? money(m[1]) : null; };

// What an uploaded file says: { kind: 'sbc' | 'card', ... }
function understand(words, plans, silver) {
  const sbc = parseSBC(words);
  if (sbc) { const { text, all, ...rest } = sbc, m = matchPlan(text, plans, silver, sbc.ded);
    return { kind: 'sbc', ...rest, ...m, ins: m.ins || matchPlan(all, plans, silver).ins }; }
  const text = flat(toPieces(words)); return { kind: 'card', ...matchPlan(text, plans, silver, cardDed(text)) };
}

// ---------- browser only from here ----------
const MAX = 2200;
const canvasOf = (src, w, h, turn = 0) => { const k = Math.min(2, MAX / Math.max(w, h)), c = document.createElement('canvas'), side = turn % 180; c.width = (side ? h : w) * k; c.height = (side ? w : h) * k;
  const g = c.getContext('2d'); g.filter = 'grayscale(1)'; g.translate(c.width / 2, c.height / 2); g.rotate(turn * Math.PI / 180); g.scale(k, k); g.drawImage(src, -w / 2, -h / 2); return c; };
// Ink only: what is darker than its surroundings, without the long ruled lines of a table. Evens out shadows too.
function clean(c) {
  const W = c.width, H = c.height, g = c.getContext('2d'), im = g.getImageData(0, 0, W, H), px = im.data, R = 30, L = 70, sum = new Float64Array((W + 1) * (H + 1)), ink = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0, row = 0; x < W; x++) { row += px[(y * W + x) * 4]; sum[(y + 1) * (W + 1) + x + 1] = sum[y * (W + 1) + x + 1] + row; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = Math.max(0, x - R), b = Math.min(W, x + R + 1), t = Math.max(0, y - R), d = Math.min(H, y + R + 1);
    ink[y * W + x] = px[(y * W + x) * 4] < (sum[d * (W + 1) + b] - sum[t * (W + 1) + b] - sum[d * (W + 1) + a] + sum[t * (W + 1) + a]) / ((b - a) * (d - t)) - 18; }
  const keep = ink.slice(), rule = (n, m, at) => { for (let i = 0; i < n; i++) for (let j = 0, s = 0; j <= m; j++) if (j === m || !ink[at(i, j)]) { if (j - s > L) for (let k = s; k < j; k++) keep[at(i, k)] = 0; s = j + 1; } };
  rule(H, W, (i, j) => i * W + j); rule(W, H, (i, j) => j * W + i);
  for (let i = 0; i < W * H; i++) { px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = keep[i] ? 0 : 255; px[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0); return c;
}
let ocr;
async function seeWords(canvas, p) {
  if (!self.Tesseract) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/tesseract.min.js'; s.onload = ok; s.onerror = no; document.head.append(s); });
  const url = f => new URL('vendor/' + f, location.href).href;
  ocr ||= await Tesseract.createWorker('eng', 1, { workerPath: url('tesseract.worker.js'), corePath: url('tesseract-core-simd-lstm.wasm.js'), langPath: url('').replace(/\/$/, '') });
  const { data } = await ocr.recognize(canvas, {}, { blocks: true });
  return (data.blocks || []).flatMap(b => b.paragraphs).flatMap(q => q.lines).flatMap(l => { const hs = l.words.map(w => w.bbox.y1 - w.bbox.y0).sort((a, b) => a - b), h = hs[hs.length >> 1] * .9;
    return l.words.map(w => ({ s: w.text, x: w.bbox.x0, x2: w.bbox.x1, y: l.bbox.y0, h, p })); });
}
// files: one PDF, or one or more photos (several pages of the same papers).
async function readFiles(files, plans, silver) {
  const file = files[0];
  const good = r => r.kind === 'sbc' ? r.ded != null || r.lab : r.ins;
  try {
    if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
      const lib = await import(new URL('vendor/pdf.js', location.href)); lib.GlobalWorkerOptions.workerSrc = new URL('vendor/pdf.worker.js', location.href).href;
      const doc = await lib.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise, words = [], n = Math.min(doc.numPages, 5);
      for (let p = 1; p <= n; p++) { const page = await doc.getPage(p), top = page.view[3];
        for (const i of (await page.getTextContent()).items) if (i.str?.trim()) words.push({ s: i.str, x: i.transform[4], x2: i.transform[4] + i.width, y: top - i.transform[5], h: i.height || 9, p }); }
      if (words.length < 60) for (let p = 1; p <= Math.min(n, 3); p++) { const page = await doc.getPage(p), v = page.getViewport({ scale: 2.4 }), c = document.createElement('canvas'); c.width = v.width; c.height = v.height;
        await page.render({ canvasContext: c.getContext('2d'), canvas: c, viewport: v }).promise; words.push(...await seeWords(clean(c), p)); } // a scan has no text in it
      const r = understand(words, plans, silver); return good(r) ? r : null;
    }
    const all = [], score = r => r.kind === 'sbc' ? 1 + (r.ded != null) + (r.max != null) + 2 * !!r.lab : r.plan ? 3 : r.ins ? 1 : 0;
    for (const [i, f] of [...files].slice(0, 6).entries()) { const img = await createImageBitmap(f, { imageOrientation: 'from-image' }); let best = [], top = -1;
      look: for (const turn of [0, 90, 270]) for (const tidy of [false, true]) { const c = canvasOf(img, img.width, img.height, turn), ws = await seeWords(tidy ? clean(c) : c, i + 1), n = score(understand(ws, plans, silver));
        if (n > top) { top = n; best = ws; } if (top > 2 || (tidy && top > 1)) break look; }
      all.push(...best); }
    const r = understand(all, plans, silver); return good(r) ? r : null;
  } finally { ocr?.terminate(); ocr = null; }
}
if (typeof module !== 'undefined') module.exports = { toPieces, labCost, parseSBC, matchPlan, cardDed, understand };
