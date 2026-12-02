// The second suggestion (owner's choice 2026-12-02, "show both, labelled"): where the combined model (sources/combined.md)
// would send a ship for one season. Rule: the best 7,428.54 km² of the combined model's remaining probability, the same
// size as the area left under the Ocean Infinity contract, picked on 0.1-degree blocks (about 100 km² each) so the result
// is a few searchable patches, not scattered cells. The first suggestion (src/suggestion.js) follows the published
// estimates; sources/reconcile.md explains why the two differ. This script never changes src/combined.js or the forecast.
//   node src/combined.js --dump=data/forecast  (once)   then   node src/suggestion-combined.js
//   -> layers/our-suggestion-b.geojson; also labels suggestion A in layers/our-suggestion.geojson (text only: A's shapes are
//      read by src/forecast.js, which is hashed into the dated forecast, so B lives in its own file)
'use strict';
const fs = require('fs'), path = require('path');
const { rasterise } = require('./raster'), { dp } = require('./simplify');
const ROOT = path.join(__dirname, '..'), P = f => path.join(ROOT, f), J = f => JSON.parse(fs.readFileSync(P(f), 'utf8'));
const KM2 = 7428.54, B = 5;   // block = 5 x 5 cells of 0.02 degrees
(async () => {
  const { contours } = await import('d3-contour'), { area } = await import('@turf/area');
  const M = J('data/forecast/combined-post.json'), post = new Float32Array(fs.readFileSync(P('data/forecast/combined-post.f32')).buffer.slice(0));
  const { W, H, N0, W0, STEP } = M, rad = Math.PI / 180, KY = 111.195;
  const LAT = r => N0 - (r + 0.5) * STEP, A = r => (STEP * KY) ** 2 * Math.cos(LAT(r) * rad);
  let tot = 0; for (const v of post) tot += v;
  // blocks
  const BW = Math.floor(W / B), BH = Math.floor(H / B), bp = new Float64Array(BW * BH), ba = new Float64Array(BW * BH);
  for (let r = 0; r < BH * B; r++) for (let c = 0; c < BW * B; c++) { const k = ((r / B) | 0) * BW + ((c / B) | 0); bp[k] += post[r * W + c]; ba[k] += A(r); }
  const order = [...bp.keys()].filter(k => bp[k] > 0).sort((a, b) => bp[b] / ba[b] - bp[a] / ba[a]);
  const pick = new Float64Array(BW * BH); let a = 0, p = 0;
  for (const k of order) { if (a >= KM2) break; pick[k] = 1; a += ba[k]; p += bp[k];
  }
  // arc latitude range of the picked blocks (the model's own per-cell arc latitude)
  let aMin = 0, aMax = -90; for (let r = 0; r < BH * B; r++) for (let c = 0; c < BW * B; c++) if (pick[((r / B) | 0) * BW + ((c / B) | 0)]) { const L = M.arc_lat_cell[r * W + c]; if (L == null) continue; aMin = Math.min(aMin, L); aMax = Math.max(aMax, L); }
  // polygons
  const S = B * STEP, toLL = ([x, y]) => [+(W0 + x * S).toFixed(3), +(N0 - y * S).toFixed(3)];
  const mp = contours().size([BW, BH]).thresholds([0.5])(pick)[0];
  const geom = { type: 'MultiPolygon', coordinates: mp.coordinates.map(q => q.map(rg => dp(rg, 0.3).map(toLL)).filter(rg => rg.length >= 4)).filter(q => q.length) };
  // overlaps with earlier searches
  const box = [W0, N0 - BH * S, W0 + BW * S, N0];
  const m = f => rasterise(J(f).features.filter(x => /Polygon/.test(x.geometry.type)).map(x => x.geometry), box, S).grid;
  const ov = f => { const g = m(f); let x = 0; for (let k = 0; k < pick.length; k++) if (pick[k] && g[k]) x += ba[k]; return x / a; };
  const sug = J('layers/our-suggestion.geojson');
  const pc = x => Math.round(100 * x) + '%';
  const common = { layer: 'our-suggestion-b', by: 'Frederik Lilani and Claude', method: 'derived', licence: 'CC BY 4.0',
    confidence: 'My assessment, not an official estimate. It follows from my combined model and its stated assumptions, which lean on the satellite data more than on the drift studies; see sources/suggestion.md and sources/reconcile.md',
    derived_from: ['combined model (src/combined.js, sources/combined.md), the default used by the dated forecast sources/forecast-2026-12.md'] };
  // share as for suggestion A in src/reconcile.js: the polygon rasterised on the model grid
  const fine = g => { const r = rasterise([g], [W0, N0 - H * STEP, W0 + W * STEP, N0], STEP).grid; let x = 0; for (let i = 0; i < post.length; i++) if (r[i]) x += post[i]; return x / tot; };
  // the same two shares for both suggestions: the "What's left" set-up (reconcile step s0, data/reconcile/s0) and the combined default
  const s0 = g => { const d = P('data/reconcile/s0'); if (!fs.existsSync(path.join(d, 'combined-post.f32'))) return null;
    const M0 = JSON.parse(fs.readFileSync(path.join(d, 'combined-post.json'), 'utf8')), q = new Float32Array(fs.readFileSync(path.join(d, 'combined-post.f32')).buffer.slice(0));
    const r = rasterise([g], [M0.W0, M0.N0 - M0.H * M0.STEP, M0.W0 + M0.W * M0.STEP, M0.N0], M0.STEP).grid; let t = 0, x = 0; for (let i = 0; i < q.length; i++) { t += q[i]; if (r[i]) x += q[i]; } return x / t; };
  const p1 = x => x == null ? 'not computed' : x < 0.001 ? 'under 0.1%' : (100 * x).toFixed(1) + '%';
  const both = g => `My combined model (satellite data first, the forecast's model): ${p1(fine(g))}. "What's left" (published estimates): ${p1(s0(g))}. Why they differ: sources/reconcile.md`;
  const SA = sug.features.find(f => f.properties.kind === 'suggestion-area'), Apt = sug.features.find(f => f.properties.kind === 'suggestion-point');
  SA.properties.what = 'Suggestion A: where the published estimates point (CSIRO 2017, Blelly & Marchand 2023)';
  Apt.properties.what = Apt.properties.what.replace(/^My suggested starting point: /, 'Suggestion A, starting point: ');
  SA.properties.share_in_models = both(SA.geometry);
  const k0 = order[0], c = [+(W0 + (k0 % BW + 0.5) * S).toFixed(2), +(N0 - ((k0 / BW | 0) + 0.5) * S).toFixed(2)];   // the best block
  const zone = { type: 'Feature', geometry: geom, properties: { ...common, kind: 'suggestion-combined-area',
    what: 'Suggestion B: where my combined model would look (satellite data first)',
    rule: `The best ${KM2.toLocaleString('en')} km² of the combined model's remaining probability (the size of the area left under the Ocean Infinity contract), on 0.1° blocks`,
    area_km2: Math.round(area({ type: "Feature", geometry: geom, properties: {} }) / 1e6),
    share_in_models: both(geom), arc_latitude: `${(-aMax).toFixed(1)}-${(-aMin).toFixed(1)}°S`,
    overlaps: `${pc(ov('layers/oi-2025-zone.geojson'))} inside the Ocean Infinity 2025-27 target zone as described; ${pc(ov('layers/oi-2018-sites.geojson'))} inside the 2018 site boxes; ${pc(ov('layers/atsb-2014-2017-all-coverage.geojson'))} inside the 2014-17 sonar coverage` } };
  const point = { type: 'Feature', geometry: { type: 'Point', coordinates: c }, properties: { ...common, kind: 'suggestion-combined-point',
    what: `Suggestion B, starting point: ${(-c[1]).toFixed(2)}°S ${c[0].toFixed(2)}°E`, rule: 'The centre of the 0.1° block where the combined model leaves the most probability per km²' } };
  sug.features = sug.features.filter(f => !/^suggestion-combined/.test(f.properties.kind));   // A's shapes are never changed here
  fs.writeFileSync(P('layers/our-suggestion.geojson'), JSON.stringify(sug) + '\n');
  fs.writeFileSync(P('layers/our-suggestion-b.geojson'), JSON.stringify({ type: 'FeatureCollection', features: [zone, point] }) + '\n');
  console.log(JSON.stringify(zone.properties, null, 1), c);
})().catch(e => { console.error(e); process.exit(1); });
