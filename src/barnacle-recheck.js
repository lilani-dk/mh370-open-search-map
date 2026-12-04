// Barnacle re-check (sources/barnacles.md, "Re-check 3 December 2026"): does the flaperon barnacle's lean against the far
// south survive (1) other temperature calibrations and (2) other growth rates?
//   barnacle: the raw δ18O profile of A2-G1 (Al-Qattan et al. 2023, Table S7: distance from the umbo, δ18O, temperature by
//             the paper's table calibration, T = 21.66 - 4.31 δ18O within 0.05 °C). The newest shell (the edge, 18.18 mm) is
//             put on the find date, 29 July 2015.
//   (1) calibration: the barnacle's temperature is shifted by an offset c from -4 to +3 °C in 0.25 °C steps. Published
//       calibrations for this profile differ by several °C (the paper's own two by about 0.6-2 °C; reported differences
//       between the French, Australian and US readings of 2-3 °C), so c is scanned, not chosen.
//   (2) growth: the profile is mapped to time at a constant shell growth rate g (mm/day), the newest at the find.
//       0.117 mm/day = the 155 days of the paper's middle age model (25 Feb); 1.05 and 1.45 mm/day = the average and fastest
//       Lepas growth in Mesaglio et al. 2021 (Marine Biology, doi:10.1007/s00227-021-03822-1; figures from the UNSW release,
//       Feb 2021, the paper itself is paywalled). The paper's own non-linear age model is kept as the 'paper' series.
//   sea:     NOAA OISST v2.1 daily 0.25° along every modelled path that reaches Réunion (data/barnacle-paths*.json), as
//            src/barnacle-match.js.
//   score:   for each path, d(t) = SST - barnacle; RMSE(c) = sqrt(var(d) + (mean(d) - c)^2). A path "fits" if RMSE < 1 °C.
//   node src/barnacle-recheck.js   -> sources/barnacle-recheck.json
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), NOTES = path.join(ROOT, '..', 'research_notes', 'barnacles');
const BANDS = [[-20, -25], [-25, -30], [-30, -32.5], [-32.5, -35], [-35, -37.5], [-37.5, -40.01]];
const OFFS = []; for (let c = -4; c <= 3.001; c += 0.25) OFFS.push(+c.toFixed(2));
const GROWTH = [0.117, 0.25, 0.5, 1.05, 1.45];
(async () => {
  const h5 = await import('h5wasm/node'); await h5.ready;
  const find = Date.UTC(2015, 6, 29), DAY = 864e5;
  const prof = fs.readFileSync(path.join(NOTES, 'A2-G1_TableS7_isotope_profile.csv'), 'utf8').trim().split(/\r?\n/).slice(1).map(l => l.split(',')).map(r => ({ x: +r[2], d18o: +r[3], T: +r[4] })).sort((a, b) => a.x - b.x);
  const xmax = prof.at(-1).x;
  // the paper's own daily series (its age model and calibration), for comparison with src/barnacle-match.js
  const ser = fs.readFileSync(path.join(NOTES, 'Isotope_day_interpolate.csv'), 'utf8').trim().split(/\r?\n/).slice(1).map(l => l.split(',')).filter(r => r[2] !== '' && !isNaN(+r[2])).map(r => ({ t: Date.parse(r[1] + 'T00:00:00Z'), T: +r[2] }));
  // barnacle series per model: list of [day t, T]; profile samples at constant growth, one value per sample
  const MODELS = { paper: ser.map(s => [s.t, s.T]) };
  for (const g of GROWTH) MODELS['g' + g] = prof.map(p => [find - Math.round((xmax - p.x) / g) * DAY, p.T]);
  const span = m => Math.round((MODELS[m].at(-1)[0] - MODELS[m][0][0]) / DAY);
  // paths (as src/barnacle-match.js)
  const P = [];
  for (const f of ['barnacle-paths.json', 'barnacle-paths-south.json']) { const j = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f))); const d0 = Date.parse(j.first_day_utc + 'T00:00:00Z');
    for (const h of j.hits) { if (f === 'barnacle-paths.json' && h.lat <= -30.25) continue; P.push({ ...h, d0 }); } }
  // OISST loader (as src/barnacle-match.js)
  const LAT0 = -45, LAT1 = 0, LON0 = 30, LON1 = 120, sst = new Map(); let grid = null;
  const day = t => new Date(t).toISOString().slice(0, 10).replace(/-/g, '');
  const load = t => { const k = day(t); if (sst.has(k)) return sst.get(k); const f = path.join(ROOT, 'data', 'oisst', `oisst-avhrr-v02r01.${k}.nc`); if (!fs.existsSync(f)) { sst.set(k, null); return null; }
    const h = new h5.File(f, 'r'), v = h.get('sst'), lat = h.get('lat').value, lon = h.get('lon').value, sc = v.attrs.scale_factor?.value?.[0] ?? v.attrs.scale_factor?.value ?? 0.01, off = v.attrs.add_offset?.value?.[0] ?? 0;
    const raw = v.value, NXg = lon.length; if (!grid) { const i0 = lat.findIndex(y => y >= LAT0), i1 = lat.findIndex(y => y > LAT1), j0 = lon.findIndex(x => x >= LON0), j1 = lon.findIndex(x => x > LON1); grid = { i0, i1, j0, j1, lat0: lat[i0], lon0: lon[j0], d: lat[1] - lat[0] }; }
    const { i0, i1, j0, j1 } = grid, w = j1 - j0, out = new Float32Array((i1 - i0) * w);
    for (let i = i0; i < i1; i++) for (let j = j0; j < j1; j++) { const r = raw[i * NXg + j]; out[(i - i0) * w + (j - j0)] = r <= -999 ? NaN : r * sc + off; }
    h.close(); sst.set(k, out); return out; };
  const sample = (g, x, y) => { const { i0, i1, j0, j1, lat0, lon0, d } = grid, w = j1 - j0, fi = (y - lat0) / d, fj = (x - lon0) / d, i = Math.floor(fi), j = Math.floor(fj);
    if (i < 0 || j < 0 || i >= i1 - i0 - 1 || j >= w - 1) return NaN; const a = fi - i, b = fj - j; let s = 0, sw = 0;
    for (const [di, dj, wt] of [[0, 0, (1 - a) * (1 - b)], [1, 0, a * (1 - b)], [0, 1, (1 - a) * b], [1, 1, a * b]]) { const v = g[(i + di) * w + (j + dj)]; if (!isNaN(v)) { s += wt * v; sw += wt; } }
    return sw > 0.3 ? s / sw : NaN; };
  // per path, per model: mean and variance of SST - barnacle
  const stats = P.map(p => { const o = { lat: p.lat };
    for (const [m, S] of Object.entries(MODELS)) { const d = [];
      for (const [t, T] of S) { const k = Math.round((t - p.d0) / DAY); if (k < 0 || 2 * k + 1 >= p.path.length) continue; const x = p.path[2 * k], y = p.path[2 * k + 1]; if (x == null) continue; const g = load(t); if (!g) continue; const s = sample(g, x, y); if (!isNaN(s)) d.push(s - T); }
      if (d.length < 0.85 * S.length) { o[m] = null; continue; }
      const mean = d.reduce((a, b) => a + b, 0) / d.length; o[m] = { mean, v: d.reduce((a, b) => a + (b - mean) ** 2, 0) / d.length, end: [P.length] }; }
    return o; });
  // the paths' end positions: do short records still separate latitudes?
  const out = { built: new Date().toISOString().slice(0, 10), script: 'src/barnacle-recheck.js', paths: P.length, offsets_c: OFFS,
    models: Object.fromEntries(Object.keys(MODELS).map(m => [m, { days: span(m), from: new Date(MODELS[m][0][0]).toISOString().slice(0, 10) }])), results: {} };
  for (const m of Object.keys(MODELS)) {
    const rows = BANDS.map(([a, b]) => { const inB = stats.filter(s => s.lat <= a && s.lat > b && s[m]); return { band: `${-a}-${b === -40.01 ? 40 : -b}°S`, n: inB.length,
      fit_share: OFFS.map(c => +(inB.filter(s => Math.sqrt(s[m].v + (s[m].mean - c) ** 2) < 1).length / Math.max(1, inB.length)).toFixed(3)),
      median_mean_diff: +(inB.map(s => s[m].mean).sort((x, y) => x - y)[inB.length >> 1] ?? NaN).toFixed(2), median_shape: +(Math.sqrt(inB.map(s => s[m].v).sort((x, y) => x - y)[inB.length >> 1] ?? NaN)).toFixed(2) }; });
    // best offset = where the most paths fit overall; south lean = share in 35-40 vs mean share elsewhere at that offset
    const tot = OFFS.map((c, k) => rows.reduce((s, r) => s + r.fit_share[k] * r.n, 0) / rows.reduce((s, r) => s + r.n, 0)), kb = tot.indexOf(Math.max(...tot));
    const south = rows.filter(r => /^3[57]/.test(r.band)), north = rows.filter(r => !/^3[57]/.test(r.band));
    const sh = (rs, k) => rs.reduce((s, r) => s + r.fit_share[k] * r.n, 0) / Math.max(1, rs.reduce((s, r) => s + r.n, 0));
    out.results[m] = { best_offset_c: OFFS[kb], share_fitting_at_best: +tot[kb].toFixed(3), rows,
      south_vs_north_at_best: { south_35_40: +sh(south, kb).toFixed(3), north_20_35: +sh(north, kb).toFixed(3), ratio: +(sh(south, kb) / Math.max(1e-9, sh(north, kb))).toFixed(2) },
      ratio_by_offset: OFFS.map((c, k) => ({ c, all: +tot[k].toFixed(3), ratio_south_north: sh(north, k) > 0.005 ? +(sh(south, k) / sh(north, k)).toFixed(2) : null })) };
    const R = out.results[m];
    console.log(`${m.padEnd(7)} ${String(span(m)).padStart(3)} d  best c ${R.best_offset_c}  fit ${R.share_fitting_at_best}  south/north ${R.south_vs_north_at_best.ratio}  | ` + rows.map(r => `${r.band} ${r.fit_share[kb]} (${r.median_mean_diff})`).join('  '));
  }
  fs.writeFileSync(path.join(ROOT, 'sources', 'barnacle-recheck.json'), JSON.stringify(out, null, 1) + '\n');
})().catch(e => { console.error(e); process.exit(1); });
