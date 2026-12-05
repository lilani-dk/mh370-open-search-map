// Builds wspr/wspr.json for the "WSPR, tested" page from the blind test's own output (the sibling repo
// ../wspr-test = github.com/lilani-dk/wspr-aircraft-blind-test). Every number on the page comes from here; nothing is typed by hand.
//   node tools/wspr-page.js [path to wspr-test]
// Reads results/*.json (the analyser's unedited output), results/qtr901-track.json, data/qtr901/audit-full.json and, for the
// worked example's station positions only, data/qtr901/spots.tsv (the WSPR spots of 1 November 2022, kept locally, not in git).
// The authors' own table columns (their deviation, proximity, phase) are not copied: only which links they marked "present".
const fs = require('fs'), path = require('path'), readline = require('readline');
const ROOT = path.join(__dirname, '..');
const W = path.resolve(process.argv[2] || path.join(ROOT, '..', 'wspr-test'));
const J = f => JSON.parse(fs.readFileSync(path.join(W, f), 'utf8'));
const r4 = x => Math.round(x * 1e4) / 1e4;

// ---------- 1. every test, for the forest plot ----------
const ci = o => o.ci95 || o.ci;
const row = (group, label, n, o, note) => ({ group, label, n, auc: r4(o.auc), lo: r4(ci(o)[0]), hi: r4(ci(o)[1]), ...(note ? { note } : {}) });
const prim = J('results/primary-777-d5-S1.json'), nul = J('results/null-777-d5-S1.json');
const tests = [];
tests.push(row('main', 'Main test: 777 crossings, signal strength (primary)', prim.all.crossings, prim.all));
tests.push(row('check', 'Check: the same with plane times moved 3 hours (fake crossings)', nul.all.crossings, nul.all));
for (const [k, lab] of [['path_under_1000km', 'Paths under 1,000 km'], ['path_1000_3000km', 'Paths 1,000-3,000 km'], ['path_over_3000km', 'Paths over 3,000 km (like the MH370 paths)'],
  ['near_ends_10pct', 'Crossings near a path end'], ['middle_80pct', 'Crossings in the middle of a path']]) tests.push(row('main', lab, prim[k].crossings, prim[k]));
for (const [f, lab] of [['sec-777-d5-S2', 'Frequency drift instead of signal strength'], ['sec-777-d5-S1ge2', 'Only jumps of 2 dB or more'], ['sec-777-d5-S1ge3', 'Only jumps of 3 dB or more'],
  ['sec-777-d5-S2ge1', 'Only drift jumps of 1 Hz/min or more'], ['sec-777-d5-any', 'Either kind of jump'], ['sec-wide-d5-S1', 'All widebody aircraft, not only 777s'],
  ['sec-777-d2-S1', 'Crossings within 2 km of the path'], ['sec-777-d10-S1', 'Crossings within 10 km of the path']]) { const j = J(`results/${f}.json`); tests.push(row('main', lab, j.all.crossings, j.all)); }
const s14 = J('results/2014-stations-777-d5-S1.json'), s14d = J('results/2014-stations-777-d5-S2.json'), s14n = J('results/2014-stations-null-777-d5-S1.json'), p14 = J('results/2014-pairs-777-d5-S1.json');
tests.push(row('y2014', 'Stations on the air on the MH370 nights (primary)', s14.all.crossings, s14.all));
tests.push(row('y2014', 'The same stations, drift', s14d.all.crossings, s14d.all));
tests.push(row('y2014', 'The exact paths of the MH370 nights', p14.all.crossings, p14.all));
tests.push(row('check', 'Check: 2014 stations with fake crossings', s14n.all.crossings, s14n.all));
const q = J('results/qtr901-test.json');
tests.push(row('qtr', 'QTR901, the authors\' showcase flight (primary)', q.primary.n, q.primary));
for (const s of q.secondary) if (s.n > 1) tests.push(row('qtr', 'QTR901: ' + s.name.replace(/^D = 1 nmi$/, 'crossings within 1 nmi').replace(/^the authors' 23 slots.*/, 'the authors\' own 23 slots').replace(/^all links.*/, 'all links, looser rules').replace(/^drift.*/, 'drift instead of signal strength').replace(/\(before 16:00\)/, 'from Perth (before 16:00)').replace(/^Sri Lanka - Arabian Sea \(after 21:00\)/, 'Sri Lanka to the Arabian Sea (after 21:00)'), s.n, { auc: s.auc, ci95: s.ci95 }));
tests.push(row('check', 'Check: QTR901 decoy at 180 degrees against the others', q.primary.null_check_180.n, q.primary.null_check_180));
// positive controls: a fake effect added on purpose, to show the test can see one. The pilot-day numbers are in PROTOCOL.md
// section 11 (v1.1, the pilot day's output is not kept); the QTR901 practice runs (8 Nov 2022, same flight) are data/qtr901-practice/out-inject*.json.
tests.push({ group: 'control', label: 'Fake effect: +1 dB on 20% of crossings (pilot day)', n: null, auc: 0.5043, lo: 0.5027, hi: 0.5056, note: 'PROTOCOL.md section 11' });
tests.push({ group: 'control', label: 'Fake effect: +3 dB on 30% of crossings (pilot day)', n: null, auc: 0.537, lo: 0.535, hi: 0.539, note: 'PROTOCOL.md section 11' });
for (const f of ['out-inject.json', 'out-inject3.json']) { const j = J('data/qtr901-practice/' + f);
  tests.push(row('control', `Fake effect on QTR901 practice day: +${j.injected.dB} dB on half the crossings`, j.primary.n, j.primary, 'data/qtr901-practice/' + f)); }

// bands of the main test (30+ crossings), for the small multiples
const bands = Object.entries(prim.bands).filter(([, b]) => b.crossings >= 30).map(([k, b]) => ({ band: +k, n: b.crossings, auc: r4(b.auc), lo: r4(b.ci95[0]), hi: r4(b.ci95[1]) })).sort((a, b) => a.band - b.band);

// ---------- 2. the QTR901 worked example ----------
const track = J('results/qtr901-track.json');
const fixes = track.fixes.map(f => [f.t, +f.lat.toFixed(4), +f.lon.toFixed(4), f.alt]);
const audit = JSON.parse(fs.readFileSync(path.join(W, 'data/qtr901/audit-full.json'), 'utf8'));
const NMI2 = 3.704;
const primaryKeep = c => c.truth === 'dense' && c.loc6 && c.end_km >= 100 && c.d_km <= NMI2 && c.dev !== null;
const primSlots = {}; for (const c of q.real_crossings.filter(primaryKeep)) (primSlots[c.slot] ??= []).push(c);
// candidate slots: dense truth, at least one link the authors marked "aircraft present" (< 1 nmi), at least one scored crossing
const presentBySlot = {}; for (const r of audit.rows) if (r.present1 && r.truth === 'dense') (presentBySlot[r.time] ??= []).push(r);
const cands = Object.keys(presentBySlot).filter(s => primSlots[s]).sort();
// drawn, not chosen: mulberry32, seed 901 (the flight number), one draw
function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const SEED = 901, slot = cands[Math.floor(mulberry32(SEED)() * cands.length)];
const [hh, mm] = slot.split(':').map(Number), t0 = hh * 3600 + mm * 60, tMid = t0 + 55;
function posAt(t) { for (let i = 1; i < fixes.length; i++) if (fixes[i][0] >= t) { const a = fixes[i - 1], b = fixes[i], f = (t - a[0]) / ((b[0] - a[0]) || 1); return [+(a[1] + (b[1] - a[1]) * f).toFixed(4), +(a[2] + (b[2] - a[2]) * f).toFixed(4), Math.round(a[3] + (b[3] - a[3]) * f)]; } return null; }
const plane = posAt(tMid);

// station positions for the slot's links, from the spots themselves (locator centres)
const BANDN = { '-1': '0.136', 0: '0.474', 1: '1.8', 3: '3.5', 5: '5.3', 7: '7.0', 10: '10.1', 13: '13.6', 14: '14.0', 18: '18.1', 21: '21.0', 24: '24.9', 28: '28.1', 50: '50.3', 144: '144.5' };
async function stations() {
  const want = new Set(); for (const r of presentBySlot[slot]) { want.add(r.tx); want.add(r.rx); } for (const c of primSlots[slot]) { const [tx, rx] = c.link.split('|'); want.add(tx); want.add(rx); }
  const st = {}, stamp = `2022-11-01 ${slot}:00`;
  const rl = readline.createInterface({ input: fs.createReadStream(path.join(W, 'data/qtr901/spots.tsv')) });
  for await (const l of rl) { if (!l.startsWith(stamp)) continue; const c = l.split('\t');
    if (want.has(c[3]) && !st[c[3]]) st[c[3]] = { loc: c[4], lat: +c[5], lon: +c[6] }; if (want.has(c[7]) && !st[c[7]]) st[c[7]] = { loc: c[8], lat: +c[9], lon: +c[10] }; }
  // a station not heard in this exact slot: take its first appearance that day
  const missing = [...want].filter(k => !st[k]);
  if (missing.length) { const rl2 = readline.createInterface({ input: fs.createReadStream(path.join(W, 'data/qtr901/spots.tsv')) });
    for await (const l of rl2) { const c = l.split('\t'); for (const [i, j] of [[3, 4], [7, 8]]) if (missing.includes(c[i]) && !st[c[i]]) st[c[i]] = { loc: c[j], lat: +c[j + 1], lon: +c[j + 2] }; if (missing.every(k => st[k])) break; } }
  return st;
}
const present = presentBySlot[slot].map(r => ({ tx: r.tx, rx: r.rx, cls: r.class, short_km: r.short_km, long_km: r.long_km, ends_km: r.ends_km,
  // our score for that link in the slot (their measure, our computation), per band heard
  bands: (r.bands || []).map(b => ({ band: b.band, mhz: BANDN[b.band] || String(b.band), snr: b.snr, dev: b.dev })) }));
const crossings = primSlots[slot].map(c => { const [tx, rx, band] = c.link.split('|'); return { tx, rx, band: +band, mhz: BANDN[band] || band, d_km: c.d_km, arc: c.arc, snr: c.snr, dev: c.dev, anomalous: Math.abs(c.dev) >= 0.75 }; })
  .sort((a, b) => Math.abs(b.dev) - Math.abs(a.dev));

(async () => {
  const st = await stations();
  const out = {
    built: new Date().toISOString().slice(0, 10), source: 'github.com/lilani-dk/wspr-aircraft-blind-test (results/*.json, data/qtr901)',
    decision_rule: { support_if_lo_above: 0.52, not_supported_if_hi_below: 0.53, claimed: [0.59, 0.60], qtr_claimed: 0.58, qtr_ruled_out_if_hi_below: 0.57 },
    tests, bands,
    main: { crossings: prim.all.crossings, links: prim.all.links, days: 8, null: nul.all, positive_control: { inject: '+1 dB on 20% of crossings', auc: 0.5043, ci95: [0.5027, 0.5056], inject3: '+3 dB on 30%', auc3: 0.537, ci3: [0.535, 0.539] } },
    qtr: {
      flight: track.flight, call: track.call, reg: track.reg, type: track.type, date: track.date, track_source: track.source, route: track.route,
      fixes, spots: q.spots, links: q.links, slots: q.slots, primary: q.primary, detections: q.detections, decision: q.decision,
      audit: audit.rows ? { present_by_class: J('results/qtr901-audit.json').summary.present_lt1nmi_by_class, true_crossings_not_in_table: J('results/qtr901-audit.json').summary.true_crossings_not_in_table } : null,
      example: { slot, seed: SEED, candidates: cands, plane: { lat: plane[0], lon: plane[1], alt_ft: plane[2], t: tMid }, present, crossings, stations: st,
        anomalous: crossings.filter(c => c.anomalous).length },
    },
  };
  fs.mkdirSync(path.join(ROOT, 'wspr'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'wspr', 'wspr.json'), JSON.stringify(out));
  console.log('slot', slot, 'of', cands.length, 'candidates; present', present.length, 'crossings', crossings.length, 'anomalous', out.qtr.example.anomalous, 'stations', Object.keys(st).length, 'tests', tests.length);
})();
