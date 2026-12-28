// 2027 individual plans certified for Washington Healthplanfinder. In-network, one person.
// Cost codes: c30 = $30 copay, no deductible · d300 = $300 copay after deductible · p40 = 40% after deductible
// q15 = 15%, no deductible · z = $0 after deductible · f = $0 · c45* = first 2 visits $1, then $45
// m60/10 = $60 copay plus 10%, after deductible
// Fields: ded, max, lab, pcp, spec, urgent, er, rx (generic drug), xray, mri
const row = (ded, max, lab, pcp, spec, urgent, er, rx, xray, mri) => ({ ded, max, lab, pcp, spec, urgent, er, rx, xray, mri });

const SOURCES = {
  board: ['Washington Health Benefit Exchange, 2027 certified plans', 'https://www.wahbexchange.org/content/dam/materials/communications/committees-and-workgroups/board/2026/Plan-Cert-Requests_PY2027.pdf'],
  kaiser: ['Kaiser Permanente 2027 enrollment guide', 'https://healthy.kaiserpermanente.org/content/dam/kporg/final/documents/forms/enrollment-guide-en.pdf'],
};
const simp = id => ['SimpliVera plan page', 'https://www.simplivera.com/plans/' + id];

// The state sets one design per Cascade level, so every insurer's version has the same cost rules.
const CASCADE = {
  Bronze: { metal: 'bronze', ...row(7000, 11800, 'p40', 'c45*', 'c100', 'c100', 'p40', 'c32', 'p40', 'p40') },
  Silver: { metal: 'silver', ...row(2800, 11200, 'c40', 'c20*', 'c65', 'c65', 'd800', 'c25', 'c65', 'p30') },
  'Vital Gold': { metal: 'gold', ...row(2200, 11000, 'c30', 'c15', 'c40', 'c35', 'd800', 'c10', 'c30', 'd300') },
  'Complete Gold': { metal: 'gold', ...row(1700, 7000, 'c30', 'c15', 'c40', 'c35', 'd450', 'c10', 'c30', 'd300') },
};
// Lower-cost versions of Cascade Silver, for people who qualify by income.
const SILVER_CSR = [
  null,
  row(2600, 9600, 'c40', 'c20*', 'c65', 'c65', 'd800', 'c20', 'c65', 'p30'),
  row(550, 4000, 'c20', 'c5*', 'c20', 'c30', 'd425', 'c10', 'c30', 'p20'),
  row(0, 4000, 'c15', 'c1', 'c15', 'c15', 'c225', 'c5', 'c20', 'q15'),
];

const INSURERS = {
  bridgespan: 'BridgeSpan', chpw: 'Community Health Plan of Washington', ambetter: 'Coordinated Care (Ambetter)',
  kpnw: 'Kaiser Permanente Northwest', kpwa: 'Kaiser Permanente Washington', lifewise: 'LifeWise',
  molina: 'Molina Healthcare', premera: 'Premera Blue Cross', regence: 'Regence BlueShield',
  regenceor: 'Regence BlueCross BlueShield of Oregon', uhc: 'UnitedHealthcare', wellpoint: 'Wellpoint',
};

const PLANS = [];
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const add = (ins, name, metal, r, src, csr) => PLANS.push({ id: ins + '-' + slug(name), ins, name, metal, ...r, src, csr: !!csr });
const cascade = (ins, prefix, suffix = '', levels = Object.keys(CASCADE)) => {
  for (const l of levels) add(ins, `${prefix} ${l}${suffix}`.trim(), CASCADE[l].metal, CASCADE[l], SOURCES.board, l === 'Silver');
};
cascade('bridgespan', 'Cascade');
cascade('chpw', 'Cascade Select');
cascade('ambetter', 'Ambetter Cascade');
cascade('ambetter', 'Ambetter Cascade Select');
cascade('kpnw', 'KP Cascade');
cascade('kpwa', 'Kaiser Permanente Cascade');
cascade('lifewise', 'LifeWise Cascade');
cascade('lifewise', 'LifeWise Cascade Select');
cascade('molina', 'Molina Cascade');
cascade('premera', 'Premera Cascade');
cascade('regence', 'Regence Cascade');
cascade('regenceor', 'Regence Cascade', ', Individual Connect Network');
cascade('regenceor', 'Regence Cascade', ', Legacy Network');
cascade('uhc', 'UnitedHealthcare Cascade');
cascade('wellpoint', 'Wellpoint Cascade', '', ['Silver', 'Vital Gold', 'Complete Gold']);

add('ambetter', 'Ambetter Secure Care 5', 'gold', row(1450, 9500, 'c15', 'c15', 'c35', 'c35', 'p20', 'c3', 'p20', 'p20'), simp('d782722c-ad67-46ab-b6fb-db42374eb9be'));
add('kpnw', 'KP WA Bronze HSA 7800', 'bronze', row(7800, 7800, 'z', 'z', 'z', 'z', 'z', 'z', 'z', 'z'), simp('6272e618-9b2b-490c-9a83-62da2ce4d79b'));
add('kpnw', 'KP WA Bronze HSA 9500', 'bronze', row(9500, 9500, 'z', 'c75', 'z', 'z', 'z', 'c30', 'z', 'z'), simp('64bddc52-5b95-411b-a664-71452fb200a7'));
add('kpnw', 'KP WA Gold 0', 'gold', row(0, 10000, 'c40', 'c15', 'c50', 'c50', 'c350', 'c15', 'c50', 'c350'), simp('6cd44bd8-a8bc-4083-86a2-9b1debd70e26'));
add('kpnw', 'KP WA Gold 2000', 'gold', row(2000, 9000, 'c50', 'c20', 'c50', 'c50', 'd350', 'c15', 'c50', 'd350'), simp('7deb0961-d5fd-45df-a389-8c29c1a51221'));
add('kpwa', 'Bronze HSA', 'bronze', row(5500, 8550, 'p40', 'p40', 'p40', 'p40', 'p40', 'p50', 'p40', 'p40'), SOURCES.kaiser);
add('kpwa', 'VisitsPlus Bronze HSA', 'bronze', row(6500, 11000, 'c85', 'c50', 'c90', 'c90', 'p40', 'c30', 'c90', 'p40'), SOURCES.kaiser);
add('kpwa', 'Gold HSA', 'gold', row(2100, 7000, 'p20', 'd20', 'd40', 'd45', 'p20', 'd20', 'p20', 'p20'), SOURCES.kaiser);
add('kpwa', 'VisitsPlus Gold', 'gold', row(1000, 8000, 'c40', 'c10', 'c45', 'c45', 'p30', 'c10', 'c45', 'p30'), SOURCES.kaiser);
add('kpwa', 'Basics Plus Catastrophic HSA', 'catastrophic', row(12000, 12000, 'z', 'z', 'z', 'z', 'z', 'z', 'z', 'z'), SOURCES.kaiser);
add('lifewise', 'LifeWise Essential Bronze', 'bronze', row(6700, 9600, 'p35', 'c50', 'd110', 'd110', 'p35', 'c35', 'p35', 'p35'), simp('71148507-5102-48a2-a754-2339fe34b88e'));
add('lifewise', 'LifeWise Essential Gold', 'gold', row(1000, 7600, 'p30', 'c30', 'c60', 'c60', 'p30', 'c10', 'p30', 'p30'), simp('e269fe32-976b-4532-a920-662238142f03'));
add('premera', 'Premera Preferred Bronze', 'bronze', row(6800, 9600, 'p40', 'c50', 'd100', 'd100', 'p40', 'c35', 'p40', 'p40'), simp('a96d93f9-4ea7-42f8-83a3-8af05dbf173a'));
add('premera', 'Premera Preferred Gold', 'gold', row(1500, 7000, 'p30', 'c15', 'c45', 'c45', 'p30', 'c10', 'p30', 'p30'), simp('2764b8ec-4d6b-4546-9edc-a3be3418e510'));
const be9000 = row(9000, 12000, 'p10', 'm60/10', 'm60/10', 'm60/10', 'p10', 'c15', 'p10', 'p10');
add('regence', 'Bronze Essential 9000', 'bronze', be9000, simp('fc3ddd1d-a3b5-4812-a3f9-cfd4dfe963fc'));
add('regence', 'Bronze Basic 10K', 'bronze', row(10000, 12000, 'p50', 'p50', 'p50', 'p50', 'p50', 'p20', 'p50', 'p50'), simp('1c7ae62f-e332-4bb5-a24c-d42dced2a916'));
add('regenceor', 'Bronze Essential 9000, Individual Connect Network', 'bronze', be9000, simp('baf6a719-2727-4bdf-a0f5-d8b97b2d2927'));
add('regenceor', 'Bronze Essential 9000, Legacy Network', 'bronze', be9000, simp('d49f666d-edee-43cf-98ae-c776c3266d50'));
add('uhc', 'UHC Bronze Essential', 'bronze', row(11750, 11750, 'z', 'z', 'z', 'z', 'z', 'z', 'z', 'z'), simp('a9ca080c-6eae-4f2f-88ac-8cb2b6621cb6'));
add('uhc', 'UHC Bronze Value', 'bronze', row(7600, 11500, 'c30', 'c40', 'c100', 'c60', 'd1000', 'c10', 'p40', 'p40'), simp('fc4b0930-ddb1-4029-a207-32ab9673f779'));
add('uhc', 'UHC Silver Copay Focus', 'silver', row(0, 11800, 'c30', 'c20', 'c40', 'c30', 'c900', 'c15', 'c65', 'c275'), simp('ef98a29e-2782-49f4-8598-8953a856a162'));
PLANS.at(-1).rxDed = 3200; // separate deductible for some drugs
add('uhc', 'UHC Gold Advantage', 'gold', row(1000, 9000, 'c10', 'c10', 'c40', 'c15', 'd500', 'c3', 'd65', 'd300'), simp('70ff7a0f-d609-4525-b57d-2909fcbb5531'));

// Prices paid by employer insurance in 2019, national: [median, 90th percentile].
// lab = doctor's office or independent lab, hosp = hospital outpatient. Source: HCCI.
// tube: the cap colour or container usually used to collect the sample.
const TESTS = [
  { id: 'lipid', code: '80061', tube: 'gold', screen: 1, lab: [10.58, 22.55], hosp: [38.29, 120.58] },
  { id: 'cmp', code: '80053', tube: 'gold', not: 'bmp', lab: [8.85, 19.56], hosp: [47.13, 214.20] },
  { id: 'cbc', code: '85025', tube: 'lavender', lab: [7.12, 14.39], hosp: [31.89, 98.10] },
  { id: 'a1c', code: '83036', tube: 'lavender', screen: 1, lab: [8.34, 17.09], hosp: [32.11, 88.47] },
  { id: 'tsh', code: '84443', tube: 'gold', lab: [14.13, 28.50], hosp: [49.06, 129.19] },
  { id: 'vitd', code: '82306', tube: 'gold', lab: [24.81, 43.86], hosp: [72.32, 179.51] },
  { id: 'bmp', code: '80048', tube: 'gold', not: 'cmp', lab: [7.75, 17.08], hosp: [38.84, 149.11] },
  { id: 'ft4', code: '84439', tube: 'gold', lab: [7.55, 13.64], hosp: [30.95, 102.73] },
  { id: 'ua', code: '81003', tube: 'cup', not: 'uam', lab: [2.37, 4.77], hosp: [13.58, 57.55] },
  { id: 'uam', code: '81001', tube: 'cup', not: 'ua', lab: [2.72, 5.83], hosp: [21.39, 77.15] },
  { id: 'ucx', code: '87086', tube: 'cup', lab: [6.77, 12.10], hosp: [30.93, 96.46] },
  { id: 'strep', code: '87880', tube: 'swab', lab: [14.55, 24.39], hosp: [45.89, 113.39] },
];
// Rates an insurer has published for its own Washington plans. A test a lab has no rate for is left out.
// Coordinated Care (Ambetter): in-network file dated 2026-12-02. Same rates in its Cascade and Cascade Select networks.
// LifeWise: in-network files W00041 and W00042 dated 2026-12-21. Same rates in both networks.
const PUBLISHED = {
  ambetter: {
    source: 'https://www.centene.com/price-transparency/machine-readable-files',
    labs: {
      Labcorp: { lipid: 9.30, cmp: 7.34, cbc: 5.39, a1c: 6.74, tsh: 11.67, vitd: 20.56, bmp: 5.88, ft4: 6.26, ua: 1.56, uam: 2.20, ucx: 5.61, strep: 10.33 },
      Quest: { lipid: 8.21, cmp: 6.47, cbc: 4.76, a1c: 5.95, tsh: 10.30, vitd: 18.14, bmp: 5.19, ft4: 5.53, ua: 1.38, uam: 1.94, ucx: 4.95 },
    },
  },
  lifewise: {
    source: 'https://www.lifewise.com/transparency/',
    labs: {
      Labcorp: { lipid: 14.96, cmp: 9.53, cbc: 8.68, a1c: 10.84, tsh: 18.70, vitd: 33.07, bmp: 7.13, ft4: 9.77, ua: 2.51, uam: 3.54, ucx: 9.02, strep: 13.39 },
      Quest: { lipid: 10.58, cmp: 8.34, cbc: 6.14, a1c: 7.67, tsh: 13.27, vitd: 23.38, bmp: 6.68, ft4: 7.13, ua: 1.78, uam: 2.50, ucx: 6.38, strep: 13.06 },
    },
  },
};
const PRESETS = { checkup: ['lipid', 'cmp', 'cbc', 'a1c'], diabetes: ['a1c', 'bmp', 'lipid'], thyroid: ['tsh', 'ft4'], uti: ['uam', 'ucx'] };

if (typeof module !== 'undefined') module.exports = { PLANS, TESTS, PRESETS, PUBLISHED, SILVER_CSR, CASCADE, INSURERS };
