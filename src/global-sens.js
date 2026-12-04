// Global sensitivity of the combined model (src/combined.js): every uncertain assumption is drawn at once, many times,
// instead of one at a time. For each draw it records the numbers that decide where to search (the share of what is left
// inside suggestions A and B, inside the part of Ocean Infinity's zone not yet worked, north against south along the arc,
// near against far from the arc, and P(missed by every search)), and then ranks the assumptions by how much of the spread
// in each number they explain (first-order Sobol index, estimated by binning; a dummy input that the model never reads
// gives the noise floor).
//   node src/combined.js --global=600            -> sources/global-sensitivity.json, data/global-mean.f32 (mean posterior)
// The default model run and its files are not changed by this mode.
'use strict';
const fs = require('fs'), path = require('path');
const { rasterise } = require('./raster');
const ROOT = path.join(__dirname, '..');

// What is drawn, and why each range. Every range is an assumption, stated so it can be argued with.
const PARAMS = [
  { k: 'w_unpiloted', kind: 'u', lo: 0.5, hi: 1, set: (c, v) => (c.end_of_flight.w_unpiloted = v),
    why: 'Weight of an end with nobody flying. ATSB 2017 p.101: the final BFOs "ruled out a controlled unpowered glide"; glide supporters disagree; no published probability. 0.5-1 brackets both camps.' },
  { k: 'narrow_unpiloted', kind: 'u', lo: 0, hi: 1, set: (c, v) => (c.end_of_flight.mix_fpr = v),
    why: 'How wide the no-pilot spread is: a mix of the DSTG kernel (15 NM disc + 30 NM tail, Davey et al. 2016 p.95) and the narrow First Principles Review kernel (sd 9.7 NM, 99% within 25 NM). 0 = DSTG, 1 = narrow.' },
  { k: 'piloted_kernel', kind: 'c', opts: ['ahead100', 'any100', 'any140'], set: (c, v) => (c.end_of_flight.piloted = v),
    why: 'If someone flew to the end: a glide straight on (ahead100), or in any direction up to 100 NM (ATSB 2015) or 140 NM (Ulich et al. 2020).' },
  { k: 'route_prior', kind: 'c', opts: ['manoeuvre_bic', 'route_only'], set: (c, v) => (c.along_arc.prior = v),
    why: 'My route fit with or without a late manoeuvre (sources/flight-manoeuvre.md). The published estimates are a different model, compared in sources/reconcile.md, not drawn here.' },
  { k: 'drift_beta', kind: 'u', lo: 0, hi: 1, set: (c, v) => { c.factors.drift.on = v > 0; c.factors.drift.beta = v; },
    why: 'How much the debris drift fit counts: 0 = not at all, 1 = as fitted. The finds share the same currents and the model errs by ~600 km after 6 months, so less than 1 is defensible; nobody can say how much less.' },
  { k: 'aerial_pod', kind: 'c', opts: ['off', 0.25, 0.5, 0.75], set: (c, v) => { c.factors.aerial.on = v !== 'off'; if (v !== 'off') c.factors.aerial.pod = v; },
    why: 'Chance the 2014 aircraft crews would have spotted floating debris inside a day\'s area (only these values were computed in sources/aerial-2014.json).' },
  { k: 'french_q', kind: 'u', lo: 0, hi: 0.8, set: (c, v) => { c.factors.french.on = v > 0; c.factors.french.if_debris = v; },
    why: 'Chance the 12 "probably man-made" Pleiades objects of 23 March 2014 were debris. Never confirmed; 0-0.8.' },
  { k: 'radar_q', kind: 'u', lo: 0, hi: 0.5, set: (c, v) => { c.factors.radar.on = v > 0; c.factors.radar.if_debris = v; },
    why: 'Chance the French COSMO-SkyMed radar detection (~21 March, published only as a box) was debris; 0-0.5 because only a box was released.' },
  { k: 'barnacle', kind: 'c', opts: [true, false], set: (c, v) => (c.factors.barnacle.on = v), why: 'The weak flaperon barnacle factor on or off.' },
  { k: 'sound', kind: 'c', opts: [true, false], set: (c, v) => (c.factors.sound.on = v), why: 'The weak Perth Canyon silence factor on or off.' },
  { k: 'pod_2014_17', kind: 'u', lo: 0.85, hi: 0.99, set: (c, v) => (c.searches.atsb.pod = v), why: 'Detection rate of the 2014-17 sonar search on ordinary seabed. First Principles Review p.13: ">95%"; 0.85-0.99.' },
  { k: 'pod_steep', kind: 'u', lo: 0.5, hi: 0.9, set: (c, v) => (c.searches.atsb.pod_lpd = v), why: 'Detection rate on the 2,510 km2 the ATSB rated lower (complex seabed rated 50-90%, ATSB 2017).' },
  { k: 'pod_far_band', kind: 'u', lo: 0, hi: 0.95, set: (c, v) => (c.searches.far_band.pod = v), why: 'Detection rate in the outermost 100 m of a deep-tow line, imaged but probably not assessed (ATSB 2017 pp.55, 61, 90).' },
  { k: 'pod_oi2018', kind: 'u', lo: 0.5, hi: 0.95, set: (c, v) => (c.searches.oi2018.pod = v), why: 'Detection rate of Ocean Infinity 2018. No coverage data published.' },
  { k: 'pod_oi2025', kind: 'u', lo: 0.5, hi: 0.95, set: (c, v) => (c.searches.oi2025.pod = v), why: 'Detection rate inside the 2025-26 AIS footprint (itself an approximation of where they searched).' },
  { k: 'dummy', kind: 'u', lo: 0, hi: 1, set: () => {}, why: 'Read by nothing. Its index is the noise floor of the estimate: an input whose index is not clearly above it does not matter.' },
];

const OUTPUTS = {
  share_A: 'Share of what is left inside suggestion A',
  share_B: 'Share of what is left inside suggestion B',
  share_oi_left: 'Share inside the Ocean Infinity zone as described, minus its 2025-26 AIS footprint (what the 2026-27 season can still search)',
  north_of_33: 'Share at arc latitude north of 33 S',
  lat_33_36_5: 'Share at arc latitude 33-36.5 S',
  lat_36_5_39_5: 'Share at arc latitude 36.5-39.5 S',
  south_of_39_5: 'Share at arc latitude south of 39.5 S',
  within_25nm: 'Share within 25 NM of the 7th arc',
  missed: 'P(missed by every search): the chance the aircraft is still where the searches did not find it, given the model',
};

function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

module.exports = function globalSens(M) {
  const { run, COV, CFG0, merge, N, W, H, N0, W0, S0, E0, STEP, Lc, Dc, NMKM, flag } = M;
  const n = parseInt((flag('--global').split('=')[1]) || '600', 10), seed = 20261203, rnd = mulberry32(seed);
  // --eof-evidence: the end of flight from sources/end-of-flight.json (src/end-of-flight.js) instead of the wide ranges:
  // w drawn from the evidence-weighted distribution, the no-pilot spread mostly narrow (First Principles Review 2016)
  const EOF = !!flag('--eof-evidence'), PR = PARAMS.map(p => ({ ...p }));
  if (EOF) { const { sampleW } = require('./end-of-flight');
    Object.assign(PR.find(p => p.k === 'w_unpiloted'), { kind: 's', draw: () => sampleW(rnd), why: 'Drawn from the evidence weighing of src/end-of-flight.js (median 0.96, 5-95 % 0.81-0.99).' });
    Object.assign(PR.find(p => p.k === 'narrow_unpiloted'), { lo: 0.7, hi: 1, why: 'Mostly the narrow kernel: the First Principles Review (2016) put 99 % of the DSTG results within 25 NM after the flap, BFO and simulation evidence; 0.7-1 keeps some of the wider DSTG kernel.' }); }
  const box = [W0, S0, E0, N0], L = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'layers', f), 'utf8'));
  const polys = (fc, pred) => fc.features.filter(f => /Polygon/.test(f.geometry.type) && (!pred || pred(f.properties))).map(f => f.geometry);
  const mask = g => { const r = rasterise(g, box, STEP); if (r.W !== W || r.H !== H) throw new Error('mask grid'); return r.grid; };
  const mA = mask(polys(L('our-suggestion.geojson'), p => p.kind === 'suggestion-area')), mB = mask(polys(L('our-suggestion-b.geojson'), p => /area/.test(p.kind || '')));
  const zone = mask(polys(L('oi-2025-zone.geojson'))), ship = mask(polys(L('oi-2025-ship.geojson')));
  const mOI = new Uint8Array(N); for (let i = 0; i < N; i++) mOI[i] = zone[i] && !ship[i] ? 1 : 0;
  const count = m => m.reduce((a, b) => a + b, 0);
  console.log('masks: A', count(mA), 'B', count(mB), 'OI left', count(mOI), 'cells');
  if (!count(mA) || !count(mB) || !count(mOI)) throw new Error('an empty mask');

  const draws = [], mean = new Float64Array(N), t0 = Date.now();
  const measure = (R, addMean) => { const y = { share_A: 0, share_B: 0, share_oi_left: 0, north_of_33: 0, lat_33_36_5: 0, lat_36_5_39_5: 0, south_of_39_5: 0, within_25nm: 0, missed: R.missed };
    for (let i = 0; i < N; i++) { const v = R.post[i]; if (!v) continue; if (addMean) mean[i] += v / n;
      if (mA[i]) y.share_A += v; if (mB[i]) y.share_B += v; if (mOI[i]) y.share_oi_left += v;
      const l = Lc[i]; if (l > -33) y.north_of_33 += v; else if (l > -36.5) y.lat_33_36_5 += v; else if (l > -39.5) y.lat_36_5_39_5 += v; else y.south_of_39_5 += v;
      if (Math.abs(Dc[i]) / NMKM <= 25) y.within_25nm += v; }
    return y; };
  const def = measure(run(CFG0, COV), false);
  console.log('default model (check: A 2.0%, B 8.7% in sources/suggestion.md):', JSON.stringify(Object.fromEntries(Object.entries(def).map(([k, v]) => [k, +v.toFixed(4)]))));
  for (let d = 0; d < n; d++) {
    const cfg = merge(CFG0, {}), x = {};
    for (const p of PR) { const v = p.kind === 's' ? p.draw() : p.kind === 'u' ? p.lo + (p.hi - p.lo) * rnd() : p.opts[Math.floor(rnd() * p.opts.length)]; x[p.k] = v; p.set(cfg, v); }
    const y = measure(run(cfg, COV), true);
    draws.push({ x, y });
    if ((d + 1) % 25 === 0) console.log(`${d + 1}/${n} draws, ${((Date.now() - t0) / 1000 / (d + 1)).toFixed(1)} s each`);
  }

  // first-order index by binning: Var(E[Y|X]) / Var(Y); continuous inputs in 10 equal-count bins
  const varOf = a => { const m = a.reduce((s, v) => s + v, 0) / a.length; return a.reduce((s, v) => s + (v - m) ** 2, 0) / a.length; };
  const firstOrder = (p, ys) => {
    const groups = new Map();
    if (p.kind === 'c') draws.forEach((d, j) => { const g = String(d.x[p.k]); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(ys[j]); });
    else { const idx = draws.map((d, j) => [d.x[p.k], j]).sort((a, b) => a[0] - b[0]), B = 10; idx.forEach(([, j], r) => { const g = Math.floor(r * B / idx.length); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(ys[j]); }); }
    const m = ys.reduce((s, v) => s + v, 0) / ys.length; let v = 0; for (const g of groups.values()) { const gm = g.reduce((s, q) => s + q, 0) / g.length; v += g.length * (gm - m) ** 2; }
    const means = p.kind === 'c' ? Object.fromEntries([...groups].map(([k, g]) => [k, +(g.reduce((s, q) => s + q, 0) / g.length).toFixed(4)])) : null;
    return { S1: v / ys.length / varOf(ys), means };
  };
  const rankCorr = (xs, ys) => { const rk = a => { const o = a.map((v, i) => [v, i]).sort((p, q) => p[0] - q[0]), r = new Array(a.length); o.forEach(([, i], k) => (r[i] = k)); return r; };
    const rx = rk(xs), ry = rk(ys), mx = (xs.length - 1) / 2; let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < xs.length; i++) { sxy += (rx[i] - mx) * (ry[i] - mx); sxx += (rx[i] - mx) ** 2; syy += (ry[i] - mx) ** 2; } return sxy / Math.sqrt(sxx * syy); };
  const q = (a, p) => { const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
  const out = { meta: { built: new Date().toISOString().slice(0, 10), script: 'src/global-sens.js (node src/combined.js --global=N)', draws: n, seed, seconds: Math.round((Date.now() - t0) / 1000),
      method: 'All inputs drawn independently from the ranges below (uniform; categories equally likely). First-order index S1 = Var(E[Y|X]) / Var(Y), estimated with 10 equal-count bins (categories as groups). The dummy input gives the noise floor. Spearman rho gives the direction.' },
    params: PR.map(p => ({ key: p.k, range: p.kind === 'u' ? [p.lo, p.hi] : p.kind === 's' ? 'sampled' : p.opts, why: p.why })), outputs: {}, end_of_flight: EOF ? 'evidence (src/end-of-flight.js)' : 'wide ranges' };
  for (const [ok, label] of Object.entries(OUTPUTS)) {
    const ys = draws.map(d => d.y[ok]);
    const ranking = PR.map(p => { const f = firstOrder(p, ys); return { key: p.k, S1: +f.S1.toFixed(3), rho: p.kind !== 'c' ? +rankCorr(draws.map(d => d.x[p.k]), ys).toFixed(2) : null, means_by_option: f.means }; }).sort((a, b) => b.S1 - a.S1);
    out.outputs[ok] = { label, mean: +(ys.reduce((s, v) => s + v, 0) / n).toFixed(4), p05: +q(ys, 0.05).toFixed(4), median: +q(ys, 0.5).toFixed(4), p95: +q(ys, 0.95).toFixed(4),
      noise_floor_S1: ranking.find(r => r.key === 'dummy').S1, sum_S1_above_floor: +ranking.filter(r => r.key !== 'dummy').reduce((s, r) => s + r.S1, 0).toFixed(2), ranking };
  }
  const BA = draws.filter(d => d.y.share_B > d.y.share_A).length;
  out.default_model = Object.fromEntries(Object.entries(def).map(([k, v]) => [k, +v.toFixed(4)]));
  out.decision = { B_holds_more_than_A_in: `${BA} of ${n} draws`, south_36_5_beats_33_36_5_in: `${draws.filter(d => d.y.lat_36_5_39_5 + d.y.south_of_39_5 > d.y.lat_33_36_5 + d.y.north_of_33).length} of ${n} draws` };
  out.draws = draws.map(d => ({ x: d.x, y: Object.fromEntries(Object.entries(d.y).map(([k, v]) => [k, +v.toFixed(5)])) }));
  fs.writeFileSync(path.join(ROOT, 'sources', EOF ? 'global-sensitivity-eof.json' : 'global-sensitivity.json'), JSON.stringify(out, null, 1) + '\n');
  fs.mkdirSync(path.join(ROOT, 'data'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'data', EOF ? 'global-mean-eof.f32' : 'global-mean.f32'), Buffer.from(Float32Array.from(mean).buffer));
  for (const [ok, o] of Object.entries(out.outputs)) console.log(ok.padEnd(14), `mean ${o.mean} [${o.p05}-${o.p95}]`, 'top:', o.ranking.slice(0, 4).map(r => `${r.key} ${r.S1}`).join(', '), '| floor', o.noise_floor_S1);
  console.log(JSON.stringify(out.decision));
};
