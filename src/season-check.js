// The 2026-27 season against the dated forecast (sources/forecast-2026-12.md), updated daily from AIS.
// It reads the forecast's posterior for the search region (sources/forecast-2026-12-region.f32, cut once from the
// combined model's grid with --make-grid; the forecast files themselves are never changed) and the 2026-27 ship
// footprint (layers/oi-2026-ship.geojson, src/gfw-track.js). It reports the share of the forecast's probability inside
// the footprint and the chance of a find so far at the forecast's detection rate, writes sources/season-2026.json and
// puts the numbers in the footprint's popup.
//   node src/season-check.js --make-grid   (once, needs data/forecast from `node src/combined.js --dump=data/forecast`)
//   node src/season-check.js               (daily, .github/workflows/ship-track.yml)
'use strict';
const fs = require('fs'), path = require('path');
const { rasterise } = require('./raster');
const ROOT = path.join(__dirname, '..'), P = f => path.join(ROOT, f);
const REGION = { west: 88, east: 100, south: -40, north: -30 };   // as src/gfw-track.js
const GRID_F = P('sources/forecast-2026-12-region.f32'), GRID_J = P('sources/forecast-2026-12-region.json');

const EOF_F = P('sources/season-eof-region.f32'), EOF_J = P('sources/season-eof-region.json');   // second model: evidence-based end of flight (sources/end-of-flight.md)
if (process.argv.includes('--make-grid')) {
  const EOFM = process.argv.includes('--model=eof'), dir = EOFM ? 'data/forecast-eof' : 'data/forecast';
  const M = JSON.parse(fs.readFileSync(P(dir + '/combined-post.json'), 'utf8')), post = new Float32Array(fs.readFileSync(P(dir + '/combined-post.f32')).buffer.slice(0));
  let tot = 0; for (const v of post) tot += v;
  const r0 = Math.round((M.N0 - REGION.north) / M.STEP), c0 = Math.round((REGION.west - M.W0) / M.STEP);
  const W = Math.round((REGION.east - REGION.west) / M.STEP), H = Math.round((REGION.north - REGION.south) / M.STEP), out = new Float32Array(W * H);
  let inReg = 0; for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) { const v = post[(r0 + r) * M.W + c0 + c] / tot; out[r * W + c] = v; inReg += v; }
  fs.writeFileSync(EOFM ? EOF_F : GRID_F, Buffer.from(out.buffer));
  fs.writeFileSync(EOFM ? EOF_J : GRID_J, JSON.stringify({ what: EOFM ? 'The combined model with the evidence-based end of flight (sources/combined-eof-config.json, 3 December 2026), cut to the search region; each cell is its share of the whole posterior. A comparison model, not the forecast.' : 'The dated forecast\'s posterior (src/combined.js default, 2 December 2026), cut to the search region; each cell is its share of the whole posterior', box: [REGION.west, REGION.south, REGION.east, REGION.north], cell_deg: M.STEP, W, H, row0: 'north', share_in_region: +inReg.toFixed(6), from: EOFM ? 'data/forecast-eof/combined-post.f32 (node src/combined.js sources/combined-eof-config.json --out=data/combined-eof.json --no-sens --dump=data/forecast-eof)' : 'data/forecast/combined-post.f32 (node src/combined.js --dump=data/forecast)' }, null, 1) + '\n');
  console.log('region grid', W, 'x', H, 'holds', (100 * inReg).toFixed(2) + '% of the posterior');
  process.exit(0);
}

const G = JSON.parse(fs.readFileSync(GRID_J, 'utf8')), post = new Float32Array(fs.readFileSync(GRID_F).buffer.slice(0));
const F = JSON.parse(fs.readFileSync(P('sources/forecast-2026-12.json'), 'utf8')), POD = F.ocean_infinity_zone.sonar_pod_assumed;
const layer = JSON.parse(fs.readFileSync(P('layers/oi-2026-ship.geojson'), 'utf8'));
const foot = layer.features.find(f => f.properties.kind === 'ship-footprint');
let share = 0, km2 = 0;
if (foot) {
  const m = rasterise([foot.geometry], G.box, G.cell_deg).grid;
  for (let r = 0; r < G.H; r++) { const lat = G.box[3] - (r + 0.5) * G.cell_deg, a = (G.cell_deg * 111.195) ** 2 * Math.cos(lat * Math.PI / 180);
    for (let c = 0; c < G.W; c++) if (m[r * G.W + c]) { share += post[r * G.W + c]; km2 += a; } }
}
const pc = x => (100 * x).toFixed(1) + '%';
const out = { updated: new Date().toISOString().slice(0, 10), forecast: 'sources/forecast-2026-12.md',
  searched_so_far_km2: Math.round(km2), dates: foot ? foot.properties.dates : null,
  forecast_share_searched: +share.toFixed(4), chance_of_a_find_so_far: +(POD * share).toFixed(4), sonar_pod: POD,
  forecast_upper_bound_for_the_season: F.ocean_infinity_zone.p_found_this_season_upper_bound,
  plain: foot ? `So far the ships have worked about ${Math.round(km2).toLocaleString('en')} km². My forecast put ${pc(share)} of the remaining probability there, so the chance they have found the aircraft is about ${pc(POD * share)} (my forecast for the whole season: at most ${pc(F.ocean_infinity_zone.p_found_this_season_upper_bound)}).`
    : 'No search work seen in the AIS yet this season.' };
// Both models, and where the remaining probability moves as the ships clear ground: posterior p x (1 - POD x searched),
// renormalised over the whole posterior (cells are shares of the whole; outside the region nothing changes).
{
  const areas = { A: ['our-suggestion.geojson', 'suggestion-area'], B: ['our-suggestion-b.geojson', 'suggestion-combined-area'], oi_zone: ['oi-2025-zone.geojson', 'extent'] };
  const mask = {}; for (const [k, [file, kind]] of Object.entries(areas)) { const L = JSON.parse(fs.readFileSync(P('layers/' + file), 'utf8')); mask[k] = rasterise(L.features.filter(x => x.properties.kind === kind).map(x => x.geometry), G.box, G.cell_deg).grid; }
  const fm = foot ? rasterise([foot.geometry], G.box, G.cell_deg).grid : new Uint8Array(G.W * G.H);
  const models = {};
  for (const [name, gf] of [['forecast (default)', GRID_F], ['evidence-based end of flight', EOF_F]]) {
    if (!fs.existsSync(gf)) continue; const g = new Float32Array(fs.readFileSync(gf).buffer.slice(0));
    let inFoot = 0, removed = 0; const before = {}, after = {}; for (const k in mask) { before[k] = 0; after[k] = 0; }
    for (let i = 0; i < g.length; i++) { const v = g[i]; if (fm[i]) { inFoot += v; removed += POD * v; }
      for (const k in mask) if (mask[k][i]) { before[k] += v; after[k] += v * (1 - (fm[i] ? POD : 0)); } }
    const Z = 1 - removed;
    models[name] = { share_searched: +inFoot.toFixed(4), chance_of_a_find_so_far: +removed.toFixed(4),
      share_before: Object.fromEntries(Object.entries(before).map(([k, v]) => [k, +v.toFixed(4)])),
      share_after_update: Object.fromEntries(Object.entries(after).map(([k, v]) => [k, +(v / Z).toFixed(4)])) };
  }
  out.models = models; out.models_note = 'Shares of the whole remaining probability, counted inside the search region box 88-100 E, 30-40 S only (parts of A and B outside it are not counted). The evidence-based model is a comparison, not the forecast.';
}
fs.writeFileSync(P('sources/season-2026.json'), JSON.stringify(out, null, 1) + '\n');
if (foot) { foot.properties.forecast_check = out.plain; fs.writeFileSync(P('layers/oi-2026-ship.geojson'), JSON.stringify(layer) + '\n'); }
console.log(out.plain);
