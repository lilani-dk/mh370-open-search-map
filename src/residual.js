// "What's left": puts the published end-point estimates on one grid and reduces each cell by how well it was searched.
// Every assumption is in the config file (default sources/residual-config.json), so anyone can change it and rerun:
//   prior     = weighted mixture of components (bands along the 7th arc, points with an uncertainty), each normalised
//   searched  = for every search layer, the fraction of each cell covered (rasterised at 1/8 cell) and an assumed
//               probability of detection (POD); the chance the wreck survives all searches in a cell is the product of
//               (1 - POD x covered fraction)
//   residual  = prior x survival, normalised
// Outputs: web/residual.png (+ web/residual.json: bounds, colour scale, numbers) and layers/residual-hpd.geojson (the
// smallest areas holding 50, 80 and 95% of the remaining probability).
// A search entry with "off": true is kept in the config for comparison but not applied; "kinds" limits a layer to the
// features whose properties.kind is listed.
//   node src/residual.js [config.json]
'use strict';
const fs = require('fs'), path = require('path');
const { PNG } = require('pngjs');
const { rasterise, coarsen } = require('./raster');
const { dp } = require('./simplify');
const ROOT = path.join(__dirname, '..'), L = f => path.join(ROOT, 'layers', f);
const CFG = JSON.parse(fs.readFileSync(process.argv[2] || path.join(ROOT, 'sources', 'residual-config.json'), 'utf8'));
CFG.searches = CFG.searches.filter(s => !s.off);
const [W0, S0, E0, N0] = CFG.box, STEP = CFG.cell, K = 8;
const W = Math.round((E0 - W0) / STEP), H = Math.round((N0 - S0) / STEP), rad = Math.PI / 180;
const cellLat = r => N0 - (r + 0.5) * STEP, cellLon = c => W0 + (c + 0.5) * STEP;
const kmBetween = (lo1, la1, lo2, la2) => { const x = (lo2 - lo1) * Math.cos((la1 + la2) / 2 * rad), y = la2 - la1; return Math.hypot(x, y) * 111.2; };

(async () => {
  const { contours } = await import('d3-contour'), { area } = await import('@turf/area');
  // ---- prior ----
  const prior = new Float64Array(W * H);
  for (const comp of CFG.components) {
    const g = new Float64Array(W * H);
    if (comp.type === 'arc_band') {
      // Gaussian across the arc (sigma_nm), latitude window [south, north] with soft edges (edge_deg)
      const arc = JSON.parse(fs.readFileSync(L(comp.arc_file))).features.find(f => f.properties.layer === comp.arc_layer).geometry.coordinates;
      const sig = comp.sigma_nm * 1.852, [ls, ln] = comp.lat_range, edge = comp.edge_deg || 0.25;
      const soft = la => { const a = (la - ls) / edge, b = (ln - la) / edge; return Math.min(1, Math.max(0, Math.min(a, b) + 0.5)); };
      for (let r = 0; r < H; r++) { const la = cellLat(r), wl = soft(la); if (!wl) continue;
        const near = arc.filter(([, a]) => Math.abs(a - la) < 1.5);
        for (let c = 0; c < W; c++) { const lo = cellLon(c); let d = Infinity; for (const [x, y] of near) d = Math.min(d, kmBetween(lo, la, x, y));
          if (d < 5 * sig) g[r * W + c] = wl * Math.exp(-0.5 * (d / sig) ** 2) * Math.cos(la * rad); } }
    } else if (comp.type === 'point') {
      const sig = comp.sigma_km;
      for (let r = 0; r < H; r++) { const la = cellLat(r); for (let c = 0; c < W; c++) { const d = kmBetween(cellLon(c), la, comp.lon, comp.lat);
        if (d < 5 * sig) g[r * W + c] = Math.exp(-0.5 * (d / sig) ** 2) * Math.cos(la * rad); } }
    } else throw new Error('unknown component type ' + comp.type);
    const s = g.reduce((a, b) => a + b, 0); if (!s) throw new Error(comp.id + ': no mass inside the grid');
    for (let i = 0; i < W * H; i++) prior[i] += comp.weight * g[i] / s;
  }
  const wsum = CFG.components.reduce((a, c) => a + c.weight, 0); for (let i = 0; i < W * H; i++) prior[i] /= wsum;

  // ---- searches ----
  const survive = new Float64Array(W * H).fill(1), searchStats = [];
  const fineBox = [W0, S0, W0 + W * STEP, S0 + H * STEP];
  for (const s of CFG.searches) {
    const fc = JSON.parse(fs.readFileSync(L(s.file)));
    const { W: fw, H: fh, grid } = rasterise(fc.features.filter(f => /Polygon/.test(f.geometry.type) && (!s.kinds || s.kinds.includes(f.properties.kind))).map(f => f.geometry), fineBox, STEP / K);
    // effective detection per cell = mean over its K x K fine pixels of (covered ? POD of that pixel : 0)
    const eff = new Float64Array(W * H), stat = { file: s.file, pod: s.pod };
    if (s.terrain) {
      // Terrain: the steepest covered seabed, up to s.terrain.lpd_km2 in total, gets the lower POD of the ATSB's
      // "lower probability of detection" areas (complex seabed that could hide debris); the rest keeps s.pod.
      const T = s.terrain, SH = JSON.parse(fs.readFileSync(path.join(ROOT, T.slope + '.json'))), SL = new Float32Array(fs.readFileSync(path.join(ROOT, T.slope + '.f32')).buffer.slice(0));
      const fs_ = STEP / K, px = [];
      for (let r = 0; r < fh; r++) { const la = N0 - (r + 0.5) * fs_, sr = Math.floor((SH.north - la) / SH.cellsize), a = (fs_ * 111.32) * (fs_ * 111.32 * Math.cos(la * rad));
        for (let c = 0; c < fw; c++) { if (!grid[r * fw + c]) continue; const lo = W0 + (c + 0.5) * fs_, sc = Math.floor((lo - SH.west) / SH.cellsize);
          const v = sr >= 0 && sr < SH.nrows && sc >= 0 && sc < SH.ncols ? SL[sr * SH.ncols + sc] : 0; px.push([r * fw + c, v, a]); } }
      px.sort((p, q) => q[1] - p[1]);
      const lpd = new Set(); let acc = 0, minSlope = 90; for (const [k, v, a] of px) { if (acc >= T.lpd_km2) break; lpd.add(k); acc += a; minSlope = v; }
      for (const [k] of px) { const r = (k / fw) | 0, c = k % fw, cell = ((r / K) | 0) * W + ((c / K) | 0); eff[cell] += (lpd.has(k) ? T.pod_lpd : s.pod) / (K * K); }
      Object.assign(stat, { lpd_km2: +acc.toFixed(0), lpd_pod: T.pod_lpd, lpd_slope_from_deg: +minSlope.toFixed(1) });
      if (process.env.LPD_OUT) fs.writeFileSync(process.env.LPD_OUT, JSON.stringify({ fw, fh, box: fineBox, step: fs_, pixels: [...lpd] }));
    } else { const { frac } = coarsen(grid, fw, fh, K); for (let i = 0; i < W * H; i++) eff[i] = s.pod * frac[i]; }
    let mass = 0; for (let i = 0; i < W * H; i++) { mass += prior[i] * survive[i] * eff[i]; survive[i] *= 1 - eff[i]; }
    stat.prior_removed = +mass.toFixed(4); searchStats.push(stat);
  }
  const res = new Float64Array(W * H); let left = 0;
  for (let i = 0; i < W * H; i++) { res[i] = prior[i] * survive[i]; left += res[i]; }
  for (let i = 0; i < W * H; i++) res[i] /= left;

  // ---- highest-density regions: thresholds holding 50/80/95% ----
  const sorted = Float64Array.from(res).sort().reverse(), levels = {};
  for (const q of [0.5, 0.8, 0.95]) { let acc = 0, i = 0; while (acc < q && i < sorted.length) acc += sorted[i++]; levels[q] = sorted[i - 1]; }
  const toLL = ([c, r]) => [+(W0 + c * STEP).toFixed(3), +(N0 - r * STEP).toFixed(3)];
  const hpd = [0.95, 0.8, 0.5].map(q => {
    const mp = contours().size([W, H]).thresholds([levels[q]])(res)[0];
    const coords = mp.coordinates.map(p => p.map(r => dp(r, 0.5).map(toLL)).filter(r => r.length >= 4)).filter(p => p.length);
    const f = { type: 'Feature', geometry: { type: 'MultiPolygon', coordinates: coords }, properties: {
      layer: 'residual-hpd', kind: 'hpd', level: q, what: `Smallest area holding ${q * 100}% of the remaining probability`, method: 'derived' } };
    f.properties.area_km2 = Math.round(area(f) / 1e6);
    return f;
  });
  const assumptions = `Prior: ${CFG.components.map(c => `${c.id} ${c.weight}`).join(', ')}. Detection: ${CFG.searches.map(s => `${s.file.replace('.geojson', '')}${s.kinds ? ` [${s.kinds.join(', ')}]` : ''} ${s.pod}${s.terrain ? ` (steepest ${s.terrain.lpd_km2} km2: ${s.terrain.pod_lpd})` : ''}`).join(', ')}. Config: ${CFG.name}`;
  for (const f of hpd) Object.assign(f.properties, { confidence: 'A model, not a finding: it is only as good as the stated assumptions, which you can change in the config and rerun', inputs: assumptions, licence: 'CC BY 4.0' });
  fs.writeFileSync(L('residual-hpd.geojson'), JSON.stringify({ type: 'FeatureCollection', features: hpd }) + '\n');

  // ---- raster for the viewer: colour by density relative to the 95% level, transparent below it ----
  const top = sorted[0], lo = levels[0.95], png = new PNG({ width: W, height: H });
  const ramp = [[253, 231, 37], [94, 201, 98], [33, 145, 140], [59, 82, 139], [68, 1, 84]].reverse();   // viridis, low -> high
  for (let i = 0; i < W * H; i++) {
    const v = res[i]; if (v < lo) continue;
    const t = Math.min(1, Math.log(v / lo) / Math.log(top / lo)), k = t * (ramp.length - 1), a = Math.floor(k), b = Math.min(ramp.length - 1, a + 1), u = k - a;
    png.data.set([...ramp[a].map((x, j) => Math.round(x + (ramp[b][j] - x) * u)), Math.round(110 + 120 * t)], i * 4);
  }
  fs.mkdirSync(path.join(ROOT, 'web'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'web', 'residual.png'), PNG.sync.write(png));
  const summary = { name: CFG.name, bounds: [[S0, W0], [S0 + H * STEP, W0 + W * STEP]], cell_deg: STEP,
    probability_searched_area_held: +(1 - left).toFixed(4), searches: searchStats, hpd_km2: Object.fromEntries(hpd.map(f => [f.properties.level, f.properties.area_km2])), assumptions };
  fs.writeFileSync(path.join(ROOT, 'web', 'residual.json'), JSON.stringify(summary, null, 1) + '\n');
  // optional: the raw grid (row 0 = north) and the 50/80% thresholds, for src/suggestion.js
  // optional: the survival grid (chance a wreck in each cell was missed by every search), for src/evidence.js
  if (process.env.SURVIVE_OUT) fs.writeFileSync(process.env.SURVIVE_OUT, JSON.stringify({ W, H, box: CFG.box, cell: STEP, survive: Array.from(survive, v => +v.toFixed(4)) }));
  if (process.env.RESIDUAL_GRID_OUT) fs.writeFileSync(process.env.RESIDUAL_GRID_OUT, JSON.stringify({ W, H, box: CFG.box, cell: STEP, t50: levels[0.5], t80: levels[0.8], grid: Array.from(res, v => +v.toExponential(4)) }));
  console.log(`grid ${W} x ${H}; prior mass removed by the searches: ${(100 * (1 - left)).toFixed(1)}%`);
  for (const s of searchStats) console.log(`  ${s.file}: POD ${s.pod}, removed ${(100 * s.prior_removed).toFixed(1)}%`);
  console.log('HPD areas km2:', summary.hpd_km2);
})().catch(e => { console.error(e); process.exit(1); });
