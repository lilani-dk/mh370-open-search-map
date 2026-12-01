// Phase 3 (sources/barnacles.md), step 2: compare the barnacle's temperature record with the sea temperature along every
// modelled drift path that brings debris from the 7th arc to Réunion in time (data/barnacle-paths*.json, src/barnacle-drift.js).
//   barnacle: Al-Qattan et al. 2023 (AGU Advances, doi:10.1029/2023AV000915), daily series of flaperon barnacle A2-G1,
//             25 Feb - 29 Jul 2015 (Mendeley Data doi:10.17632/nr4vt4h8gt v4, Isotope_day_interpolate.csv)
//   sea:      NOAA OISST v2.1 daily 0.25 deg (data/oisst), sampled bilinearly at each path's daily position
//   ages:     the paper's three start dates for the barnacle record (17 Jan, 25 Feb, 5 Apr 2015); the record is stretched
//             to run from that date to the find (29 Jul 2015)
//   scores:   RMSE (absolute) and RMSE after removing the mean difference (shape only: robust to the calibration offset)
//   node src/barnacle-match.js   -> sources/barnacle-match.json, printed table by start-latitude band
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), NOTES = path.join(ROOT, '..', 'research_notes', 'barnacles');
const BANDS = [[-20, -22.5], [-22.5, -25], [-25, -27.5], [-27.5, -30], [-30, -32.5], [-32.5, -35], [-35, -40.01]];
(async () => {
  const h5 = await import('h5wasm/node'); await h5.ready;
  // barnacle series
  const rows = fs.readFileSync(path.join(NOTES, 'Isotope_day_interpolate.csv'), 'utf8').trim().split(/\r?\n/).slice(1).map(l => l.split(',')).filter(r => r[2] !== '' && !isNaN(+r[2]));
  const bar = rows.map(r => +r[2]), find = Date.UTC(2015, 6, 29);
  const ALIGN = { '17 Jan': Date.UTC(2015, 0, 17), '25 Feb': Date.UTC(2015, 1, 25), '5 Apr': Date.UTC(2015, 3, 5) };
  const barAt = (start, t) => { const f = (t - start) / (find - start) * (bar.length - 1); if (f < 0 || f > bar.length - 1) return null; const i = Math.floor(f), a = f - i; return i + 1 < bar.length ? bar[i] * (1 - a) + bar[i + 1] * a : bar[i]; };
  // paths
  const P = [], meta = {};
  for (const f of ['barnacle-paths.json', 'barnacle-paths-south.json']) { const j = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f)));
    meta[f] = { released_per_lat: j.released_per_lat, lat_range: [j.cfg.lat_from, j.cfg.lat_to], hits: j.hits.length };
    const d0 = Date.parse(j.first_day_utc + 'T00:00:00Z');
    // the south file replaces the main file's paths from its own latitude range
    for (const h of j.hits) { if (f === 'barnacle-paths.json' && h.lat <= -30.25) continue; P.push({ ...h, d0, w: 1 / j.released_per_lat }); } }
  // OISST: keep a box 45S-0, 30-120E per day
  const LAT0 = -45, LAT1 = 0, LON0 = 30, LON1 = 120, sst = new Map();
  const day = t => new Date(t).toISOString().slice(0, 10).replace(/-/g, '');
  let grid = null;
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
  // score every path for every alignment
  const out = [];
  for (const p of P) {
    const rec = { lat: p.lat, off: p.off, wnd: p.wnd, w: p.w, scores: {} };
    for (const [name, start] of Object.entries(ALIGN)) {
      const diffs = [];
      for (let t = start; t <= find; t += 864e5) { const k = Math.round((t - p.d0) / 864e5); if (k < 0 || 2 * k + 1 >= p.path.length) continue; const x = p.path[2 * k], y = p.path[2 * k + 1]; if (x == null) continue;
        const g = load(t); if (!g) continue; const m = sample(g, x, y), b = barAt(start, t); if (isNaN(m) || b == null) continue; diffs.push(m - b); }
      const need = Math.round((find - start) / 864e5 * 0.85);
      if (diffs.length < need) { rec.scores[name] = null; continue; }
      const mean = diffs.reduce((a, b) => a + b, 0) / diffs.length, rmse = Math.sqrt(diffs.reduce((a, b) => a + b * b, 0) / diffs.length), shape = Math.sqrt(diffs.reduce((a, b) => a + (b - mean) ** 2, 0) / diffs.length);
      rec.scores[name] = { n: diffs.length, mean_diff: +mean.toFixed(2), rmse: +rmse.toFixed(2), shape_rmse: +shape.toFixed(2) };
    }
    out.push(rec);
  }
  // table by band
  const med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };
  const table = [];
  for (const [a, b] of BANDS) {
    const inB = out.filter(r => r.lat <= a && r.lat > b);
    const row = { band: `${Math.abs(a)}-${Math.abs(b === -40.01 ? -40 : b)}°S`, arrivals: inB.length, arrival_rate_per_1000: +(inB.reduce((s, r) => s + r.w, 0) / (inB.length ? new Set(inB.map(r => r.lat)).size : 1) * 1000).toFixed(2) };
    for (const name of Object.keys(ALIGN)) { const sc = inB.map(r => r.scores[name]).filter(Boolean);
      row[name] = { n: sc.length, median_rmse: +med(sc.map(s => s.rmse)).toFixed(2), median_shape: +med(sc.map(s => s.shape_rmse)).toFixed(2), median_mean_diff: +med(sc.map(s => s.mean_diff)).toFixed(2),
        share_rmse_under_1: sc.length ? +(sc.filter(s => s.rmse < 1).length / sc.length).toFixed(2) : null, share_shape_under_0_7: sc.length ? +(sc.filter(s => s.shape_rmse < 0.7).length / sc.length).toFixed(2) : null }; }
    table.push(row);
  }
  fs.writeFileSync(path.join(ROOT, 'sources', 'barnacle-match.json'), JSON.stringify({ built: new Date().toISOString().slice(0, 10), barnacle: 'Al-Qattan et al. 2023, A2-G1, Mendeley doi:10.17632/nr4vt4h8gt v4 (Isotope_day_interpolate.csv)', sst: 'NOAA OISST v2.1 daily', paths: meta, alignments: Object.keys(ALIGN), table, paths_scored: out }, null, 1) + '\n');
  for (const r of table) console.log(r.band.padEnd(12), `arrivals ${String(r.arrivals).padStart(4)}`, Object.keys(ALIGN).map(n => `${n}: n${r[n].n} rmse ${r[n].median_rmse} shape ${r[n].median_shape} diff ${r[n].median_mean_diff} <1°C ${r[n].share_rmse_under_1}`).join(' | '));
})().catch(e => { console.error(e); process.exit(1); });
