// Candidate scoreboard: every published 2014-2026 candidate end point, scored on one footing instead of argued.
// For each candidate (a point or a strip):
//   - distance from the 7th arc (sea level, BTO 18,400 us; as src/seventh-arc.js);
//   - satellite fit: the flexible-path BFO fit of src/arc-likelihood.js at that arc latitude, fully free (mu 0), near-steady
//     ground frame (mu 10) and near-steady air frame (air 10); reported as the objective J and the likelihood ratio
//     exp(-(J - Jbest)/2) against the best arc latitude;
//   - search coverage inside 25 km (2014-17 sonar, OI 2018 traced, OI 2025-26 AIS footprint; coverage cache of src/combined.js);
//   - the combined model's remaining probability within 25 km, under the default ranges and under the evidence-based end of
//     flight (the mean posterior of the 800-draw global runs: data/global-mean.f32, data/global-mean-eof.f32), as a share of
//     the whole and as density relative to the mean density inside the 95 % area;
//   - the hydroacoustic test (sources/hydro-reconcile.json) where a candidate rests on a sound.
//   node src/candidates.js   -> sources/candidates.json
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), J = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const rad = Math.PI / 180, R = 6371.0, NM = 1.852;
// arc (sea level)
const C = 299792.458, BIAS = -495679, G = [-2368.8, 4881.1, -3342.0], S10 = [18177.5, 38051.7, 440.0], S20 = [18178.4, 38050.8, 390.5], fS = (9 * 60 + 29) / 600, SAT = S10.map((v, i) => v + (S20[i] - v) * fS);
const A = 6378.137, E2 = 6.69437999014e-3;
const ecef = (lat, lon) => { const sl = Math.sin(lat * rad), N = A / Math.sqrt(1 - E2 * sl * sl); return [N * Math.cos(lat * rad) * Math.cos(lon * rad), N * Math.cos(lat * rad) * Math.sin(lon * rad), N * (1 - E2) * sl]; };
const d3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const bto = (lat, lon) => 2 * (d3(SAT, G) + d3(SAT, ecef(lat, lon))) / C * 1e6 + BIAS;
function arcLon(lat) { let prev = null; for (let lon = 120; lon >= 70; lon -= 0.05) { const v = bto(lat, lon) - 18400; if (prev && Math.sign(v) !== Math.sign(prev.v)) { let a = lon, b = prev.lon; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (Math.sign(bto(lat, m) - 18400) === Math.sign(v)) a = m; else b = m; } return (a + b) / 2; } prev = { lon, v }; } return null; }
const ARC = []; for (let lat = -5; lat >= -42; lat -= 0.01) { const lon = arcLon(lat); if (lon != null) ARC.push([lat, lon]); }
const gc = (a, b) => { const p1 = a[0] * rad, p2 = b[0] * rad, dl = (b[1] - a[1]) * rad; return 2 * R * Math.asin(Math.sqrt(Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2)); };
function nearestArc(p) { let best = null; for (const q of ARC) { const d = gc(p, q); if (!best || d < best.d) best = { d, lat: q[0], lon: q[1] }; } return { km: +best.d.toFixed(1), nm: +(best.d / NM).toFixed(1), arc_lat: +best.lat.toFixed(2), side: p[1] > best.lon ? 'east/south-east' : 'west/north-west' }; }

// satellite fit profile
const AL = J('sources/arc-likelihood.json'), MODES = ['mu0', 'mu10', 'air10'];
const best = Object.fromEntries(MODES.map(m => [m, Math.min(...AL.rows.map(r => r[m].J))]));
function fitAt(lat) { const rows = AL.rows; let i = rows.findIndex(r => r.lat <= lat); if (i <= 0) i = 1; if (i < 0) return null; const a = rows[i - 1], b = rows[i];
  if (lat > rows[0].lat || lat < rows.at(-1).lat) return null; const f = (a.lat - lat) / (a.lat - b.lat);
  return Object.fromEntries(MODES.map(m => { const Jv = a[m].J + f * (b[m].J - a[m].J); const ch = a[m].chi_bfo + f * (b[m].chi_bfo - a[m].chi_bfo); return [m, { J: +Jv.toFixed(2), chi_bfo: +ch.toFixed(2), lr_vs_best: +Math.exp(-(Jv - best[m]) / 2).toExponential(2) }]; })); }

// coverage and posterior grids
const CM = J('data/combined-cover.json'), CB = fs.readFileSync(path.join(ROOT, 'data', 'combined-cover.bin')), CN = CM.RW * CM.RH;
const cov = k => new Float32Array(CB.buffer, CB.byteOffset + CM.keys.indexOf(k) * CN * 4, CN);
const COV = Object.fromEntries(CM.keys.map(k => [k, cov(k)]));
const GW = 1400, GH = 1300, GN0 = -18, GW0 = 80, ST = 0.02;
const rd = f => { const b = fs.readFileSync(path.join(ROOT, 'data', f)); return new Float32Array(b.buffer, b.byteOffset, b.length / 4); };
const POST = { default: rd('global-mean.f32'), eof: rd('global-mean-eof.f32') };
const norm = {}; for (const k in POST) { const P = POST[k]; let s = 0; for (let i = 0; i < P.length; i++) s += P[i]; norm[k] = s;
  // mean density inside the 95 % area (per cell; cells are near-equal area at a given latitude, close enough for a ratio)
  const v = Array.from(P).filter(x => x > 0).sort((a, b) => b - a); let c = 0, n = 0; for (const x of v) { c += x; n++; if (c >= 0.95 * s) break; } norm[k + '_hpd95_mean'] = c / n; }
function disk(p, rKm) {
  const out = { atsb_2014_17: 0, oi_2018: 0, oi_2025_26: 0, cells: 0, post: { default: 0, eof: 0 }, in_grid: false, in_cover_box: false };
  const dlat = rKm / 111.2, dlon = rKm / (111.2 * Math.cos(p[0] * rad)); let nc = 0, ng = 0;
  for (let lat = p[0] - dlat; lat <= p[0] + dlat; lat += ST) for (let lon = p[1] - dlon; lon <= p[1] + dlon; lon += ST) {
    if (gc(p, [lat, lon]) > rKm) continue; out.cells++;
    const gr = Math.floor((GN0 - lat) / ST), gcI = Math.floor((lon - GW0) / ST);
    if (gr >= 0 && gr < GH && gcI >= 0 && gcI < GW) { ng++; for (const k in POST) out.post[k] += POST[k][gr * GW + gcI]; }
    const cr = Math.floor((CM.box[3] - lat) / ST), cc = Math.floor((lon - CM.box[0]) / ST);
    if (cr >= 0 && cr < CM.RH && cc >= 0 && cc < CM.RW) { nc++; const i = cr * CM.RW + cc;
      out.atsb_2014_17 += Math.max(0, Math.min(1, COV.atsbN[i] + COV.atsbL[i]) - COV.gap[i]); out.oi_2018 += COV.oi18[i]; out.oi_2025_26 += COV.oi25[i]; } }
  out.in_grid = ng > 0.9 * out.cells; out.in_cover_box = nc > 0.9 * out.cells;
  const r = { searched_share: out.in_cover_box ? { atsb_2014_17: +(out.atsb_2014_17 / nc).toFixed(2), oi_2018: +(out.oi_2018 / nc).toFixed(2), oi_2025_26: +(out.oi_2025_26 / nc).toFixed(2) } : 'outside the searched region (never searched)',
    remaining_probability: out.in_grid ? Object.fromEntries(Object.keys(POST).map(k => [k, { share: +(out.post[k] / norm[k]).toExponential(2), density_vs_hpd95_mean: +((out.post[k] / ng) / norm[k + '_hpd95_mean']).toFixed(2) }])) : 'outside the model grid (80-108 E, 18-44 S): 0 in the model' };
  return r; }

const HR = J('sources/hydro-reconcile.json'), hev = id => { const e = HR.events.find(x => x.id === id); return e ? { arrival: e.arrival_utc, bearing: e.bearing, verdict: e.verdict, c_needed_km_s: e.c_needed_for_impact_on_arc_0020_0024_km_s } : null; };
const CANDS = [
  { id: 'anderson-java', name: 'Anderson (2026), off Java', p: [-8.36, 107.92], basis: 'Seismic/hydroacoustic event 01:15:18 UTC (Iannello, 10 Mar 2026)', sound: { see: 'hydro-reconcile.json anderson' } },
  { id: 'lyne-pl-hole', name: 'Lyne (2023-2025), Penang-longitude hole', p: [-33.0, 100.28], basis: 'Hidden "riddles" in the captain\'s simulator track; "near where the 33 S latitude intersects the longitude of Penang" (Lyne, J. Navigation 2024, Fig. 1; Penang airport 100.28 E)' },
  { id: 'ugib-2020', name: 'Ulich, Godfrey, Iannello, Banks (2020) hotspot', p: [-34.2342, 93.7875], basis: 'LNAV route fit with radar and BFO (UGIB 2020 p.52)' },
  { id: 'csiro-2017', name: 'CSIRO drift (Griffin et al. 2017)', p: [-35.6, 92.8], basis: 'Drift of debris with measured flaperon leeway; most likely 35.6 S 92.8 E' },
  { id: 'smithson-39.5-40', name: 'Smithson (2026), 39.5-40.0 S on the arc', p: [-39.75, null], basis: 'Iannello straw poll, 1 Jan 2026: the unsearched 39.5-40.0 S section' },
  { id: 'eof-lead-1', name: 'This map, evidence-based end of flight, lead 1', p: [-39.58, 85.34], basis: 'sources/end-of-flight.md' },
  { id: 'stead-lanl', name: 'Stead / LANL (2014) sound, back-projected to the arc', p: [-40.95, 81.63], basis: 'HA01 arrival ~00:51:58, bearing 246.9 deg (LA-UR-14-24972, -28179)', sound: { event: 'stead-246.9' } },
  { id: 'kadri-306', name: 'Kadri (2024) 306 deg signal, where its bearing meets the arc', p: [-25.76, 101.35], basis: 'HA01 00:54:30, bearing 306.18 deg (Sci. Rep. 14:10102, Table 1)', sound: { event: 'k24-005430-306' } },
  { id: 'kadri-2017-E2', name: 'Kadri (2017) E2', p: [-43.487, 94.469], basis: 'HA01 00:50:00, bearing 234.6 deg (Sci. Rep. 7:13949)', sound: { event: 'k17-E2' } },
];
const rows = [];
for (const c of CANDS) {
  if (c.p[1] == null) c.p[1] = arcLon(c.p[0]);
  const a = nearestArc(c.p), row = { id: c.id, name: c.name, basis: c.basis, lat: c.p[0], lon: +c.p[1].toFixed(2), from_arc: a, reachable_after_fuel_exhaustion: a.nm <= 140, fit: a.nm <= 140 ? fitAt(a.arc_lat) : 'more than 140 NM from the 7th arc: beyond any unpowered glide after fuel exhaustion (ATSB 2015 outer bound; Ulich et al. 2020)', ...disk(c.p, 25) };
  if (c.sound && c.sound.event) row.sound = hev(c.sound.event); if (c.sound && c.sound.see) row.sound = HR.anderson.verdict;
  rows.push(row);
}
// DrB's "within 25 NM of the arc, outside 33-39 S": share of the remaining probability in the near-arc strip by band (both posteriors)
const strips = (() => { const res = {}; for (const k in POST) { const P = POST[k], b = { 'north of 33 S': 0, '33-39 S': 0, 'south of 39 S': 0, total_near: 0 };
  for (let r = 0; r < GH; r++) { const lat = GN0 - (r + 0.5) * ST; const al = arcLon(lat); if (al == null) continue;
    for (let c = 0; c < GW; c++) { const v = P[r * GW + c]; if (!v) continue; const lon = GW0 + (c + 0.5) * ST;
      if (Math.abs(lon - al) * 111.2 * Math.cos(lat * rad) > 80) continue;   // quick prefilter
      const d = nearestArc([lat, lon]).km; if (d > 25 * NM) continue; b.total_near += v; b[lat > -33 ? 'north of 33 S' : lat > -39 ? '33-39 S' : 'south of 39 S'] += v; } }
  for (const q in b) b[q] = +(b[q] / norm[k]).toFixed(3); res[k] = b; } return res; })();
// along-arc profile of the flexible-path fit (each 0.5 deg row weighted by its arc length), by band, 20-41 S as the combined model
const profile = Object.fromEntries(MODES.map(m => { const b = { '20-33 S': 0, '33-36.5 S': 0, '36.5-39.5 S': 0, '39.5-41 S': 0 }; let t = 0;
  for (const r of AL.rows) { if (r.lat > -20 || r.lat < -41) continue; const len = gc([r.lat + 0.25, arcLon(r.lat + 0.25)], [r.lat - 0.25, arcLon(r.lat - 0.25)]), w = Math.exp(-(r[m].J - best[m]) / 2) * len;
    t += w; b[r.lat > -33 ? '20-33 S' : r.lat > -36.5 ? '33-36.5 S' : r.lat > -39.5 ? '36.5-39.5 S' : '39.5-41 S'] += w; }
  for (const q in b) b[q] = +(b[q] / t).toFixed(3); return [m, b]; }));
console.log('profile', JSON.stringify(profile));
const out = { built: new Date().toISOString().slice(0, 10), script: 'src/candidates.js', best_J: best, along_arc_profile_20_41: profile, rows, near_arc_strips_25nm: strips,
  notes: { fit: 'LR vs best = exp(-(J-Jbest)/2): the relative satellite likelihood of the best path ending at that arc latitude (with the manoeuvre cost for mu10/air10).', grids: 'Posteriors are the mean of 800 global draws; share = fraction of the whole remaining probability inside 25 km.' } };
fs.writeFileSync(path.join(ROOT, 'sources', 'candidates.json'), JSON.stringify(out, null, 1) + '\n');
for (const r of rows) console.log(r.id.padEnd(18), String(r.lat).padEnd(8), String(r.lon).padEnd(7), 'arc', r.from_arc.nm + 'NM', r.fit && r.fit.mu0 ? MODES.map(m => m + ' ' + r.fit[m].J + ' (' + r.fit[m].lr_vs_best + ')').join(' ') : 'no fit row', '|', JSON.stringify(r.searched_share), '|', JSON.stringify(r.remaining_probability));
console.log('strips', JSON.stringify(strips));
