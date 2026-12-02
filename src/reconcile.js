// Why do the two models disagree about my suggestion area? A ladder of combined-model runs (src/combined.js), from a
// set-up that matches "What's left" (src/residual.js: published estimates, no evidence factors) to the combined default,
// switching on one ingredient per step. For each step: the share of what is left inside my suggestion area and inside
// the Ocean Infinity zone as described, the share by arc latitude, and the best window.
//   node src/reconcile.js   -> sources/reconcile.json   (about 6 minutes; restores sources/combined.json afterwards)
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { rasterise } = require('./raster');
const ROOT = path.join(__dirname, '..'), P = f => path.join(ROOT, f), J = f => JSON.parse(fs.readFileSync(P(f), 'utf8'));
const OFF = { drift: { on: false }, aerial: { on: false }, french: { on: false }, barnacle: { on: false }, sound: { on: false } };
const STEPS = [
  ['s0', 'As "What\'s left": published estimates (2-D), no evidence, no far-range band', { along_arc: { prior: 'published_2d' }, factors: OFF, searches: { far_band: { on: false } } }],
  ['s1', '+ far-range sonar band (lower detection at the swath edge)', { along_arc: { prior: 'published_2d' }, factors: OFF }],
  ['s2', '+ my end-of-flight kernels (published estimates along the arc only)', { along_arc: { prior: 'published_marginal' }, factors: OFF }],
  ['s3', '+ my route fit instead of the published estimates', { factors: OFF }],
  ['s4', '+ drift', { factors: { ...OFF, drift: { on: true } } }],
  ['s5', '+ 2014 aerial search', { factors: { ...OFF, drift: { on: true }, aerial: { on: true } } }],
  ['s6', '+ French Pleiades objects', { factors: { ...OFF, drift: { on: true }, aerial: { on: true }, french: { on: true } } }],
  ['s7', '+ barnacle and sound (= the combined default)', {}],
];
const BANDS = [[-30, -33], [-33, -36], [-36, -39], [-39, -41.5]];
const before = fs.readFileSync(P('sources/combined.json'));
// src/combined.js is hashed into the dated forecast, so it is not edited: a temporary copy gets one guard so the lead
// descriptions also work with the published 2-D prior (they ask for the route prior's no-pilot share, not used here)
const TMP = P('src/.combined-reconcile.tmp.js');
const src = fs.readFileSync(P('src/combined.js'), 'utf8'), guard = 'const U = priorGrid(CFG0.end_of_flight.unpiloted, CFG0.along_arc)';
if (!src.includes(guard)) throw new Error('combined.js changed: guard not found');
fs.writeFileSync(TMP, src.replace(guard, "const U = CFG0.along_arc.prior === 'published_2d' ? new Float64Array(N) : priorGrid(CFG0.end_of_flight.unpiloted, CFG0.along_arc)"));
const out = [];
try {
  for (const [id, label, patch] of STEPS) {
    const dir = P('data/reconcile/' + id), cfg = P('data/reconcile/' + id + '.json'); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(cfg, JSON.stringify(patch));
    execFileSync(process.execPath, ['--max-old-space-size=8000', TMP, cfg, '--no-sens', '--dump=' + dir, '--fig=' + P('data/reconcile/fig')], { stdio: 'ignore' });
    const C = J('sources/combined.json'), M = JSON.parse(fs.readFileSync(path.join(dir, 'combined-post.json'), 'utf8')), post = new Float32Array(fs.readFileSync(path.join(dir, 'combined-post.f32')).buffer.slice(0));
    const box = [M.W0, M.N0 - M.H * M.STEP, M.W0 + M.W * M.STEP, M.N0];
    const mask = f => rasterise(J(f).features.filter(x => /Polygon/.test(x.geometry.type)).map(x => x.geometry), box, M.STEP).grid;
    const sug = mask('layers/our-suggestion.geojson'), zone = mask('layers/oi-2025-zone.geojson');
    let tot = 0, s = 0, z = 0; for (let i = 0; i < post.length; i++) { tot += post[i]; if (sug[i]) s += post[i]; if (zone[i]) z += post[i]; }
    const along = C.result.along_arc.posterior, edges = C.result.along_arc.lat_bin_north_edge;
    const band = ([a, b]) => edges.reduce((t, e, k) => t + (e <= a && e > b ? along[k] : 0), 0);
    out.push({ id, label, suggestion_share: +(s / tot).toFixed(4), zone_share: +(z / tot).toFixed(4), missed_by_all_searches: C.result.prob_missed_by_all_searches,
      bands: Object.fromEntries(BANDS.map(b => [`${-b[0]}-${-b[1]} S`, +band(b).toFixed(3)])), best_window: C.leads[0] && { lat: C.leads[0].centre.lat, lon: C.leads[0].centre.lon, share: C.leads[0].share_of_posterior } });
    console.log(id, JSON.stringify(out.at(-1)));
  }
} finally { fs.writeFileSync(P('sources/combined.json'), before); fs.rmSync(TMP, { force: true }); }
fs.writeFileSync(P('sources/reconcile.json'), JSON.stringify({ built: new Date().toISOString().slice(0, 10), script: 'src/reconcile.js', steps: out }, null, 1) + '\n');
