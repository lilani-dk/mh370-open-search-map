// Steep seabed inside the 2014-17 search where a wreck is most likely to have been missed.
// The ATSB rated "lower probability of detection" (LPD) areas, where complex seabed could hide debris, at 50-90% and
// reported 2,510 km2 of them after the AUV infill (see sources/residual-config.json). Their outlines are not public, so
// the residual model places them on the steepest covered seabed (src/residual.js, terrain option). This script outlines
// those patches, ranks them by the probability the default model leaves in them, and records slope and which sonar
// covered them. Output: layers/steep-patches.geojson (top N patches).
//   node src/slope.js && node src/steep-patches.js
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { rasterise } = require('./raster'), { dp } = require('./simplify');
const ROOT = path.join(__dirname, '..'), L = f => path.join(ROOT, 'layers', f), TMP = path.join(ROOT, 'data');
const TOP = 40, CFG = JSON.parse(fs.readFileSync(path.join(ROOT, 'sources', 'residual-config.json')));
(async () => {
  const { contours } = await import('d3-contour'), { area } = await import('@turf/area');
  const lpdF = path.join(TMP, 'lpd.json'), gridF = path.join(TMP, 'grid-default.json');
  execFileSync(process.execPath, [path.join(ROOT, 'src', 'residual.js')], { cwd: ROOT, stdio: 'pipe', env: { ...process.env, LPD_OUT: lpdF, RESIDUAL_GRID_OUT: gridF } });
  const P = JSON.parse(fs.readFileSync(lpdF)), G = JSON.parse(fs.readFileSync(gridF));
  const { fw, fh, box, step } = P, N0 = box[3], W0 = box[0], K = Math.round(G.cell / step);
  const set = new Uint8Array(fw * fh); for (const k of P.pixels) set[k] = 1;
  const SH = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'bathy', 'slope.json'))), SL = new Float32Array(fs.readFileSync(path.join(ROOT, 'data', 'bathy', 'slope.f32')).buffer.slice(0));
  const slopeAt = (lo, la) => SL[Math.floor((SH.north - la) / SH.cellsize) * SH.ncols + Math.floor((lo - SH.west) / SH.cellsize)];
  const total = G.grid.reduce((a, b) => a + b, 0);
  // probability left inside the 2014-17 coverage (for 'if the wreck is inside the searched area')
  const covG = JSON.parse(fs.readFileSync(L('atsb-2014-2017-all-coverage.geojson'))).features.map(x => x.geometry);
  const CR = rasterise(covG, box, step); let inCov = 0; for (let k = 0; k < fw * fh; k++) if (CR.grid[k]) { const r = (k / fw) | 0, c = k % fw; inCov += G.grid[((r / K) | 0) * G.W + ((c / K) | 0)] / (K * K); } inCov /= total;
  // connected patches (8-neighbour)
  const lab = new Int32Array(fw * fh), patches = []; let n = 0;
  for (const s of P.pixels) { if (lab[s]) continue; n++; const st = [s], px = []; lab[s] = n;
    while (st.length) { const k = st.pop(); px.push(k); const r = (k / fw) | 0, c = k % fw;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const rr = r + dr, cc = c + dc; if (rr < 0 || cc < 0 || rr >= fh || cc >= fw) continue; const kk = rr * fw + cc; if (set[kk] && !lab[kk]) { lab[kk] = n; st.push(kk); } } }
    let prob = 0; for (const k of px) { const r = (k / fw) | 0, c = k % fw; prob += G.grid[((r / K) | 0) * G.W + ((c / K) | 0)] / (K * K); }
    patches.push({ n, px, prob: prob / total }); }
  patches.sort((a, b) => b.prob - a.prob);
  const sensors = { 'deep-tow side-scan': 'atsb-2014-2017-deeptow-sss.geojson', 'AUV side-scan': 'atsb-2014-2017-auv-sss-traced.geojson', 'Go Phoenix SAS': 'atsb-2014-2017-sas-gophoenix-traced.geojson', 'DHJ SAS': 'atsb-2014-2017-sas-dhj-traced.geojson' };
  const sgeo = Object.fromEntries(Object.entries(sensors).map(([k, f]) => [k, JSON.parse(fs.readFileSync(L(f))).features.map(x => x.geometry)]));
  const features = [];
  for (const [i, p] of patches.slice(0, TOP).entries()) {
    let r0 = 1e9, r1 = -1, c0 = 1e9, c1 = -1; for (const k of p.px) { const r = (k / fw) | 0, c = k % fw; r0 = Math.min(r0, r); r1 = Math.max(r1, r); c0 = Math.min(c0, c); c1 = Math.max(c1, c); }
    r0 -= 1; c0 -= 1; const w = c1 - c0 + 2, h = r1 - r0 + 2, m = new Float64Array(w * h);
    for (const k of p.px) { const r = (k / fw) | 0, c = k % fw; m[(r - r0) * w + (c - c0)] = 1; }
    const toLL = ([x, y]) => [+(W0 + (c0 + x) * step).toFixed(4), +(N0 - (r0 + y) * step).toFixed(4)];
    const mp = contours().size([w, h]).thresholds([0.5])(m)[0];
    const geom = { type: 'MultiPolygon', coordinates: mp.coordinates.map(poly => poly.map(rg => dp(rg, 0.4).map(toLL)).filter(rg => rg.length >= 4)).filter(poly => poly.length) };
    let sx = 0, sy = 0, smax = 0; for (const k of p.px) { const r = (k / fw) | 0, c = k % fw, lo = W0 + (c + 0.5) * step, la = N0 - (r + 0.5) * step; sx += lo; sy += la; smax = Math.max(smax, slopeAt(lo, la)); }
    const ctr = [sx / p.px.length, sy / p.px.length];
    // which sonar covered the patch: share of its pixels inside each sensor layer
    const bb = [W0 + c0 * step, N0 - (r0 + h) * step, W0 + (c0 + w) * step, N0 - r0 * step];
    const cover = Object.entries(sgeo).map(([name, gs]) => { const R = rasterise(gs, bb, step); let k2 = 0; for (const k of p.px) { const r = (k / fw) | 0, c = k % fw; if (R.grid[(r - r0) * R.W + (c - c0)]) k2++; } return [name, k2 / p.px.length]; }).filter(([, f]) => f > 0.05);
    features.push({ type: 'Feature', geometry: geom, properties: {
      layer: 'steep-patches', kind: 'steep-patch', rank: i + 1, what: `Steep seabed #${i + 1}: ${(-ctr[1]).toFixed(2)}°S ${ctr[0].toFixed(2)}°E`,
      area_km2: +(area({ type: 'Feature', geometry: geom, properties: {} }) / 1e6).toFixed(1), max_slope_deg: +smax.toFixed(0),
      covered_by: cover.map(([k, f]) => `${k} ${Math.round(100 * f)}%`).join(', '), share_of_what_is_left: `${(100 * p.prob).toFixed(3)}%`, if_inside_2014_17_search: `${(100 * p.prob / inCov).toFixed(1)}%`,
      note: i === 0 && Math.hypot((ctr[0] - 93.84) * Math.cos(34.53 * Math.PI / 180), ctr[1] + 34.53) * 111.2 < 5 ? 'Matches the steep slope at 34.53°S 93.84°E that Iannello and co-authors reported as never fully scanned (mh370.radiantphysics.com, 2020-2025); Ocean Infinity\'s 2025 plan named steep ground missed by earlier searches as its high-priority area. This model found it from the bathymetry alone.' : undefined,
      method: 'derived', confidence: 'Where the seabed is steepest inside the 2014-17 coverage (ETOPO 2022, 15 arc-second slope). The ATSB rated such complex seabed at 50-90% detection instead of >95%; the exact outlines of its lower-detection areas are not public, so these patches are our placement of them, not the official ones.',
      source: 'Slope: ETOPO 2022 v1 15s (NOAA NCEI). Areas and ratings: ATSB, The Operational Search for MH370 (3 Oct 2017) p.95-96, Fugro Table 4.1. Ranking: src/residual.js with sources/residual-config.json', licence: 'CC BY 4.0' } });
  }
  fs.writeFileSync(L('steep-patches.geojson'), JSON.stringify({ type: 'FeatureCollection', features }) + '\n');
  const all = patches.reduce((s, p) => s + p.prob, 0);
  console.log(`left inside the 2014-17 coverage: ${(100 * inCov).toFixed(2)}%; steep patches hold ${(100 * all / inCov).toFixed(1)}% of that`);
  console.log(`${patches.length} steep patches hold ${(100 * all).toFixed(2)}% of what is left; top ${TOP} hold ${(100 * patches.slice(0, TOP).reduce((s, p) => s + p.prob, 0)).toFixed(2)}%`);
  for (const f of features.slice(0, 8)) console.log(f.properties.rank, f.properties.what, f.properties.area_km2 + ' km2', 'max ' + f.properties.max_slope_deg + ' deg', f.properties.covered_by, f.properties.share_of_what_is_left, 'if inside: ' + f.properties.if_inside_2014_17_search);
})().catch(e => { console.error(e); process.exit(1); });
