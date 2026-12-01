// Heat test (sources/heat-2014.md): could a geostationary infrared imager have seen a fire on the 7th arc at the end of
// flight (~00:19 UTC 8 March 2014)? MTSAT-2 (145°E) gridded IR from Chiba University CEReS, free: 3.7 µm (IR4, the fire
// channel), 10.8 µm (IR1) and 12.0 µm (IR2). The images that cover the arc in 23:30-01:30 UTC (hh:14 southern half disc,
// hh:32 full disc) on the night of 7/8 March, and the same slots on 13 baseline nights (1-6 and 9-15 March 2014).
//   1. clear sky: IR1 within 2 K of the warmest IR1 of all ~70 night images at that pixel (the clear-sea reference), and all
//      8 neighbours clear too (one-pixel cloud-edge buffer)
//   2. spatial anomaly A = (T3.7 - T10.8) minus the median of clear pixels around it (30x30-pixel block), in units of the
//      block's robust sigma; temporal jump J = change of T3.7 since the previous image (same pixel, both clear) minus the
//      band-wide median change (removes the dawn warming)
//   3. candidate: A >= 4 sigma and A >= 1.5 K and (first image of the night, or J >= 1.5 K)
//   4. false-alarm rate: candidate counts on the baseline nights; synthetic fires injected into the 8 March images
//   5. minimum fire size: the 3.7 µm brightness rise the detector needs, converted with Planck to a fire fraction of the
//      MTSAT-2 footprint at that latitude (fire 800-1200 K)
//   node src/heat-2014.js   -> sources/heat-2014.json
'use strict';
const fs = require('fs'), path = require('path'), M = require('./mtsat2');
const ROOT = path.join(__dirname, '..'), rad = Math.PI / 180, END = Date.UTC(2014, 2, 8, 0, 19, 29);
const TARGET = '20140308', BASE = ['20140301', '20140302', '20140303', '20140304', '20140305', '20140306', '20140309', '20140310', '20140311', '20140312', '20140313', '20140314', '20140315'];
// Files in the window: hh:01 and 23:14 are northern half discs (DK02, they do not reach the arc), hh:14 at 00 UTC is the
// southern half disc (DK03), hh:32 full discs (DK01). There is no 01:14 southern scan in the archive. So four scans per
// night reach the arc: 23:32, 00:14, 00:32, 01:32 (they pass 20-40°S about 18-22 / 7-11 minutes after the file time).
const SLOTS = ['2332', '0014', '0032', '0132'];
const CFG = { clear_k: 2.0, a_sigma: 4, a_min_k: 1.5, j_min_k: 1.5, tile: 10, lat_from: 20, lat_to: 40, bands_km: [50, 150] };
const stampsFor = n => { const d = new Date(Date.UTC(+n.slice(0, 4), +n.slice(4, 6) - 1, +n.slice(6, 8) - 1)).toISOString().slice(0, 10).replace(/-/g, '');
  return SLOTS.map(s => (s >= '2000' ? d : n) + s); };
const { NR, NC } = M, NP = NR * NC;

// ---- arc geometry: distance (km) from the ATSB reference 7th arc and the arc latitude of the nearest point
const arc = JSON.parse(fs.readFileSync(path.join(ROOT, 'layers', 'arc7.geojson'), 'utf8')).features.find(f => f.properties.layer === 'arc7-atsb-reference').geometry.coordinates;
const DIST = new Float32Array(NP).fill(1e9), ALAT = new Float32Array(NP).fill(NaN), SIDE = new Int8Array(NP);
for (let r = 0; r < NR; r++) { const la = M.latOf(r), kx = 111.32 * Math.cos(la * rad);
  const near = arc.filter(p => Math.abs(p[1] - la) < 2.2);
  for (let c = 0; c < NC; c++) { const lo = M.lonOf(c); let best = 1e9, bl = NaN, sd = 0;
    for (let i = 1; i < near.length; i++) { const [x0, y0] = near[i - 1], [x1, y1] = near[i];
      const ax = (x0 - lo) * kx, ay = (y0 - la) * 110.57, bx = (x1 - lo) * kx, by = (y1 - la) * 110.57, dx = bx - ax, dy = by - ay;
      const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy))), d = Math.hypot(ax + t * dx, ay + t * dy);
      if (d < best) { best = d; bl = y0 + t * (y1 - y0); sd = Math.sign(ax * dy - ay * dx); } }
    DIST[r * NC + c] = best; ALAT[r * NC + c] = bl; SIDE[r * NC + c] = sd; } }
const inBand = (i, km) => DIST[i] <= km && -ALAT[i] >= CFG.lat_from && -ALAT[i] <= CFG.lat_to;
const BAND = CFG.bands_km.map(km => { const a = []; for (let i = 0; i < NP; i++) if (inBand(i, km)) a.push(i); return a; });
const WIDE = BAND[BAND.length - 1];

// ---- images
const nights = [TARGET, ...BASE].map(n => ({ night: n, imgs: stampsFor(n).map(s => { const im = M.read(s); return im ? im : { stamp: s, missing: true }; }) }));
const all = nights.flatMap(n => n.imgs.filter(i => !i.missing));
console.log('images read:', all.length, 'missing:', nights.flatMap(n => n.imgs.filter(i => i.missing).map(i => i.stamp)).join(' '));
// clear-sea reference: warmest IR1 per pixel over all night images
const TCLR = new Float32Array(NP).fill(-Infinity);
for (const im of all) { const t = im.bt.IR1; for (let i = 0; i < NP; i++) if (t[i] > TCLR[i]) TCLR[i] = t[i]; }
function clearMask(im) {
  const t = im.bt.IR1, ok = new Uint8Array(NP), out = new Uint8Array(NP);
  for (let i = 0; i < NP; i++) ok[i] = t[i] >= TCLR[i] - CFG.clear_k && Number.isFinite(im.bt.IR4[i]) ? 1 : 0;
  for (let r = 1; r < NR - 1; r++) for (let c = 1; c < NC - 1; c++) { const i = r * NC + c; if (!ok[i]) continue; let all8 = 1;
    for (let dr = -1; dr <= 1 && all8; dr++) for (let dc = -1; dc <= 1; dc++) if (!ok[i + dr * NC + dc]) { all8 = 0; break; } out[i] = all8; }
  return out;
}
const med = a => { if (!a.length) return NaN; const s = Float64Array.from(a).sort(); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const rsig = (a, m) => 1.4826 * med(a.map(v => Math.abs(v - m)));
// spatial anomaly of (T3.7 - T10.8) against the clear-pixel median of the surrounding 3x3 tiles (30x30 pixels)
function anomaly(im, clr) {
  const T = CFG.tile, TR = Math.ceil(NR / T), TC = Math.ceil(NC / T), dif = new Float32Array(NP), A = new Float32Array(NP).fill(NaN), S = new Float32Array(NP).fill(NaN);
  for (let i = 0; i < NP; i++) dif[i] = im.bt.IR4[i] - im.bt.IR1[i];
  const tiles = Array.from({ length: TR * TC }, () => []);
  for (let r = 0; r < NR; r++) for (let c = 0; c < NC; c++) { const i = r * NC + c; if (clr[i]) tiles[((r / T) | 0) * TC + ((c / T) | 0)].push(dif[i]); }
  for (let tr = 0; tr < TR; tr++) for (let tc = 0; tc < TC; tc++) {
    const pool = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const q = (tr + a) * TC + tc + b; if (tr + a >= 0 && tr + a < TR && tc + b >= 0 && tc + b < TC) pool.push(...tiles[q]); }
    if (pool.length < 60) continue; const m = med(pool), s = Math.max(rsig(pool, m), 0.15);
    for (let r = tr * T; r < Math.min(NR, tr * T + T); r++) for (let c = tc * T; c < Math.min(NC, tc * T + T); c++) { const i = r * NC + c; if (clr[i]) { A[i] = dif[i] - m; S[i] = s; } } }
  return { A, S };
}
// ---- Planck at 3.75 µm (MTSAT-2 IR4 centre ~3.7-3.8 µm)
const LAM = 3.75, C2 = 14388;
const B = T => 1 / (Math.pow(LAM, 5) * (Math.exp(C2 / (LAM * T)) - 1)), Binv = b => C2 / (LAM * Math.log(1 + 1 / (b * Math.pow(LAM, 5))));
const fireFrac = (Tb, dT, Tf) => (B(Tb + dT) - B(Tb)) / (B(Tf) - B(Tb));

// ---- run the detector on one night
function runNight(n, inject) {
  const out = { night: n.night, images: [], cands: [] }; let prev = null;
  for (const im0 of n.imgs) {
    if (im0.missing) { out.images.push({ stamp: im0.stamp, missing: true }); continue; }
    let im = im0;
    if (inject && inject[im0.stamp]) { const IR4 = im0.bt.IR4.slice(); for (const f of inject[im0.stamp]) { const Tb = IR4[f.i]; IR4[f.i] = Binv(B(Tb) + f.p * (B(f.Tf) - B(Tb))); } im = { ...im0, bt: { ...im0.bt, IR4 } }; }
    const clr = clearMask(im), { A, S } = anomaly(im, clr);
    // temporal jump: T3.7 change since the previous image, minus the band median change
    let J = null;
    if (prev) { J = new Float32Array(NP).fill(NaN); const dd = []; for (const i of WIDE) if (clr[i] && prev.clr[i]) dd.push(im.bt.IR4[i] - prev.im.bt.IR4[i]);
      const m = med(dd); for (const i of WIDE) if (clr[i] && prev.clr[i]) J[i] = im.bt.IR4[i] - prev.im.bt.IR4[i] - m; }
    const rec = { stamp: im.stamp, disc: im.disc }, Av = [], Jv = [];
    CFG.bands_km.forEach((km, bi) => { const b = BAND[bi]; let c = 0; for (const i of b) if (clr[i]) c++; rec['clear_frac_' + km + 'km'] = +(c / b.length).toFixed(3); });
    for (const i of WIDE) { if (Number.isFinite(A[i])) Av.push(A[i] / S[i]); if (J && Number.isFinite(J[i])) Jv.push(J[i]); }
    rec.sigma_A_k = +med(WIDE.filter(i => Number.isFinite(S[i])).map(i => S[i])).toFixed(3);
    rec.sigma_J_k = Jv.length ? +rsig(Jv, med(Jv)).toFixed(3) : null;
    const t30 = M.scanTime(im, -30, 97.4), t20 = M.scanTime(im, -20, 104.5), t40 = M.scanTime(im, -40, 84.1);
    rec.scan_utc = { at_20S: new Date(t20).toISOString().slice(11, 19), at_30S: new Date(t30).toISOString().slice(11, 19), at_40S: new Date(t40).toISOString().slice(11, 19) };
    for (const i of WIDE) { if (!Number.isFinite(A[i])) continue;
      const a = A[i], s = S[i], j = J ? J[i] : null;
      if (a >= CFG.a_sigma * s && a >= CFG.a_min_k && (!prev || (Number.isFinite(j) && j >= CFG.j_min_k))) {
        // distance to the nearest cloudy (non-clear) pixel, in pixels (~4 km)
        const r = (i / NC) | 0, c = i % NC; let dc = 99; for (let rr = -8; rr <= 8; rr++) for (let cc = -8; cc <= 8; cc++) { const q = (r + rr) * NC + c + cc; if (q >= 0 && q < NP && !clr[q]) dc = Math.min(dc, Math.max(Math.abs(rr), Math.abs(cc))); }
        out.cands.push({ stamp: im.stamp, i, lat: +M.latOf(r).toFixed(2), lon: +M.lonOf(c).toFixed(2), arc_lat: +(-ALAT[i]).toFixed(2), dist_km: +DIST[i].toFixed(0), in50: DIST[i] <= 50,
          A_k: +a.toFixed(2), A_sigma: +(a / s).toFixed(1), J_k: j == null ? null : +j.toFixed(2), T37: +im.bt.IR4[i].toFixed(2), T11: +im.bt.IR1[i].toFixed(2), cloud_px: dc }); } }
    out.images.push(rec); prev = { im, clr };
  }
  return out;
}
const res = nights.map(n => runNight(n));
const T = res[0], Bn = res.slice(1);
const cnt = (r, b50) => r.cands.filter(c => !b50 || c.in50).length;
const stats = a => { const m = a.reduce((s, v) => s + v, 0) / a.length; return { mean: +m.toFixed(2), sd: +Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / a.length).toFixed(2), min: Math.min(...a), max: Math.max(...a) }; };
// persistence: is a target candidate pixel (or a neighbour) also a candidate on any baseline night?
const basePix = new Set(); for (const r of Bn) for (const c of r.cands) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) basePix.add(c.i + a * NC + b);
for (const c of T.cands) c.also_on_baseline_night = basePix.has(c.i);

// ---- synthetic fires: inject into clear band pixels of the 8 March 00:14 image (the only scan after 00:19 that passes the
// arc within ~6 minutes) and the 00:32 image; count how many the detector recovers
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const SIZES = [100, 300, 1000, 3000, 10000], TF = 1000, inj = [];
for (const stamp of [TARGET + '0014', TARGET + '0032']) {
  const im = nights[0].imgs.find(x => x.stamp === stamp); if (!im || im.missing) continue;
  const clr = clearMask(im), pool = BAND[0].filter(i => clr[i]), rnd = rng(7);
  for (const m2 of SIZES) { const picks = []; for (let k = 0; k < 150 && pool.length; k++) picks.push(pool[(rnd() * pool.length) | 0]);
    const fires = picks.map(i => { const la = M.latOf((i / NC) | 0), lo = M.lonOf(i % NC), pa = M.pixelArea(la, lo).area_km2 * 1e6; return { i, p: m2 / pa, Tf: TF }; });
    const r = runNight({ night: TARGET, imgs: nights[0].imgs }, { [stamp]: fires }), hit = new Set(r.cands.filter(c => c.stamp === stamp).map(c => c.i));
    // the temporal test needs the pixel clear in the previous scan too; report recovery for those pixels separately
    const k = nights[0].imgs.findIndex(x => x.stamp === stamp), pclr = k > 0 && !nights[0].imgs[k - 1].missing ? clearMask(nights[0].imgs[k - 1]) : null;
    const both = picks.filter(i => pclr && pclr[i]);
    inj.push({ image: stamp, fire_m2: m2, fire_K: TF, injected: picks.length, recovered: picks.filter(i => hit.has(i)).length, rate: +(picks.filter(i => hit.has(i)).length / picks.length).toFixed(2),
      injected_clear_in_previous_scan: both.length, rate_clear_in_previous_scan: both.length ? +(both.filter(i => hit.has(i)).length / both.length).toFixed(2) : null }); } }

// ---- minimum detectable fire per arc latitude (the detector's own thresholds on the 8 March 00:14 image)
const im14 = nights[0].imgs.find(x => x.stamp === TARGET + '0014'), clr14 = clearMask(im14), an14 = anomaly(im14, clr14);
const minFire = [];
for (let lat = CFG.lat_from; lat <= CFG.lat_to; lat += 2.5) {
  const px = BAND[0].filter(i => Math.abs(-ALAT[i] - lat) <= 1.25), cl = px.filter(i => clr14[i]);
  const Tb = med(cl.map(i => im14.bt.IR4[i])), sg = med(cl.filter(i => Number.isFinite(an14.S[i])).map(i => an14.S[i]));
  const arcPt = arc.reduce((b, p) => Math.abs(p[1] + lat) < Math.abs(b[1] + lat) ? p : b), pa = M.pixelArea(-lat, arcPt[0]);
  const dT = Number.isFinite(sg) ? Math.max(CFG.a_sigma * sg, CFG.a_min_k) : null;
  minFire.push({ arc_lat: -lat, lon: arcPt[0], view_zenith_deg: +pa.vza.toFixed(1), footprint_km2: +pa.area_km2.toFixed(1), clear_frac_00_14: +(cl.length / px.length).toFixed(2),
    background_T37_K: Number.isFinite(Tb) ? +Tb.toFixed(1) : null, needed_rise_K: dT == null ? null : +dT.toFixed(2),
    min_fire_m2: dT == null || !Number.isFinite(Tb) ? null : Object.fromEntries([800, 1000, 1200].map(tf => ['at_' + tf + 'K', Math.round(fireFrac(Tb, dT, tf) * pa.area_km2 * 1e6)])) });
}
const out = {
  built: new Date().toISOString().slice(0, 10),
  data: { satellite: 'MTSAT-2 (JMA), sub-satellite point 145.0°E', archive: 'Chiba University CEReS gridded MTSAT-2 V2.0 (ftp://mtsat-1r.cr.chiba-u.ac.jp/pub/MTSAT-2/gridded_V2.0/), 0.04° grid',
    channels: { IR4: '3.7 µm shortwave IR (fire channel)', IR1: '10.8 µm window', IR2: '12.0 µm split window (read, not used in the detector)' },
    slots: SLOTS, nights_target: TARGET, nights_baseline: BASE, end_of_flight_utc: new Date(END).toISOString() },
  config: CFG,
  target: { images: T.images, candidates_50km: cnt(T, true), candidates_150km: cnt(T, false), candidates: T.cands },
  baseline: { per_night: Bn.map(r => ({ night: r.night, candidates_50km: cnt(r, true), candidates_150km: cnt(r, false), images: r.images.length, missing: r.images.filter(x => x.missing).map(x => x.stamp) })),
    stats_50km: stats(Bn.map(r => cnt(r, true))), stats_150km: stats(Bn.map(r => cnt(r, false))),
    // the full list (~2,900 points) is too big for this file; summaries instead
    candidates_by_scan_150km: Object.fromEntries(SLOTS.map(s => [s, Bn.reduce((a, r) => a + r.cands.filter(c => c.stamp.endsWith(s)).length, 0)])),
    candidates_by_cloud_distance_px_150km: (() => { const m = {}; for (const r of Bn) for (const c of r.cands) { const k = c.cloud_px >= 9 ? 'none within 8' : String(c.cloud_px); m[k] = (m[k] || 0) + 1; } return m; })() },
  synthetic: inj, min_fire: minFire,
};
// false alarms per clear pixel-scan: the fair comparison, because a cloudier night has fewer chances to false-alarm
const clearScans = (r, bi) => r.images.filter(x => !x.missing).reduce((s, x) => s + x['clear_frac_' + CFG.bands_km[bi] + 'km'] * BAND[bi].length, 0);
CFG.bands_km.forEach((km, bi) => {
  const cs = Bn.map(r => clearScans(r, bi)), cc = Bn.map(r => cnt(r, bi === 0)), tot = cs.reduce((a, b) => a + b, 0), totc = cc.reduce((a, b) => a + b, 0);
  const rate = totc / tot, tcs = clearScans(T, bi);
  out.baseline['false_alarm_per_1000_clear_pixel_scans_' + km + 'km'] = +(1000 * rate).toFixed(2);
  out.baseline.per_night.forEach((p, k) => { p['clear_pixel_scans_' + km + 'km'] = Math.round(cs[k]); });
  out.target['clear_pixel_scans_' + km + 'km'] = Math.round(tcs);
  out.target['expected_false_alarms_' + km + 'km'] = +(rate * tcs).toFixed(1);
  out.target['band_pixels_' + km + 'km'] = BAND[bi].length;
});
const rank = (k, b50) => 1 + Bn.filter(r => cnt(r, b50) >= cnt(T, b50)).length;
out.target.rank_50km = `${rank(0, true)} of ${Bn.length + 1} (1 = most candidates)`; out.target.rank_150km = `${rank(0, false)} of ${Bn.length + 1}`;
fs.writeFileSync(path.join(ROOT, 'sources', 'heat-2014.json'), JSON.stringify(out, null, 1) + '\n');
console.log('target candidates 50/150 km:', cnt(T, true), cnt(T, false), '| baseline 50 km', JSON.stringify(out.baseline.stats_50km), '150 km', JSON.stringify(out.baseline.stats_150km));
console.log('target images', JSON.stringify(T.images)); console.log('synthetic', JSON.stringify(inj)); console.log('min fire', JSON.stringify(minFire));
console.log('target cands', JSON.stringify(T.cands.slice(0, 30)));
