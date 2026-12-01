// Manoeuvre routes: does ONE extra event after the turn south (a second turn, a speed change, or a step climb/descent,
// then a steady mode to the end) let a path from the 18:22 radar point reach the northern 7th-arc latitudes, and does the
// better fit pay for the two extra parameters? Same data, noise, winds and declination as src/flight-paths.js.
//   node src/flight-manoeuvre.js            -> sources/flight-manoeuvre.json, data/flight-manoeuvre-draft.geojson
//   node src/flight-manoeuvre.js --probe    -> timing + check that the no-manoeuvre fit reproduces sources/flight-paths.json
//   node src/flight-manoeuvre.js --ncep     -> same with NCEP/NCAR R1 wind (seeds from sources/flight-paths-ncep.json)
//                                              -> sources/flight-manoeuvre-ncep.json; no GeoJSON
//   (--arc2 combines with either: event window capped at arc 2 -> flight-manoeuvre-arc2[-ncep].json)
// Wind: ERA5 (src/era5.js) by default since 2026-12-01; R1 with --ncep.
// Needs: data/era5/ (node src/era5-fetch.js), data/fp-src/ (as flight-paths.js) + NCEP R1 at 700-150 hPa (data/fp-src/ncep8-*.txt,
//        fetched free if missing; always loaded, used with --ncep),
//        sources/flight-paths.json (Mach-profile fits used as seeds), sources/drift-results.json, data/survive-grid.json,
//        layers/arc7.geojson. Write-up: sources/flight-manoeuvre.md.
'use strict';
const fs = require('fs'), path = require('path');
const FP = require('./flight-paths.js');
const ROOT = path.join(__dirname, '..'), DATA = path.join(ROOT, 'data', 'fp-src');
const J = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const { bto, bfoParts, secs, hhmm, MEAS, TEND, KT, preTurn, groundVel, step, ecef, enu, isaP, soundMs, T_LO, T_HI } = FP;
const rad = Math.PI / 180, FT = 0.3048;
const norm3 = a => Math.hypot(a[0], a[1], a[2]);
const T2 = secs('19:41:03'), T3 = secs('20:41:05');

// ---------------- wind + temperature: NCEP/NCAR R1 at 8 levels (700-150 hPa), same grid/time as flight-paths.js ----------------
// flight-paths.js reads 300/250/200 hPa only; for FL300-FL390 this gives identical values (same neighbouring levels).
const LEV = [700, 600, 500, 400, 300, 250, 200, 150], NL = LEV.length;
const NCEP8 = v => `https://psl.noaa.gov/thredds/dodsC/Datasets/ncep.reanalysis/pressure/${v}.2014.nc.ascii?${v}%5B263:265%5D%5B3:10%5D%5B30:54%5D%5B30:46%5D,lat%5B30:54%5D,lon%5B30:46%5D,level%5B3:10%5D`;
async function fetch8() { for (const v of ['uwnd', 'vwnd', 'air']) { const f = path.join(DATA, `ncep8-${v}.txt`); if (fs.existsSync(f)) continue;
  const r = await fetch(NCEP8(v)); if (!r.ok) throw new Error('NCEP ' + v + ' ' + r.status); fs.writeFileSync(f, await r.text()); console.log('fetched', f); } }
function parse8(v) {
  const txt = fs.readFileSync(path.join(DATA, `ncep8-${v}.txt`), 'utf8'), out = new Float64Array(3 * NL * 25 * 17); let k = 0;
  const body = txt.split(`${v}.${v}[3][${NL}][25][17]`)[1].split(`${v}.time`)[0];
  for (const line of body.split('\n')) { const m = line.match(/^\[\d+\]\[\d+\]\[\d+\],(.*)$/); if (!m) continue; for (const x of m[1].split(',')) out[k++] = +x; }
  if (k !== out.length) throw new Error(`NCEP8 ${v}: parsed ${k}`); return out;
}
let WX;
const LL = LEV.map(Math.log);
function wx(t, lat, lon, pHpa) {
  if (WX.e5) return WX.e5(t, lat, lon, pHpa);   // ERA5 (default; src/era5.js), same interpolation
  const ft = Math.max(0, Math.min(1.999, (t - WX.t0) / WX.dt)), it = Math.floor(ft), at = ft - it, lp = Math.log(pHpa);
  let il = 0; while (il < NL - 2 && lp < LL[il + 1]) il++;
  const al = Math.max(0, Math.min(1, (lp - LL[il]) / (LL[il + 1] - LL[il])));
  const fi = Math.max(0, Math.min(23.999, (15 - lat) / 2.5)), fj = Math.max(0, Math.min(15.999, (lon - 75) / 2.5)), i = Math.floor(fi), j = Math.floor(fj), a = fi - i, b = fj - j;
  const idx = (tt, l, y, x) => ((tt * NL + l) * 25 + y) * 17 + x;
  const f = arr => { let s = 0;
    for (const [tt, wt] of [[it, 1 - at], [it + 1, at]]) for (const [l, wl] of [[il, 1 - al], [il + 1, al]])
      s += wt * wl * ((1 - a) * ((1 - b) * arr[idx(tt, l, i, j)] + b * arr[idx(tt, l, i, j + 1)]) + a * ((1 - b) * arr[idx(tt, l, i + 1, j)] + b * arr[idx(tt, l, i + 1, j + 1)]));
    return s; };
  return { u: f(WX.u), v: f(WX.v), T: f(WX.T) };
}

// ---------------- path model with one event ----------------
// p = { mode, v1, tTurn, theta, mach, ev: null | { type: 'turn'|'speed'|'alt', t, theta2 | mach2 | ft2 } }
// Before p.ev.t: the flight-paths.js model (35,000 ft, constant Mach). After: the same mode with the new angle (LNAV: a new
// great circle from the event point on initial course theta2), the new Mach, or the new altitude at the same Mach.
// The event is instantaneous (no turn radius, no acceleration, no climb/descent time: see limits).
const FT1 = 35000;
const lnavPole = (lat, lon, course) => { const e0 = ecef(lat, lon, 0), P = e0.map(x => x / norm3(e0)), { n, e } = enu(lat, lon), d = [0, 1, 2].map(k => Math.cos(course * rad) * n[k] + Math.sin(course * rad) * e[k]);
  const g = [P[1] * d[2] - P[2] * d[1], P[2] * d[0] - P[0] * d[2], P[0] * d[1] - P[1] * d[0]], l = norm3(g); return g.map(x => x / l); };
function simulate(p, keepTrack = false) {
  const { mode, v1, tTurn } = p, ev = p.ev, tE = ev ? ev.t : Infinity, at = new Map(), track = [];
  const seg = [{ theta: p.theta, mach: p.mach, ft: FT1, gcN: null }, null];
  seg[1] = ev ? { theta: ev.type === 'turn' ? ev.theta2 : p.theta, mach: ev.type === 'speed' ? ev.mach2 : p.mach, ft: ev.type === 'alt' ? ev.ft2 : FT1, gcN: null } : seg[0];
  for (const s of seg) s.p = isaP(s.ft);
  for (const m of MEAS) if (m.t <= tTurn) { const q = preTurn(m.t, v1); at.set(m.t, { lat: q.lat, lon: q.lon, trk: q.trk, gs: v1 * KT, ft: FT1 }); }
  const s0 = preTurn(tTurn, v1); let lat = s0.lat, lon = s0.lon, t = tTurn;
  if (keepTrack) { for (let tt = FP.T0; tt < tTurn; tt += 60) { const q = preTurn(tt, v1); track.push([q.lon, q.lat]); } track.push([lon, lat]); }
  if (mode === 'LNAV') seg[0].gcN = lnavPole(lat, lon, p.theta);
  const vel = (tt, la, lo, k) => { const s = seg[k], w = wx(tt, la, lo, s.p); return groundVel(mode, s.theta, s.mach * soundMs(w.T), w, la, lo, s.gcN); };
  const mset = new Set(MEAS.filter(m => m.t > tTurn).map(m => m.t)), times = [...mset];
  for (let tt = tTurn + 60; tt < TEND; tt += 60) if ([...mset].every(x => Math.abs(x - tt) > 1) && Math.abs(tt - tE) > 1) times.push(tt);
  if (ev && tE > tTurn && tE < TEND && !mset.has(tE)) times.push(tE);
  times.sort((x, y) => x - y);
  let k = tE <= tTurn ? 1 : 0, evAt = null;
  if (k === 1 && seg[1] !== seg[0] && mode === 'LNAV') seg[1].gcN = lnavPole(lat, lon, seg[1].theta);
  for (const tn of times) {
    const h = tn - t, v0 = vel(t, lat, lon, k), [lo1, la1] = step(lon, lat, v0.trk, v0.gs * h / 2000);
    const vm = vel(t + h / 2, la1, lo1, k), [lo2, la2] = step(lon, lat, vm.trk, vm.gs * h / 1000);
    lon = lo2; lat = la2; t = tn;
    if (k === 0 && ev && t >= tE - 1e-6) { k = 1; evAt = { lat, lon, t };
      if (mode === 'LNAV') seg[1].gcN = ev.type === 'turn' ? lnavPole(lat, lon, seg[1].theta) : seg[0].gcN; }
    if (mset.has(tn)) { const v = vel(t, lat, lon, k); at.set(tn, { lat, lon, trk: v.trk, gs: v.gs, ft: seg[k].ft }); }
    if (keepTrack) track.push([lon, lat]);
  }
  return { at, track, evAt };
}
// chi-square, JON message set, BFO bias 150 Hz, BFO sd 7 Hz (the flight-paths.js main configuration)
const BIAS = 150, BFO_SD = 7;
function score(p, full = false) {
  const sim = simulate(p, full); let chiBto = 0, chiBfo = 0, n = 0; const res = [];
  for (const m of MEAS) { const s = sim.at.get(m.t); if (!s) continue; const hKm = s.ft * FT / 1000, r = full ? { time_utc: hhmm(m.t), lat: +s.lat.toFixed(4), lon: +s.lon.toFixed(4), track_deg: +s.trk.toFixed(1), ground_speed_kt: +(s.gs / KT).toFixed(1), altitude_ft: s.ft } : null;
    if (m.bto_us) { const res_ = bto(m.t, s.lat, s.lon, hKm) - m.bto_us; if (m.use_bto) { chiBto += (res_ / m.bto_sd_us) ** 2; n++; } if (r) { r.bto_res_us = +res_.toFixed(1); r.bto_used = m.use_bto; } }
    if (m.bfo_hz) { const res_ = bfoParts(m.t, s.lat, s.lon, hKm, s.trk, s.gs).sum + BIAS - m.bfo_hz; if (m.use_bfo) { chiBfo += (res_ / BFO_SD) ** 2; n++; } if (r) { r.bfo_res_hz = +res_.toFixed(1); r.bfo_used = m.use_bfo; } }
    if (r) res.push(r); }
  const end = sim.at.get(TEND);
  return { chi: chiBto + chiBfo, chiBto, chiBfo, n, end, res, sim };
}

// ---------------- families and parameters ----------------
// x = [v1 kt, tTurn s, theta deg, Mach, (tE s, x2)]
const FAM = {
  none: { k: 4, name: 'no manoeuvre (flight-paths.js model)' },
  turn: { k: 6, name: 'second turn (new track/heading/course)', x2: 'angle_after_deg', lo: 90, hi: 300 },
  speed: { k: 6, name: 'speed change (new Mach)', x2: 'mach_after', lo: 0.60, hi: 0.90 },
  alt: { k: 6, name: 'step climb/descent (new altitude, same Mach)', x2: 'altitude_after_ft', lo: 20000, hi: 43000 },
};
let TE_MAX = T3;   // event window ends at arc 3 (20:41:05); a second run caps it at arc 2 (19:41:03)
const MODES = ['CTT', 'CMT', 'CTH', 'CMH', 'LNAV'];
function clampX(fam, x) {
  const y = [Math.max(380, Math.min(540, x[0])), Math.max(T_LO, Math.min(T_HI, x[1])), x[2], Math.max(0.60, Math.min(0.90, x[3]))];
  if (fam === 'none') return y;
  const F = FAM[fam]; y.push(Math.max(y[1] + 60, Math.min(TE_MAX, x[4])), Math.max(F.lo, Math.min(F.hi, x[5]))); return y;
}
const toP = (mode, fam, x) => ({ mode, v1: x[0], tTurn: x[1], theta: x[2], mach: x[3], ev: fam === 'none' ? null : { type: fam, t: x[4], [{ turn: 'theta2', speed: 'mach2', alt: 'ft2' }[fam]]: x[5] } });
function nelderMead(f, x0, steps, iters = 250) {
  const n = x0.length; let S = [x0, ...steps.map((s, i) => x0.map((v, j) => j === i ? v + s : v))].map(x => ({ x, f: f(x) }));
  for (let it = 0; it < iters; it++) {
    S.sort((a, b) => a.f - b.f);
    if (Math.abs(S[n].f - S[0].f) < 1e-3 && it > 30) break;
    const c = S[0].x.map((_, j) => S.slice(0, n).reduce((s, p) => s + p.x[j], 0) / n), w = S[n];
    const pt = a => c.map((v, j) => v + a * (w.x[j] - v)), r = { x: pt(-1) }; r.f = f(r.x);
    if (r.f < S[0].f) { const e = { x: pt(-2) }; e.f = f(e.x); S[n] = e.f < r.f ? e : r; }
    else if (r.f < S[n - 1].f) S[n] = r;
    else { const k = { x: pt(r.f < w.f ? -0.5 : 0.5) }; k.f = f(k.x); if (k.f < Math.min(r.f, w.f)) S[n] = k;
      else S = S.map((p, i) => i ? (q => ({ x: q, f: f(q) }))(p.x.map((v, j) => S[0].x[j] + 0.5 * (v - S[0].x[j]))) : p); }
  }
  S.sort((a, b) => a.f - b.f); return S[0];
}
// profile fit: smallest chi2 among paths of this mode/family whose 00:19:29 position is at latitude L (soft constraint, 0.03 deg)
// (L = null: unconstrained best fit)
const SOFT = 0.03;
function fitAt(mode, fam, L, seeds) {
  const g = x => { const s = score(toP(mode, fam, clampX(fam, x))); return s.chi + (L == null ? 0 : ((s.end.lat - L) / SOFT) ** 2); };
  const F = FAM[fam], cand = [];
  for (const b of seeds) {
    if (fam === 'none') { cand.push({ x: b, f: g(b) }); continue; }
    for (const tE of [b[1] + 300, secs('18:55:00'), secs('19:10:00'), secs('19:25:00'), secs('19:40:00'), secs('20:05:00'), secs('20:30:00')].filter(t => t <= TE_MAX && t > b[1] + 60))
      for (const v of fam === 'turn' ? [b[2] - 40, b[2] - 25, b[2] - 12, b[2] - 5, b[2] + 5, b[2] + 12, b[2] + 25, b[2] + 40] : fam === 'speed' ? [0.62, 0.68, 0.74, 0.78, 0.82, 0.86, 0.89] : [20000, 25000, 30000, 39000, 43000]) {
        const x = [...b, tE, v]; cand.push({ x, f: g(x) }); }
  }
  cand.sort((a, b) => a.f - b.f);
  const picked = []; for (const c of cand) { if (picked.every(q => q.x.some((v, j) => Math.abs(v - c.x[j]) > [10, 100, 3, 0.02, 600, fam === 'alt' ? 4000 : fam === 'speed' ? 0.04 : 6][j]))) picked.push(c); if (picked.length >= 3) break; }
  const st1 = [15, 120, 1.5, 0.015, 600, fam === 'turn' ? 8 : fam === 'speed' ? 0.04 : 4000].slice(0, F.k), st2 = [5, 40, 0.4, 0.004, 150, fam === 'turn' ? 2 : fam === 'speed' ? 0.01 : 1000].slice(0, F.k);
  let best = null;
  for (const c of picked) { const r = nelderMead(g, nelderMead(g, c.x, st1).x, st2); if (!best || r.f < best.f) best = r; }
  const x = clampX(fam, best.x), s = score(toP(mode, fam, x));
  return { x, chi: s.chi, chiBto: s.chiBto, chiBfo: s.chiBfo, lat: s.end.lat, lon: s.end.lon, trk: s.end.trk, gs_kt: s.end.gs / KT, n: s.n, miss_deg: L == null ? 0 : s.end.lat - L };
}
const xDesc = (fam, x) => { const o = { v1_kt: +x[0].toFixed(1), turn_utc: hhmm(x[1]), angle_deg: +x[2].toFixed(2), mach: +x[3].toFixed(4) };
  if (fam !== 'none') { o.event_utc = hhmm(x[4]); o[FAM[fam].x2] = fam === 'speed' ? +x[5].toFixed(4) : fam === 'alt' ? Math.round(x[5]) : +x[5].toFixed(2); } return o; };

// ---------------- along-arc factors (identical construction to src/evidence.js) ----------------
const LAT = []; for (let l = -20; l >= -40.0001; l -= 0.25) LAT.push(+l.toFixed(2));
const interp = (pts, x) => { if (x >= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (x >= pts[i][0]) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; return y0 + (y1 - y0) * (x - x0) / (x1 - x0); } return pts[pts.length - 1][1]; };
function driftFactor() { const R = J('sources/drift-results.json').rows.map(r => [r.lat, r.posterior]).sort((a, b) => b[0] - a[0]); const v = LAT.map(l => Math.max(0, interp(R, l))), m = Math.max(...v); return v.map(x => x / m); }
function searchedFactor() {
  const S = J('data/survive-grid.json'), [W0, , , N0] = S.box, arc = J('layers/arc7.geojson').features.find(f => f.properties.layer === 'arc7-atsb-reference').geometry.coordinates;
  const onArc = lat => { for (let i = 1; i < arc.length; i++) { const [x0, y0] = arc[i - 1], [x1, y1] = arc[i]; if ((y0 - lat) * (y1 - lat) <= 0 && y0 !== y1) return x0 + (lat - y0) / (y1 - y0) * (x1 - x0); } return null; };
  return LAT.map(l => { let s = 0, n = 0; for (let dl = -0.125; dl <= 0.125; dl += 0.02) { const la = l + dl, lo = onArc(la); if (lo == null) continue;
    for (let dk = -46; dk <= 46; dk += 4) { const x = lo + dk / (111.32 * Math.cos(la * rad)), c = Math.floor((x - W0) / S.cell), r = Math.floor((N0 - la) / S.cell);
      if (c < 0 || r < 0 || c >= S.W || r >= S.H) continue; s += S.survive[r * S.W + c]; n++; } } return n ? s / n : 1; });
}

// ---------------- run ----------------
const PROF_L = []; for (let l = -25; l > -31; l -= 1) PROF_L.push(l); for (let l = -31; l >= -41.001; l -= 0.5) PROF_L.push(+l.toFixed(1));
function baseSeeds(mode) {
  const fp = J(ERA5 ? 'sources/flight-paths.json' : 'sources/flight-paths-ncep.json'), out = [], m = fp.main[mode].params;
  out.push([m.pre_turn_ground_speed_kt, secs(m.turn_time_utc), m[Object.keys(m).find(k => /angle|course/.test(k))], m.mach]);
  for (const r of fp.mach_profile[mode]) out.push([r.v1, secs(r.turn), r.angle, r.mach]);
  return out;
}
function run(log) {
  const t0 = Date.now(), lnN = Math.log(15), out = { meta: { built: new Date().toISOString().slice(0, 10), script: 'src/flight-manoeuvre.js', write_up: 'sources/flight-manoeuvre.md', status: 'DRAFT for review: not on the map',
    config: `as flight-paths.js main run: 35,000 ft before the event, ${ERA5 ? 'ERA5 (hourly, 0.25 deg)' : 'NCEP/NCAR R1'} wind+temperature (700-150 hPa), constant Mach per segment, BFO bias 150 Hz, BFO sd 7 Hz, BTO sd 29/62 us, JON message set (15 measurements)`,
    penalty: 'BIC = chi2 + k ln(n), n = 15 measurements; k = 4 (no manoeuvre) or 6 (one event: time + new value). AIC = chi2 + 2k also given.',
    event_window: `event after the first turn (+1 min) and no later than ${hhmm(TE_MAX)}` }, families: {}, profiles: {} };
  const best = {}, prof = {};
  for (const fam of Object.keys(FAM)) { best[fam] = {}; prof[fam] = {};
    for (const mode of MODES) {
      const seeds = baseSeeds(mode); let prev = null; prof[fam][mode] = [];
      for (const L of PROF_L) {
        const sd = prev ? [...seeds.slice(0, 1), prev.x.slice(0, 4)] : seeds;   // continuation from the neighbouring latitude
        let r = fitAt(mode, fam, L, prev && fam !== 'none' ? seeds.slice(0, 1).concat([prev.x.slice(0, 4)]) : sd);
        if (prev && fam !== 'none') { const g = fitAtFrom(mode, fam, L, prev.x); if (g.chi + ((g.lat - L) / SOFT) ** 2 < r.chi + ((r.lat - L) / SOFT) ** 2) r = g; }
        prev = r; prof[fam][mode].push({ L, chi2: +r.chi.toFixed(3), lat: +r.lat.toFixed(3), lon: +r.lon.toFixed(3), end_track_deg: +r.trk.toFixed(1), end_gs_kt: +r.gs_kt.toFixed(1), params: xDesc(fam, r.x), x: r.x });
      }
      const pmin = prof[fam][mode].reduce((a, b) => b.chi2 < a.chi2 ? b : a);
      const b = fitAt(mode, fam, null, fam === 'none' ? [pmin.x] : [pmin.x.slice(0, 4)]), b2 = fam === 'none' ? b : fitAtFrom(mode, fam, null, pmin.x);
      const bb = b2.chi < b.chi ? b2 : b; best[fam][mode] = bb;
      log(`${fam.padEnd(5)} ${mode.padEnd(4)} best chi2 ${bb.chi.toFixed(2)} at ${bb.lat.toFixed(2)} ${bb.lon.toFixed(2)} ${JSON.stringify(xDesc(fam, bb.x))} | profile ${prof[fam][mode].map(p => `${p.L}:${p.chi2.toFixed(1)}`).join(' ')}  (${Math.round((Date.now() - t0) / 1000)} s)`);
    }
  }
  // ---- table per family: best mode, chi2, AIC, BIC, crossing ----
  const bicMin = Math.min(...Object.keys(FAM).flatMap(f => MODES.map(m => best[f][m].chi + FAM[f].k * lnN)));
  for (const fam of Object.keys(FAM)) {
    const rows = MODES.map(m => { const b = best[fam][m], s = score(toP(m, fam, b.x), true);
      return { mode: m, chi2: +b.chi.toFixed(3), chi2_bto: +b.chiBto.toFixed(3), chi2_bfo: +b.chiBfo.toFixed(3), k: FAM[fam].k, aic: +(b.chi + 2 * FAM[fam].k).toFixed(2), bic: +(b.chi + FAM[fam].k * lnN).toFixed(2),
        delta_bic: +(b.chi + FAM[fam].k * lnN - bicMin).toFixed(2), crossing: { lat: +b.lat.toFixed(3), lon: +b.lon.toFixed(3), track_deg: +b.trk.toFixed(1), ground_speed_kt: +b.gs_kt.toFixed(1) },
        params: xDesc(fam, b.x), event_point: s.sim.evAt ? { lat: +s.sim.evAt.lat.toFixed(3), lon: +s.sim.evAt.lon.toFixed(3) } : null, at_messages: s.res, track: s.sim.track.map(([lo, la]) => [+lo.toFixed(4), +la.toFixed(4)]) }; });
    out.families[fam] = { name: FAM[fam].name, k: FAM[fam].k, by_mode: rows };
  }
  // ---- profile likelihood by crossing latitude, interpolated to the Evidence grid (0.25 deg) ----
  // per family: P(L) ~ sum over modes of exp(-(chi2_profile(L) + k ln n - bicMin)/2) (equal prior per mode and per L)
  const drift = driftFactor(), searched = searchedFactor(), rows = [];
  const famL = {};
  for (const fam of Object.keys(FAM)) {
    famL[fam] = LAT.map(l => MODES.reduce((s, m) => { const P = prof[fam][m]; if (l > P[0].L || l < P.at(-1).L) return s;
      const pts = P.map(p => [p.L, p.chi2]); const chi = interp(pts, l); return s + Math.exp(-(chi + FAM[fam].k * lnN - bicMin) / 2); }, 0));
    out.profiles[fam] = Object.fromEntries(MODES.map(m => [m, prof[fam][m].map(({ x, ...r }) => r)]));
  }
  const tot = f => f.reduce((a, b) => a + b, 0);
  const share = (v, a, b) => { const s = tot(v); return s ? +(LAT.reduce((acc, l, i) => acc + (l <= a && l > b ? v[i] : 0), 0) / s).toFixed(4) : 0; };
  const bands = [[-20, -30], [-30, -33], [-33, -36], [-36, -40.01]];
  const combos = {};
  const allEv = LAT.map((_, i) => Object.keys(FAM).reduce((s, f) => s + famL[f][i], 0));
  for (const [name, base] of [...Object.keys(FAM).map(f => [f, famL[f]]), ['all_families', allEv]]) {
    const v = { route: base, route_x_searched: base.map((x, i) => x * searched[i]), route_x_drift: base.map((x, i) => x * drift[i]), route_x_drift_x_searched: base.map((x, i) => x * drift[i] * searched[i]) };
    combos[name] = { relative_evidence_vs_best: +(tot(base) / Math.max(...Object.keys(FAM).map(f => tot(famL[f])))).toFixed(4) };
    for (const [k, arr] of Object.entries(v)) { const s = tot(arr), i = arr.indexOf(Math.max(...arr));
      combos[name][k] = { mass_relative: +(s / tot(base)).toExponential(3), peak_lat: LAT[i], median_lat: (() => { let c = 0; for (let j = 0; j < LAT.length; j++) { c += arr[j]; if (c >= s / 2) return LAT[j]; } return null; })(),
        share_20_30S: share(arr, ...bands[0]), share_30_33S: share(arr, ...bands[1]), share_33_36S: share(arr, ...bands[2]), share_36_40S: share(arr, ...bands[3]) }; }
  }
  out.along_arc = { note: 'P(L) per family = sum over the 5 modes of exp(-(profile chi2 at crossing latitude L + k ln n)/2), relative to the best BIC; profile chi2 = best fit among paths crossing at L. drift = sources/drift-results.json posterior (as src/evidence.js); searched = mean chance missed within 25 NM of the arc (data/survive-grid.json, as src/evidence.js). mass_relative: total after multiplying, relative to the route-only total of that family.',
    combos, lat: LAT, factors: { drift: drift.map(x => +x.toFixed(4)), searched: searched.map(x => +x.toFixed(4)), ...Object.fromEntries(Object.keys(FAM).map(f => [f, famL[f].map(x => +x.toExponential(3))])) } };
  out.runtime_s = Math.round((Date.now() - t0) / 1000);
  return { out, best, prof };
}
function fitAtFrom(mode, fam, L, x0) {   // local refinement from a full parameter vector (continuation along the profile)
  const g = x => { const s = score(toP(mode, fam, clampX(fam, x))); return s.chi + (L == null ? 0 : ((s.end.lat - L) / SOFT) ** 2); }, F = FAM[fam];
  const st1 = [15, 120, 1.5, 0.015, 600, fam === 'turn' ? 8 : fam === 'speed' ? 0.04 : 4000].slice(0, F.k), st2 = [5, 40, 0.4, 0.004, 150, fam === 'turn' ? 2 : fam === 'speed' ? 0.01 : 1000].slice(0, F.k);
  const r = nelderMead(g, nelderMead(g, x0.slice(0, F.k), st1).x, st2), x = clampX(fam, r.x), s = score(toP(mode, fam, x));
  return { x, chi: s.chi, chiBto: s.chiBto, chiBfo: s.chiBfo, lat: s.end.lat, lon: s.end.lon, trk: s.end.trk, gs_kt: s.end.gs / KT, n: s.n };
}
const COLOR = { none: '#555555', turn: '#d62728', speed: '#1f77b4', alt: '#2ca02c' };
function writeGeo(out) {
  const F = [], lic = 'CC BY 4.0';
  for (const [fam, d] of Object.entries(out.families)) {
    // the family's best path by BIC, and its best path (any mode) crossing north of 35 S, if different
    const b = d.by_mode.reduce((a, r) => r.bic < a.bic ? r : a), north = d.by_mode.filter(r => r.crossing.lat > -35).sort((x, y) => x.chi2 - y.chi2)[0];
    for (const [kind, r] of [['best-path', b], ...(north && north !== b ? [['best-north-path', north]] : [])]) {
      const label = kind === 'best-path' ? `Best ${d.name} path` : `Best ${d.name} path crossing north of 35 S (${r.mode})`;
      F.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: r.track }, properties: { layer: 'flight-manoeuvre-draft', kind, family: fam, family_name: d.name, mode: r.mode, chi2: r.chi2, bic: r.bic, delta_bic: r.delta_bic, params: JSON.stringify(r.params), colour: COLOR[fam], method: 'derived',
        what: `${label} from the 18:22 radar point (draft)`, confidence: 'Fit to BTO/BFO only; one instantaneous event; see sources/flight-manoeuvre.md', licence: lic } });
      F.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [r.crossing.lon, r.crossing.lat] }, properties: { layer: 'flight-manoeuvre-draft', kind: 'arc7-crossing', path: kind, family: fam, mode: r.mode, lat: r.crossing.lat, lon: r.crossing.lon, chi2: r.chi2, delta_bic: r.delta_bic, colour: COLOR[fam], method: 'derived', what: `00:19:29 position: ${label}`, licence: lic } });
      if (r.event_point) F.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [r.event_point.lon, r.event_point.lat] }, properties: { layer: 'flight-manoeuvre-draft', kind: 'event-point', path: kind, family: fam, mode: r.mode, time_utc: r.params.event_utc, colour: COLOR[fam], method: 'derived', what: `Where the extra manoeuvre happens: ${label}`, licence: lic } });
    }
    // every profile fit: the best path of each mode forced to cross near latitude L, with its chi2
    for (const [m, P] of Object.entries(out.profiles[fam])) for (const p of P) F.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [p.lon, p.lat] }, properties: { layer: 'flight-manoeuvre-draft', kind: 'profile-crossing', family: fam, mode: m, target_lat: p.L, chi2: p.chi2, colour: COLOR[fam], method: 'derived', what: `Best ${m} ${d.name} path forced to cross near ${p.L} S: chi2 ${p.chi2}`, licence: lic } });
  }
  fs.writeFileSync(path.join(ROOT, 'data', 'flight-manoeuvre-draft.geojson'), JSON.stringify({ type: 'FeatureCollection', features: F }) + '\n');
}
let ERA5 = null;   // ERA5 wind/temperature (src/era5.js), the default; null with --ncep (R1; seeds from sources/flight-paths-ncep.json)
module.exports = { simulate, score, toP, clampX, wx, init: async (era5 = true) => { await fetch8(); FP.init(); WX = { u: parse8('uwnd'), v: parse8('vwnd'), T: parse8('air'), t0: secs('18:00:00'), dt: 6 * 3600 };
  if (era5) { ERA5 = await require('./era5.js').load(); WX.e5 = ERA5.wx; } }, FAM, MODES, driftFactor, searchedFactor, LAT };

if (require.main === module) (async () => {
  await module.exports.init(!process.argv.includes('--ncep'));
  if (process.argv.includes('--probe')) {
    const fp = J(ERA5 ? 'sources/flight-paths.json' : 'sources/flight-paths-ncep.json'); for (const m of MODES) { const q = fp.main[m].params, x = [q.pre_turn_ground_speed_kt, secs(q.turn_time_utc), q[Object.keys(q).find(k => /angle|course/.test(k))], q.mach];
      const s = score(toP(m, 'none', x)); console.log(m, 'chi2', s.chi.toFixed(3), '(flight-paths.json', fp.main[m].chi2 + ')', s.end.lat.toFixed(4), fp.main[m].end_00_19_29.lat); }
    let t = Date.now(); for (let i = 0; i < 200; i++) score(toP('CTT', 'turn', [470, secs('18:35:00'), 188, 0.83, secs('19:20:00'), 200])); console.log('ms/path', (Date.now() - t) / 200);
    t = Date.now(); const r = fitAt('CTT', 'speed', -33.5, baseSeeds('CTT')); console.log('fitAt', (Date.now() - t) / 1000, 's', r.chi.toFixed(2), r.lat.toFixed(2), JSON.stringify(xDesc('speed', r.x))); return; }
  if (process.argv.includes('--geo')) { writeGeo(J('sources/flight-manoeuvre.json')); return; }   // redraw the GeoJSON from the saved fit
  if (process.argv.includes('--arc2')) TE_MAX = T2;
  const { out } = run(console.log);
  const tag = (TE_MAX === T2 ? '-arc2' : '') + (ERA5 ? '' : '-ncep');
  out.meta.wind_data = ERA5 ? ERA5.info : 'NCEP/NCAR Reanalysis 1, 6-hourly, 2.5 deg, 700-150 hPa (data/fp-src/ncep8-*.txt)';
  fs.writeFileSync(path.join(ROOT, 'sources', `flight-manoeuvre${tag}.json`), JSON.stringify(out, null, 1) + '\n');
  if (!tag) writeGeo(out);
  console.log('done', out.runtime_s, 's');
})().catch(e => { console.error(e); process.exit(1); });
