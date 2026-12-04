// The satellite data along the whole 7th arc, without an autopilot assumption (sources/arc-likelihood.md).
// The aircraft is put exactly on the measured BTO arcs at 19:41, 20:41, 21:41, 22:41, 00:11 and 00:19:29 (the end point E,
// the grid variable). Between them it flies great circles at constant ground speed: any track, any speed within what a 777
// can fly (ground speed 280-570 kt), and the 19:41 point must be reachable from the last radar point (18:22:12). The BFOs
// at 19:41, 20:41, 21:41, 22:41, 23:14 (on the 22:41-00:11 leg) and 00:11 are then predicted with the published model
// (src/flight-paths.js: JON Eq. 2, bias 150 Hz, noise 7 Hz) using the leg velocities (the mean of the two legs at an arc).
// For each E the four free arc positions are fitted, with three costs for manoeuvring:
//   mu 0: none (fully flexible: the most the data allows);
//   mu 1: (track change / 10 deg)^2 + (speed change / 30 kt)^2 at every arc (manoeuvres allowed but not free);
//   mu 10: the same x 10 (close to a steady path).
// Reported per E: the best BFO chi-square, the total turning and speed change the best path needs.
//   node src/arc-likelihood.js   -> sources/arc-likelihood.json
'use strict';
const fs = require('fs'), path = require('path');
const FP = require('./flight-paths');
const ROOT = path.join(__dirname, '..');
const rad = Math.PI / 180, KT = 0.514444, H = 35000 * 0.3048 / 1000;
const t = s => FP.secs(s);
const M = Object.fromEntries(FP.MEAS.map(m => [m.time_utc, m]));
const ARCS = ['19:41:03', '20:41:05', '21:41:27', '22:41:22', '24:11:00', '24:19:29'].map(k => ({ k, t: t(k), bto: M[k].bto_us }));
const BFO_AT = ['19:41:03', '20:41:05', '21:41:27', '22:41:22', '23:14:03', '24:11:00'].map(k => ({ k, t: t(k), bfo: M[k].bfo_hz }));
const BIAS = 150, SD = 7, GS_LO = 280, GS_HI = 570;
const RADAR = { t: t('18:22:12'), lat: 6.5777, lon: 96.3408 };
// longitude on an arc at a given latitude (BTO rises with distance from the satellite's sub-point near 64.5 E)
function arcLon(k, lat) { const A = ARCS[k]; let lo = 66, hi = 140; const f = lo2 => FP.bto(A.t, lat, lo2, H) - A.bto; if (f(lo) > 0 || f(hi) < 0) return null;
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (f(m) > 0) hi = m; else lo = m; } return (lo + hi) / 2; }
// tabulated once per arc (0.01 deg), interpolated in the fit
const TAB = { lat0: 15, step: 0.01, n: 6001, arcs: [] };
function buildTab() { for (let k = 0; k < 6; k++) { const a = new Float64Array(TAB.n); for (let i = 0; i < TAB.n; i++) { const v = arcLon(k, TAB.lat0 - i * TAB.step); a[i] = v == null ? NaN : v; } TAB.arcs.push(a); } }
function arcLonT(k, lat) { const f = (TAB.lat0 - lat) / TAB.step, i = Math.floor(f); if (i < 0 || i + 1 >= TAB.n) return null; const a = TAB.arcs[k], v = a[i] + (f - i) * (a[i + 1] - a[i]); return isNaN(v) ? null : v; }
const gc = (la1, lo1, la2, lo2) => FP.gcKm(lo1, la1, lo2, la2), brg = (la1, lo1, la2, lo2) => FP.bearing(lo1, la1, lo2, la2);
// a point a fraction f along the great circle
function along(la1, lo1, la2, lo2, f) { const d = gc(la1, lo1, la2, lo2), b = brg(la1, lo1, la2, lo2); const [lo, la] = FP.step(lo1, la1, b, d * f); return { lat: la, lon: lo }; }
const vec = (trk, gs) => [gs * Math.cos(trk * rad), gs * Math.sin(trk * rad)], unvec = v => ({ gs: Math.hypot(v[0], v[1]), trk: (Math.atan2(v[1], v[0]) / rad + 360) % 360 });
const dTrk = (a, b) => { let d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

// EARLY (default on): the path also starts at the last radar point, flies N571 at v1 to a turn between 18:25:30 and 18:39:53
// (as src/flight-paths.js), then a straight leg to the 19:41 point; the 18:25:27 and 18:39:58 BFOs are added. The first turn
// is free (it is known to have happened); everything after it costs as above. --no-early: start at 19:41 (only reachability).
const EARLY = !process.argv.includes('--no-early'), T_LO = FP.T_LO, T_HI = FP.T_HI;
const EB = [{ k: '18:25:27', t: t('18:25:27'), bfo: M['18:25:27'].bfo_hz }, { k: '18:39:58', t: t('18:39:58'), bfo: M['18:39:58'].bfo_hz }];
// ERA5 wind at FL350 (238 hPa), for the air-frame cost: autopilot holds air speed and heading/track, not ground speed
let WX = null; const P350 = 238.4;
function airLeg(la1, lo1, t1, la2, lo2, t2, gs, trk) { if (!WX) return null; const m = along(la1, lo1, la2, lo2, 0.5), w = WX((t1 + t2) / 2, m.lat, m.lon, P350);
  const g = vec(trk, gs), a = [g[0] - w.v / KT, g[1] - w.u / KT]; return unvec(a); }   // [north, east] kt; wind u east, v north (m/s)
function evalPath(x, E) {
  const lats = x.slice(0, 5), P = []; for (let k = 0; k < 5; k++) { const lon = arcLonT(k, lats[k]); if (lon == null) return null; P.push({ lat: lats[k], lon, t: ARCS[k].t }); }
  P.push({ lat: E.lat, lon: E.lon, t: ARCS[5].t });
  const legs = []; let pen = 0;
  for (let k = 0; k < 5; k++) { const a = P[k], b = P[k + 1], d = gc(a.lat, a.lon, b.lat, b.lon), dt = (b.t - a.t) / 3600, gs = d / 1.852 / dt;
    const mid = along(a.lat, a.lon, b.lat, b.lon, 0.5), tm = (brg(mid.lat, mid.lon, b.lat, b.lon) + 360) % 360;
    legs.push({ gs, trk0: brg(a.lat, a.lon, b.lat, b.lon), trk1: (brg(b.lat, b.lon, a.lat, a.lon) + 180) % 360, air: airLeg(a.lat, a.lon, a.t, b.lat, b.lon, b.t, gs, tm) });
    if (gs < GS_LO) pen += ((GS_LO - gs) / 10) ** 2; if (gs > GS_HI) pen += ((gs - GS_HI) / 10) ** 2; }
  let chi = 0; const res = [], velAt = {}; let early = null;
  if (EARLY) {
    const fT = Math.max(0, Math.min(1, x[5])), v1 = x[6], tT = T_LO + fT * (T_HI - T_LO); pen += ((x[5] - fT) * 20) ** 2; if (v1 < 380) pen += ((380 - v1) / 10) ** 2; if (v1 > 540) pen += ((v1 - 540) / 10) ** 2;
    const Q = FP.preTurn(tT, v1), d = gc(Q.lat, Q.lon, P[0].lat, P[0].lon), gs0 = d / 1.852 / ((P[0].t - tT) / 3600);
    if (gs0 < GS_LO) pen += ((GS_LO - gs0) / 10) ** 2; if (gs0 > GS_HI) pen += ((gs0 - GS_HI) / 10) ** 2;
    const m0 = along(Q.lat, Q.lon, P[0].lat, P[0].lon, 0.5), l0 = { gs: gs0, trk0: brg(Q.lat, Q.lon, P[0].lat, P[0].lon), trk1: (brg(P[0].lat, P[0].lon, Q.lat, Q.lon) + 180) % 360,
      air: airLeg(Q.lat, Q.lon, tT, P[0].lat, P[0].lon, P[0].t, gs0, (brg(m0.lat, m0.lon, P[0].lat, P[0].lon) + 360) % 360) };
    const a = FP.preTurn(EB[0].t, v1), r1 = FP.bfoParts(EB[0].t, a.lat, a.lon, H, a.trk, v1 * KT).sum + BIAS - EB[0].bfo;
    const f = (EB[1].t - tT) / (P[0].t - tT), q = along(Q.lat, Q.lon, P[0].lat, P[0].lon, f), tq = (brg(q.lat, q.lon, P[0].lat, P[0].lon) + 360) % 360;
    const r2 = FP.bfoParts(EB[1].t, q.lat, q.lon, H, tq, gs0 * KT).sum + BIAS - EB[1].bfo;
    chi += (r1 / SD) ** 2 + (r2 / SD) ** 2; res.push({ time: EB[0].k, res: +r1.toFixed(1) }, { time: EB[1].k, res: +r2.toFixed(1) });
    early = { turn_utc: FP.hhmm(tT), v1_kt: +v1.toFixed(0), leg_to_1941_gs_kt: +gs0.toFixed(0), leg: l0 };
    const u = vec(l0.trk1, l0.gs), w = vec(legs[0].trk0, legs[0].gs); velAt[0] = unvec([(u[0] + w[0]) / 2, (u[1] + w[1]) / 2]);
  } else {
    const reach = gc(RADAR.lat, RADAR.lon, P[0].lat, P[0].lon) / 1.852 / ((P[0].t - RADAR.t) / 3600); if (reach > GS_HI) pen += ((reach - GS_HI) / 10) ** 2;
    velAt[0] = { trk: legs[0].trk0, gs: legs[0].gs };
  }
  for (let k = 1; k < 5; k++) { const u = vec(legs[k - 1].trk1, legs[k - 1].gs), w = vec(legs[k].trk0, legs[k].gs); velAt[k] = unvec([(u[0] + w[0]) / 2, (u[1] + w[1]) / 2]); }
  for (const B of BFO_AT) {
    let la, lo, v;
    if (B.k === '23:14:03') { const a = P[3], b = P[4], f = (B.t - a.t) / (b.t - a.t), q = along(a.lat, a.lon, b.lat, b.lon, f); la = q.lat; lo = q.lon; v = { trk: (brg(la, lo, b.lat, b.lon) + 360) % 360, gs: legs[3].gs }; }
    else { const k = ARCS.findIndex(A => A.k === B.k); la = P[k].lat; lo = P[k].lon; v = velAt[k]; }
    const pred = FP.bfoParts(B.t, la, lo, H, v.trk, v.gs * KT).sum + BIAS, r = pred - B.bfo; chi += (r / SD) ** 2; res.push({ time: B.k, res: +r.toFixed(1) });
  }
  let turn = 0, spd = 0, cost = 0; const turns = [];
  if (early) { const dt = dTrk(early.leg.trk1, legs[0].trk0), ds = Math.abs(legs[0].gs - early.leg.gs); turn += dt; spd += ds; turns.push(+dt.toFixed(1)); cost += (dt / 10) ** 2 + (ds / 30) ** 2; }
  for (let k = 1; k < 5; k++) { const dt = dTrk(legs[k - 1].trk1, legs[k].trk0), ds = Math.abs(legs[k].gs - legs[k - 1].gs); turn += dt; spd += ds; turns.push(+dt.toFixed(1)); cost += (dt / 10) ** 2 + (ds / 30) ** 2; }
  // air frame: change of heading and true air speed between consecutive legs (mid-leg values; a steady autopilot mode gives
  // small changes here even where the ground track bends or the ground speed changes with the wind)
  let acost = 0, ahdg = 0, atas = 0; const AL = [...(early ? [early.leg] : []), ...legs].map(l => l.air).filter(Boolean);
  for (let k = 1; k < AL.length; k++) { const dh = dTrk(AL[k - 1].trk, AL[k].trk), dv = Math.abs(AL[k].gs - AL[k - 1].gs); ahdg += dh; atas += dv; acost += (dh / 10) ** 2 + (dv / 30) ** 2; }
  const tas = AL.map(l => +l.gs.toFixed(0)), hdg = AL.map(l => +l.trk.toFixed(1));
  if (early) delete early.leg;
  return { chi, pen, turn, spd, cost, acost, ahdg, atas, tas, hdg, turns, legs: legs.map(l => +l.gs.toFixed(0)), P, res, early };
}
function nelderMead(f, x0, step, iters = 600) {
  let S = [x0, ...x0.map((_, i) => x0.map((v, j) => v + (i === j ? step : 0)))].map(x => [x, f(x)]);
  for (let it = 0; it < iters; it++) { S.sort((a, b) => a[1] - b[1]); const n = x0.length, c = x0.map((_, j) => S.slice(0, n).reduce((s, p) => s + p[0][j], 0) / n), w = S[n];
    const pt = a => c.map((v, j) => v + a * (w[0][j] - v)), r = pt(-1), fr = f(r);
    if (fr < S[0][1]) { const e = pt(-2), fe = f(e); S[n] = fe < fr ? [e, fe] : [r, fr]; }
    else if (fr < S[n - 1][1]) S[n] = [r, fr];
    else { const k = pt(0.5), fk = f(k); if (fk < w[1]) S[n] = [k, fk]; else S = S.map((p, i) => i ? [S[0][0].map((v, j) => v + 0.5 * (p[0][j] - v)), 0] : p).map(p => [p[0], f(p[0])]); }
    if (Math.abs(S[n][1] - S[0][1]) < 1e-7 && it > 100) break; }
  S.sort((a, b) => a[1] - b[1]); return S[0];
}
function fitEnd(E, mu, frame = 'ground') {
  const J = x => { const r = evalPath(x, E); return r ? r.chi + r.pen + mu * (frame === 'air' ? r.acost : r.cost) : 1e9; };
  let best = null;
  // starts: 19:41 latitudes from 4 N to 8 S (arc 2 runs north-south near 93-95 E), straight-line guesses to E
  for (const l0 of [4, 2, 0, -2, -4, -6, -8]) for (const bend of [-3, 0, 3]) {
    const x0 = [0, 1, 2, 3, 4].map(k => { const f = [0, 1, 2, 3, 4.5][k] / 4.64; return l0 + (E.lat - l0) * f + bend * Math.sin(Math.PI * f); });
    for (const xe of EARLY ? [[0.2, 480], [0.5, 480], [0.85, 480], [0.5, 520]] : [[]]) { const x1 = [...x0, ...xe];
      if (J(x1) >= 1e9) continue; let s = nelderMead(J, x1, 1); s = nelderMead(J, s[0], 0.2); s = nelderMead(J, s[0], 0.05); if (!best || s[1] < best[1]) best = s; } }
  if (!best) return null;
  const r = evalPath(best[0], E);
  return { J: +best[1].toFixed(2), chi_bfo: +r.chi.toFixed(2), early: r.early, arc2_lat: +best[0][0].toFixed(2), speed_penalty: +r.pen.toFixed(2), total_turn_deg: +r.turn.toFixed(1), turns_deg: r.turns, total_speed_change_kt: +r.spd.toFixed(0), leg_gs_kt: r.legs,
    air_heading_change_deg: +r.ahdg.toFixed(1), air_tas_change_kt: +r.atas.toFixed(0), leg_tas_kt: r.tas, leg_heading_deg: r.hdg,
    path: r.P.map(p => [+p.lat.toFixed(2), +p.lon.toFixed(2)]), bfo_residuals_hz: r.res };
}
(async () => {
  FP.init(); buildTab(); WX = (await require('./era5').load()).wx;
  // check: the model's own best steady path (flight-paths.json) end point, scored here
  const ends = []; for (let l = -8; l >= -41.001; l -= 0.5) ends.push(+l.toFixed(1)); if (process.env.QUICK) ends.splice(0, ends.length, ...process.env.QUICK.split(",").map(Number));
  const out = { built: new Date().toISOString().slice(0, 10), script: 'src/arc-likelihood.js', model: 'src/flight-paths.js BTO/BFO (JON Eq. 2), bias 150 Hz, BFO sd 7 Hz, 35,000 ft', ground_speed_kt: [GS_LO, GS_HI], rows: [], candidates: [] };
  for (const lat of ends) { const lon = arcLon(5, lat); if (lon == null) continue; const E = { lat, lon }, row = { lat, lon: +lon.toFixed(2) };
    for (const mu of [0, 1, 10]) row['mu' + mu] = fitEnd(E, mu);
    for (const mu of [1, 10]) row['air' + mu] = fitEnd(E, mu, 'air');
    out.rows.push(row);
    console.log(`${lat.toFixed(1)} ${lon.toFixed(2)}  free chi ${row.mu0?.chi_bfo} turn ${row.mu0?.total_turn_deg}  | mu1 chi ${row.mu1?.chi_bfo} turn ${row.mu1?.total_turn_deg} dv ${row.mu1?.total_speed_change_kt}  | mu10 chi ${row.mu10?.chi_bfo} turn ${row.mu10?.total_turn_deg}  | air10 chi ${row.air10?.chi_bfo} hdg ${row.air10?.air_heading_change_deg} tas ${row.air10?.leg_tas_kt}`); }
  // named candidates: on the arc? (BTO distance) and their fits
  const CAND = [{ id: 'anderson-java', what: 'Ed Anderson / 370location, promoted by Iannello 10 Mar 2026', lat: -8.36, lon: 107.92 },
    { id: 'ig-hotspot', what: 'Independent Group "hotspot" (UGIB last estimated position)', lat: -34.23, lon: 93.78 }];
  for (const c of CAND) { const arcLo = arcLon(5, c.lat), btoRes = FP.bto(ARCS[5].t, c.lat, c.lon, 0) - ARCS[5].bto, E = { lat: c.lat, lon: arcLo };
    const r = { ...c, arc_lon_at_lat: +arcLo.toFixed(2), km_from_arc: +gc(c.lat, c.lon, c.lat, arcLo).toFixed(1), bto_residual_us_at_sea_level: +btoRes.toFixed(0), mu0: fitEnd(E, 0), mu1: fitEnd(E, 1), mu10: fitEnd(E, 10), air1: fitEnd(E, 1, 'air'), air10: fitEnd(E, 10, 'air') };
    out.candidates.push(r); console.log(c.id, JSON.stringify({ km_from_arc: r.km_from_arc, free: r.mu0?.chi_bfo, mu1: r.mu1?.chi_bfo, mu10: r.mu10?.chi_bfo, air10: r.air10?.chi_bfo, air10hdg: r.air10?.air_heading_change_deg, turn1: r.mu1?.total_turn_deg, gs10: r.mu10?.leg_gs_kt })); }
  fs.writeFileSync(path.join(ROOT, 'sources', 'arc-likelihood.json'), JSON.stringify(out, null, 1) + '\n');
})();
