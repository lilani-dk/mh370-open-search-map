// "My suggestion" (Frederik Lilani and Claude): where we would look next, derived from this repository's own layers.
// Method: run the residual model (src/residual.js) for every sensitivity case (src/cases.js); a cell is in the suggested
// area if it lies inside the smallest area holding 50% of the remaining probability in at least MIN_CASES of the cases.
// The suggested point is the cell, inside that area, where the default model is highest. The script also measures how
// much of the area lies inside earlier searches and inside the 2025-27 zone. Text and caveats: sources/suggestion.md.
//   node src/suggestion.js   -> layers/our-suggestion.geojson (+ numbers printed)
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { CASES } = require('./cases'), { rasterise, coarsen } = require('./raster'), { dp } = require('./simplify');
const ROOT = path.join(__dirname, '..'), L = f => path.join(ROOT, 'layers', f);
const BASE = JSON.parse(fs.readFileSync(path.join(ROOT, 'sources', 'residual-config.json'), 'utf8'));
const TMP = path.join(ROOT, 'data', 'suggestion'); fs.mkdirSync(TMP, { recursive: true });
const MIN_CASES = Math.ceil(0.8 * CASES.length);   // in the top half in at least 80% of the cases (8 of 10, 9 of 11)
(async () => {
  const { contours } = await import('d3-contour'), { area } = await import('@turf/area');
  let W, H, box, cell, votes, deflt;
  CASES.forEach(([name, f], k) => {
    const cfg = f(JSON.parse(JSON.stringify(BASE))), cfgFile = path.join(TMP, 'cfg.json'), out = path.join(TMP, `grid-${k}.json`);
    fs.writeFileSync(cfgFile, JSON.stringify(cfg));
    execFileSync(process.execPath, [path.join(ROOT, 'src', 'residual.js'), cfgFile], { cwd: ROOT, stdio: 'pipe', env: { ...process.env, RESIDUAL_GRID_OUT: out } });
    const g = JSON.parse(fs.readFileSync(out));
    if (!votes) { ({ W, H, box, cell } = g); votes = new Float64Array(W * H); }
    for (let i = 0; i < W * H; i++) if (g.grid[i] >= g.t50) votes[i]++;
    if (k === 0) deflt = g.grid;
    console.log(`case ${k + 1}/${CASES.length}: ${name}`);
  });
  execFileSync(process.execPath, [path.join(ROOT, 'src', 'residual.js')], { cwd: ROOT, stdio: 'pipe' });   // restore published outputs
  const toLL = ([c, r]) => [+(box[0] + c * cell).toFixed(3), +(box[3] - r * cell).toFixed(3)];
  const mp = contours().size([W, H]).thresholds([MIN_CASES - 0.5])(votes)[0];
  const polys = mp.coordinates.map(p => p.map(r => dp(r, 0.5).map(toLL)).filter(r => r.length >= 4)).filter(p => p.length);
  const zone = { type: 'Feature', geometry: { type: 'MultiPolygon', coordinates: polys }, properties: {} };
  // the point: highest default residual among cells with enough votes
  let best = -1, bi = -1; for (let i = 0; i < W * H; i++) if (votes[i] >= MIN_CASES && deflt[i] > best) { best = deflt[i]; bi = i; }
  const pt = [+(box[0] + ((bi % W) + 0.5) * cell).toFixed(3), +(box[3] - (((bi / W) | 0) + 0.5) * cell).toFixed(3)];
  // how much of the area lies inside earlier searches and the 2025-27 zone (fine raster, share of the area's cells)
  const K = 8, fbox = [box[0], box[1], box[0] + W * cell, box[1] + H * cell];
  const share = file => { const g = JSON.parse(fs.readFileSync(L(file))); const r = rasterise(g.features.map(f => f.geometry), fbox, cell / K); const { frac } = coarsen(r.grid, r.W, r.H, K);
    let a = 0, n = 0; for (let i = 0; i < W * H; i++) if (votes[i] >= MIN_CASES) { n++; a += frac[i]; } return a / n; };
  const inCov = share('atsb-2014-2017-all-coverage.geojson'), inOI18 = share('oi-2018-sites.geojson'), inOI25 = share('oi-2025-zone.geojson');
  // distance of the point from the 7th arc
  const arc = JSON.parse(fs.readFileSync(L('arc7.geojson'))).features.find(f => f.properties.layer === 'arc7-atsb-reference').geometry.coordinates;
  const dArc = Math.min(...arc.map(([x, y]) => Math.hypot((x - pt[0]) * Math.cos(pt[1] * Math.PI / 180), y - pt[1]) * 111.2));
  const areaKm2 = Math.round(area(zone) / 1e6);
  const common = { layer: 'our-suggestion', by: 'Frederik Lilani and Claude', method: 'derived', licence: 'CC BY 4.0',
    confidence: 'My assessment, not an official estimate. It follows from the published estimates and the stated model assumptions; see sources/suggestion.md for the reasoning and caveats',
    derived_from: ['residual model (src/residual.js, sources/residual-config.json)', `${CASES.length} sensitivity cases (src/cases.js)`] };
  zone.properties = { ...common, kind: 'suggestion-area', what: 'Suggestion A: where the published estimates point (CSIRO 2017, Blelly & Marchand 2023)',
    rule: `Cells inside the area holding 50% of the remaining probability in at least ${MIN_CASES} of ${CASES.length} model cases`, area_km2: areaKm2,
    overlaps: `${Math.round(100 * inOI25)}% inside the Ocean Infinity 2025-27 target zone as described (no map of what was searched there); ${Math.round(100 * inOI18)}% inside the 2018 site boxes; ${Math.round(100 * inCov)}% inside the 2014-17 sonar coverage` };
  const point = { type: 'Feature', geometry: { type: 'Point', coordinates: pt }, properties: { ...common, kind: 'suggestion-point',
    what: `Suggestion A, starting point: ${(-pt[1]).toFixed(2)}°S ${pt[0].toFixed(2)}°E`, rule: 'The cell inside the suggested area where the default model leaves the most probability', distance_to_arc_km: +dArc.toFixed(1) } };
  // then run src/suggestion-combined.js: it adds the two-model shares to these features and writes suggestion B
  fs.writeFileSync(L('our-suggestion.geojson'), JSON.stringify({ type: 'FeatureCollection', features: [zone, point] }) + '\n');
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of polys) for (const [x, y] of p[0]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  console.log(`area: ${areaKm2.toLocaleString('en')} km2 in ${polys.length} piece(s), ${(-y1).toFixed(2)}-${(-y0).toFixed(2)} S, ${x0.toFixed(2)}-${x1.toFixed(2)} E`);
  console.log(`point: ${(-pt[1]).toFixed(3)} S ${pt[0].toFixed(3)} E, ${dArc.toFixed(1)} km from the 7th arc`);
  console.log(`inside OI 2025-27 zone ${(100 * inOI25).toFixed(0)}%, OI 2018 boxes ${(100 * inOI18).toFixed(0)}%, 2014-17 coverage ${(100 * inCov).toFixed(0)}%`);
})().catch(e => { console.error(e); process.exit(1); });
