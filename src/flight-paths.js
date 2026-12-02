// Flight path reconstruction: which steady autopilot paths from the last radar point fit the satellite data (BTO + BFO)
// through arcs 1-6 to the 7th arc, and where do they cross it?
//   node src/flight-paths.js            -> sources/flight-paths.json, data/flight-paths-draft.geojson
//   node src/flight-paths.js --check    -> only the model self-checks (BFO vs JON Table 9, WMM2010 test values, arcs)
//   node src/flight-paths.js --ncep     -> same fit with NCEP/NCAR R1 wind (the earlier main run, kept as the comparison)
//                                          -> sources/flight-paths-ncep.json; no GeoJSON
// Wind and temperature: ERA5 (hourly, 0.25 deg; src/era5.js, data from node src/era5-fetch.js which needs a free CDS
// account) by default since 2026-12-01; the default run also writes comparison_vs_ncep (vs flight-paths-ncep.json).
// Inputs (all published, cited in sources/flight-paths-inputs.json): BTO/BFO JON Table 6; satellite JON Table 4; BFO model
// JON Eq. 2 / DSTG Eqs. 5.6-5.9 with deltaF_sat+AFC from JON Table 9; noise DSTG ch.5; autopilot modes DSTG Sect. 6.3.
// Free data fetched into data/fp-src/ (git-ignored) when missing: NCEP/NCAR Reanalysis 1 wind + temperature (NOAA PSL OPeNDAP),
// WMM2010 coefficients (NOAA NGDC). Write-up: sources/flight-paths.md.
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), DATA = path.join(ROOT, 'data', 'fp-src');
const IN = JSON.parse(fs.readFileSync(path.join(ROOT, 'sources', 'flight-paths-inputs.json'), 'utf8'));
const K = Object.fromEntries(Object.entries(IN.constants).map(([k, v]) => [k, v.value]));
const C = K.c_km_s, BIAS = K.bto_bias_us, G = K.perth_ges_ecef_km, FUP = K.f_uplink_mhz * 1e6, FDN = K.f_downlink_mhz * 1e6;
const rad = Math.PI / 180, FT = 0.3048, NM = 1.852, KT = 0.514444;   // m/s per knot
const secs = t => { const [h, m, s] = t.split(':').map(Number); return h * 3600 + m * 60 + s; };   // seconds after 7 Mar 00:00 UTC
const hhmm = s => { const h = Math.floor(s / 3600) % 24, m = Math.floor(s % 3600 / 60), x = Math.round(s % 60); return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}`; };

// ---------------- geometry ----------------
const A = 6378.137, E2 = 6.69437999014e-3, RE = 6371.0088;
const ecef = (lat, lon, h) => { const sl = Math.sin(lat * rad), N = A / Math.sqrt(1 - E2 * sl * sl);
  return [(N + h) * Math.cos(lat * rad) * Math.cos(lon * rad), (N + h) * Math.cos(lat * rad) * Math.sin(lon * rad), (N * (1 - E2) + h) * sl]; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norm = a => Math.hypot(a[0], a[1], a[2]);
// local north/east unit vectors (ECEF) at geodetic lat/lon
const enu = (lat, lon) => { const sp = Math.sin(lat * rad), cp = Math.cos(lat * rad), sl = Math.sin(lon * rad), cl = Math.cos(lon * rad);
  return { n: [-sp * cl, -sp * sl, cp], e: [-sl, cl, 0] }; };
// spherical step: from [lon,lat] along bearing brg (deg) for km; returns [lon, lat, final bearing]
function step(lon, lat, brg, km) {
  const d = km / RE, b = brg * rad, p1 = lat * rad, l1 = lon * rad;
  const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(b));
  const l2 = l1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2));
  return [l2 / rad, p2 / rad];
}
const bearing = (lo1, la1, lo2, la2) => { const p1 = la1 * rad, p2 = la2 * rad, dl = (lo2 - lo1) * rad;
  return (Math.atan2(Math.sin(dl) * Math.cos(p2), Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl)) / rad + 360) % 360; };
const gcKm = (lo1, la1, lo2, la2) => { const p1 = la1 * rad, p2 = la2 * rad, dp = p2 - p1, dl = (lo2 - lo1) * rad;
  return 2 * RE * Math.asin(Math.sqrt(Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2)); };

// ---------------- satellite: cubic Hermite through JON Table 4 positions and velocities ----------------
const T4 = IN.satellite_table4.rows.map(r => ({ t: secs(r[0]), p: r.slice(1, 4), v: r.slice(4, 7) }));
function sat(t) {
  let i = 0; while (i < T4.length - 2 && T4[i + 1].t <= t) i++;
  const a = T4[i], b = T4[i + 1], h = b.t - a.t, s = (t - a.t) / h;
  const h00 = 2 * s ** 3 - 3 * s ** 2 + 1, h10 = s ** 3 - 2 * s ** 2 + s, h01 = -2 * s ** 3 + 3 * s ** 2, h11 = s ** 3 - s ** 2;
  const d00 = (6 * s ** 2 - 6 * s) / h, d10 = 3 * s ** 2 - 4 * s + 1, d01 = (-6 * s ** 2 + 6 * s) / h, d11 = 3 * s ** 2 - 2 * s;
  const p = [0, 1, 2].map(k => h00 * a.p[k] + h10 * h * a.v[k] + h01 * b.p[k] + h11 * h * b.v[k]);
  const v = [0, 1, 2].map(k => d00 * a.p[k] + d10 * a.v[k] + d01 * b.p[k] + d11 * b.v[k]);
  return { p, v };
}
// deltaF_sat + deltaF_AFC (JON Table 9), linear between the published times
const SAFC = IN.sat_afc_hz.rows.map(([t, v]) => [secs(t), v]);
const satAfc = t => { for (let i = 0; i < SAFC.length - 1; i++) if (t <= SAFC[i + 1][0]) { const [t0, v0] = SAFC[i], [t1, v1] = SAFC[i + 1]; return v0 + (v1 - v0) * Math.max(0, (t - t0) / (t1 - t0)); } return SAFC.at(-1)[1]; };
const NOMSAT = (() => { const r = A + IN.constants.aes_comp_nominal_satellite.altitude_km, l = IN.constants.aes_comp_nominal_satellite.lon_deg * rad; return [r * Math.cos(l), r * Math.sin(l), 0]; })();

// BTO (us) for an aircraft at lat/lon/altitude km at time t
function bto(t, lat, lon, hKm) { const S = sat(t).p; return 2 * (norm(sub(S, G)) + norm(sub(S, ecef(lat, lon, hKm)))) / C * 1e6 + BIAS; }
// BFO (Hz), JON Eq. 2: uplink Doppler (aircraft + satellite motion) + downlink Doppler + aircraft compensation + sat/AFC + bias
// Physical sign convention (frequency rises when the range shrinks), which reproduces JON Table 9 (see --check).
function bfoParts(t, lat, lon, hKm, trackDeg, gsMs, vsMs = 0) {
  const S = sat(t), P = ecef(lat, lon, hKm), { n, e } = enu(lat, lon);
  const up = [Math.cos(lat * rad) * Math.cos(lon * rad), Math.cos(lat * rad) * Math.sin(lon * rad), Math.sin(lat * rad)];
  const vh = [0, 1, 2].map(k => (gsMs * Math.cos(trackDeg * rad) * n[k] + gsMs * Math.sin(trackDeg * rad) * e[k]) / 1000);   // km/s
  const va = [0, 1, 2].map(k => vh[k] + vsMs / 1000 * up[k]);
  const u = sub(S.p, P), r = norm(u), uh = u.map(x => x / r);
  const upAircraft = FUP / C * dot(va, uh), upSat = -FUP / C * dot(S.v, uh);
  const g = sub(S.p, G), rg = norm(g);
  const down = -FDN / C * dot(S.v, g) / rg;
  const P0 = ecef(lat, lon, 0), un = sub(NOMSAT, P0), rn = norm(un);
  const comp = -FUP / C * dot(vh, un) / rn;
  const safc = satAfc(t);
  return { upAircraft, upSat, down, comp, safc, sum: upAircraft + upSat + down + comp + safc };
}

// ---------------- WMM2010 magnetic declination ----------------
function loadWMM() {
  const f = path.join(DATA, 'wmm', 'WMM2010COF', 'WMM.COF');
  const lines = fs.readFileSync(f, 'utf8').split(/\r?\n/).filter(l => /^\s*\d+\s+\d+\s/.test(l));
  const g = [], h = [], gd = [], hd = [];
  for (const l of lines) { const [n, m, a, b, c, d] = l.trim().split(/\s+/).map(Number); if (n > 12) continue; (g[n] ||= [])[m] = a; (h[n] ||= [])[m] = b; (gd[n] ||= [])[m] = c; (hd[n] ||= [])[m] = d; }
  return { g, h, gd, hd, epoch: 2010.0 };
}
let WMM = null;
function magPotential(r, phic, lam, year) {   // geomagnetic potential / a (nT), Schmidt semi-normalised
  const a = 6371.2, dt = year - WMM.epoch, mu = Math.sin(phic), cp = Math.cos(phic);
  const P = [[1]]; P[1] = [mu, cp];
  for (let n = 2; n <= 12; n++) { P[n] = [];
    for (let m = 0; m <= n; m++) {
      if (m === n) P[n][m] = Math.sqrt(1 - 1 / (2 * n)) * cp * P[n - 1][m - 1];
      else P[n][m] = ((2 * n - 1) * mu * P[n - 1][m] - (m <= n - 2 ? Math.sqrt((n - 1) ** 2 - m * m) * P[n - 2][m] : 0)) / Math.sqrt(n * n - m * m);
    } }
  let V = 0;
  for (let n = 1; n <= 12; n++) { const f = (a / r) ** (n + 1);
    for (let m = 0; m <= n; m++) { const g = WMM.g[n][m] + dt * WMM.gd[n][m], h = WMM.h[n][m] + dt * WMM.hd[n][m];
      V += f * (g * Math.cos(m * lam) + h * Math.sin(m * lam)) * P[n][m]; } }
  return a * V;
}
function magField(lat, lon, hKm, year) {   // returns {X north, Y east, Z down} nT, geodetic frame
  const sl = Math.sin(lat * rad), Rc = A / Math.sqrt(1 - E2 * sl * sl), p = (Rc + hKm) * Math.cos(lat * rad), z = (Rc * (1 - E2) + hKm) * sl;
  const r = Math.hypot(p, z), phic = Math.asin(z / r), lam = lon * rad, d = 1e-6, dr = 1e-3;
  const dVdphi = (magPotential(r, phic + d, lam, year) - magPotential(r, phic - d, lam, year)) / (2 * d);
  const dVdlam = (magPotential(r, phic, lam + d, year) - magPotential(r, phic, lam - d, year)) / (2 * d);
  const dVdr = (magPotential(r + dr, phic, lam, year) - magPotential(r - dr, phic, lam, year)) / (2 * dr);
  const Xc = -dVdphi / r, Y = -dVdlam / (r * Math.cos(phic)), Zc = dVdr, psi = phic - lat * rad;
  return { X: Xc * Math.cos(psi) - Zc * Math.sin(psi), Y, Z: Xc * Math.sin(psi) + Zc * Math.cos(psi) };
}
const declination = (lat, lon, hKm, year) => { const b = magField(lat, lon, hKm, year); return Math.atan2(b.Y, b.X) / rad; };
const YEAR = 2014 + (secs('20:00:00') + 65 * 86400) / (365 * 86400);   // 7 March 2014 ~20 UTC as decimal year
let DECL = null;   // 0.5 deg grid, 20 N - 50 S, 70-120 E, at 35,000 ft
function buildDecl() {
  DECL = { lat0: 20, lon0: 70, d: 0.5, nlat: 141, nlon: 101, v: new Float64Array(141 * 101) };
  for (let i = 0; i < DECL.nlat; i++) for (let j = 0; j < DECL.nlon; j++) DECL.v[i * DECL.nlon + j] = declination(DECL.lat0 - i * DECL.d, DECL.lon0 + j * DECL.d, 10.668, YEAR);
}
function decl(lat, lon) {
  const fi = (DECL.lat0 - lat) / DECL.d, fj = (lon - DECL.lon0) / DECL.d, i = Math.max(0, Math.min(DECL.nlat - 2, Math.floor(fi))), j = Math.max(0, Math.min(DECL.nlon - 2, Math.floor(fj)));
  const a = fi - i, b = fj - j, v = DECL.v, w = DECL.nlon;
  return (1 - a) * ((1 - b) * v[i * w + j] + b * v[i * w + j + 1]) + a * ((1 - b) * v[(i + 1) * w + j] + b * v[(i + 1) * w + j + 1]);
}

// ---------------- wind and temperature: NCEP/NCAR Reanalysis 1 ----------------
const NCEP_BASE = 'https://psl.noaa.gov/thredds/dodsC/Datasets/ncep.reanalysis/pressure/';
// time index 263..265 = 2014-03-07 18Z, 03-08 00Z, 06Z (hours since 1800-01-01: 1877466..1877478); levels 7..9 = 300, 250, 200 hPa;
// lat 30..54 = 15 N..45 S, lon 30..46 = 75..115 E
const NCEP_Q = v => `${v}.2014.nc.ascii?${v}%5B263:265%5D%5B7:9%5D%5B30:54%5D%5B30:46%5D,lat%5B30:54%5D,lon%5B30:46%5D`;
function parseNcep(txt, v) {
  const out = new Float64Array(3 * 3 * 25 * 17); let k = 0;
  const body = txt.split(`${v}.${v}[3][3][25][17]`)[1].split(`${v}.time`)[0];
  for (const line of body.split('\n')) { const m = line.match(/^\[\d+\]\[\d+\]\[\d+\],(.*)$/); if (!m) continue; for (const x of m[1].split(',')) out[k++] = +x; }
  if (k !== out.length) throw new Error(`NCEP ${v}: parsed ${k} values`);
  return out;
}
let WX = null, ERA5 = null;   // ERA5 (src/era5.js): loaded by default when run as a script; --ncep keeps R1 only
function loadWx() {
  const get = v => parseNcep(fs.readFileSync(path.join(DATA, `ncep-${v}.txt`), 'utf8'), v);
  WX = { u: get('uwnd'), v: get('vwnd'), T: get('air'), t0: secs('18:00:00'), dt: 6 * 3600, lev: [300, 250, 200] };
}
// pressure (hPa) of an ISA pressure altitude (ft)
const isaP = ft => { const h = ft * FT; return h <= 11000 ? 1013.25 * (1 - 2.25577e-5 * h) ** 5.25588 : 226.32 * Math.exp(-(h - 11000) / 6341.62); };
function wx(t, lat, lon, pHpa) {   // {u, v} m/s (east, north), T kelvin; bilinear in space, linear in time and in log p
  if (WX.e5) return WX.e5(t, lat, lon, pHpa);   // ERA5 hourly 0.25 deg (default; src/era5.js), same interpolation
  const ft = Math.max(0, Math.min(1.999, (t - WX.t0) / WX.dt)), it = Math.floor(ft), at = ft - it;
  const lp = Math.log(pHpa), L = WX.lev.map(Math.log);
  let il = lp >= L[1] ? 0 : 1, al = (lp - L[il]) / (L[il + 1] - L[il]); al = Math.max(0, Math.min(1, al));
  const fi = Math.max(0, Math.min(23.999, (15 - lat) / 2.5)), fj = Math.max(0, Math.min(15.999, (lon - 75) / 2.5)), i = Math.floor(fi), j = Math.floor(fj), a = fi - i, b = fj - j;
  const idx = (tt, l, y, x) => ((tt * 3 + l) * 25 + y) * 17 + x;
  const f = arr => { let s = 0;
    for (const [tt, wt] of [[it, 1 - at], [it + 1, at]]) for (const [l, wl] of [[il, 1 - al], [il + 1, al]])
      s += wt * wl * ((1 - a) * ((1 - b) * arr[idx(tt, l, i, j)] + b * arr[idx(tt, l, i, j + 1)]) + a * ((1 - b) * arr[idx(tt, l, i + 1, j)] + b * arr[idx(tt, l, i + 1, j + 1)]));
    return s; };
  return { u: f(WX.u), v: f(WX.v), T: f(WX.T) };
}
const soundMs = T => Math.sqrt(1.4 * 287.053 * T);

// ---------------- path model ----------------
// Before the turn: from the last radar point along N571 (NILAM, IGOGU, then the same course) at ground speed v1 (kt).
// At tTurn an instantaneous turn into one steady mode held until 00:19:29, at constant Mach (wind + temperature on) or constant
// TAS (wind off). Modes (DSTG 6.3): CTT, CMT, CTH, CMH, LNAV (great circle with initial true course theta from the turn point).
const START = IN.start.last_radar, T0 = secs(START.time_utc), WPTS = IN.start.route_after_radar.waypoints;
const MEAS = IN.measurements.rows.map(r => ({ ...r, t: secs(r.time_utc) }));
const TEND = secs('24:19:29'), DT = 60;
function preTurn(t, v1) {   // position + track at time t (<= turn) on N571 at v1 kt
  let lon = START.lon, lat = START.lat, rem = v1 * KT * (t - T0) / 1000, trk = 0;
  for (const [, wla, wlo] of WPTS) {
    const d = gcKm(lon, lat, wlo, wla); trk = bearing(lon, lat, wlo, wla);
    if (rem <= d) { const [lo, la] = step(lon, lat, trk, rem); return { lon: lo, lat: la, trk }; }
    rem -= d; trk = (bearing(wlo, wla, lon, lat) + 180) % 360; lon = wlo; lat = wla;   // course on arrival, kept after the last waypoint
  }
  const [lo, la] = step(lon, lat, trk, rem); return { lon: lo, lat: la, trk };
}
// ground velocity for a mode at a position: returns {trk (deg true), gs (m/s)}
function groundVel(mode, theta, tas, w, lat, lon, gcN) {
  if (mode === 'LNAV') { // course along the great circle whose pole is gcN
    const P = [Math.cos(lat * rad) * Math.cos(lon * rad), Math.cos(lat * rad) * Math.sin(lon * rad), Math.sin(lat * rad)];
    const d = [gcN[1] * P[2] - gcN[2] * P[1], gcN[2] * P[0] - gcN[0] * P[2], gcN[0] * P[1] - gcN[1] * P[0]], { n, e } = enu(lat, lon);
    theta = (Math.atan2(dot(d, e), dot(d, n)) / rad + 360) % 360; mode = 'CTT';
  }
  if (mode === 'CTH' || mode === 'CMH') {
    const h = (theta + (mode === 'CMH' ? decl(lat, lon) : 0)) * rad, vn = tas * Math.cos(h) + w.v, ve = tas * Math.sin(h) + w.u;
    return { trk: (Math.atan2(ve, vn) / rad + 360) % 360, gs: Math.hypot(vn, ve) };
  }
  const trk = theta + (mode === 'CMT' ? decl(lat, lon) : 0), tr = trk * rad;
  const wa = w.v * Math.cos(tr) + w.u * Math.sin(tr), wc = -w.v * Math.sin(tr) + w.u * Math.cos(tr);   // along / cross track
  return { trk: (trk + 360) % 360, gs: wa + Math.sqrt(Math.max(0, tas * tas - wc * wc)) };
}
// simulate one path; returns samples at every DT and at each measurement time: {t, lat, lon, trk, gs}
function simulate(p, opt, keepTrack = false) {
  // p.start = {t, lat, lon}: 'free start' variant, the steady mode begins at that point (no link to the radar track)
  const { mode, v1, theta, speed } = p, tTurn = p.start ? p.start.t : p.tTurn, hFt = opt.ft, pH = isaP(hFt), samples = [], at = new Map(), track = [];
  const tasAt = (t, la, lo) => { if (!opt.wind) return { tas: speed * KT, w: { u: 0, v: 0 } }; const w = wx(t, la, lo, pH); return { tas: speed * soundMs(w.T), w }; };
  // before the turn
  if (!p.start) for (const m of MEAS) if (m.t <= tTurn) { const q = preTurn(m.t, v1); at.set(m.t, { lat: q.lat, lon: q.lon, trk: q.trk, gs: v1 * KT }); }
  let s = p.start || preTurn(tTurn, v1), lat = s.lat, lon = s.lon, t = tTurn;
  if (keepTrack && !p.start) { for (let tt = T0; tt < tTurn; tt += DT) { const q = preTurn(tt, v1); track.push([q.lon, q.lat, tt]); } track.push([lon, lat, tTurn]); }
  let gcN = null;
  if (mode === 'LNAV') { const P = ecef(lat, lon, 0).map(x => x / norm(ecef(lat, lon, 0))), { n, e } = enu(lat, lon), d = [0, 1, 2].map(k => Math.cos(theta * rad) * n[k] + Math.sin(theta * rad) * e[k]);
    gcN = [P[1] * d[2] - P[2] * d[1], P[2] * d[0] - P[0] * d[2], P[0] * d[1] - P[1] * d[0]]; const l = norm(gcN); gcN = gcN.map(x => x / l); }
  const vel = (tt, la, lo) => { const { tas, w } = tasAt(tt, la, lo); return groundVel(mode, theta, tas, w, la, lo, gcN); };
  if (p.start) { const v = vel(t, lat, lon); at.set(t, { lat, lon, trk: v.trk, gs: v.gs }); if (keepTrack) track.push([lon, lat, t]); }
  // step times: a regular grid every DT after the turn, plus every measurement time (exact), merged
  const mset = new Set(MEAS.filter(m => m.t > tTurn).map(m => m.t)), times = [...mset];
  for (let tt = tTurn + DT; tt < TEND; tt += DT) if ([...mset].every(x => Math.abs(x - tt) > 1)) times.push(tt);
  times.sort((x, y) => x - y);
  for (const tn of times) {
    const h = tn - t, v0 = vel(t, lat, lon), [lo1, la1] = step(lon, lat, v0.trk, v0.gs * h / 2000);   // midpoint (RK2)
    const vm = vel(t + h / 2, la1, lo1), [lo2, la2] = step(lon, lat, vm.trk, vm.gs * h / 1000);
    lon = lo2; lat = la2; t = tn;
    if (mset.has(tn)) { const v = vel(t, lat, lon); at.set(tn, { lat, lon, trk: v.trk, gs: v.gs }); }
    if (keepTrack) track.push([lon, lat, t]);
  }
  return { at, track };
}
// chi-square of one path. opt.dstgSet: DSTG Table 10.1 message choice (adds the 18:28 R1200 BTO+BFO, drops the 18:25:27 BFO).
// opt.fitBias: BFO bias fitted per path with the DSTG prior N(150, 25 Hz) instead of fixed at 150 Hz (opt.biasPriorSd overrides
// the 25 Hz; a very wide prior lets the flight data choose the bias alone). opt.btoShift (us) is added to every predicted BTO.
function score(p, opt) {
  const sim = simulate(p, opt), hKm = opt.ft * FT / 1000, res = []; let chiBto = 0;
  for (const m of MEAS) {
    const s = sim.at.get(m.t); if (!s) continue;
    const is1828 = /^18:28/.test(m.time_utc);
    const useBto = m.use_bto || (opt.dstgSet && is1828), useBfo = opt.dstgSet ? (m.use_bfo && m.time_utc !== '18:25:27') || is1828 : m.use_bfo;
    const r = { time_utc: hhmm(m.t), lat: s.lat, lon: s.lon, trk: s.trk, gs_kt: s.gs / KT, bfo_meas: m.bfo_hz, bto_meas: m.bto_us };
    if (m.bto_us) { r.bto_pred = bto(m.t, s.lat, s.lon, hKm) + (opt.btoShift || 0); r.bto_res = r.bto_pred - m.bto_us; if (useBto) chiBto += (r.bto_res / m.bto_sd_us) ** 2; r.bto_used = useBto; }
    if (m.bfo_hz) { r.bfo_nobias = bfoParts(m.t, s.lat, s.lon, hKm, s.trk, s.gs).sum; r.bfo_used = useBfo; }
    res.push(r);
  }
  const used = res.filter(r => r.bfo_used), w = 1 / opt.bfoSd ** 2, w0 = 1 / (opt.biasPriorSd || 25) ** 2;
  const bias = opt.fitBias ? (w * used.reduce((s, r) => s + (r.bfo_meas - r.bfo_nobias), 0) + w0 * 150) / (w * used.length + w0) : opt.bias;
  let chiBfo = opt.fitBias ? ((bias - 150) / (opt.biasPriorSd || 25)) ** 2 : 0;
  for (const r of res) if (r.bfo_nobias != null) { r.bfo_pred = r.bfo_nobias + bias; r.bfo_res = r.bfo_pred - r.bfo_meas; delete r.bfo_nobias; if (r.bfo_used) chiBfo += (r.bfo_res / opt.bfoSd) ** 2; }
  if (!sim.at.get(TEND)) throw new Error('no end point for ' + JSON.stringify(p));
  return { chi: chiBto + chiBfo, chiBto, chiBfo, bias, res, end: sim.at.get(TEND), n: res.filter(r => r.bto_used).length + used.length };
}

// ---------------- self-checks ----------------
function checks() {
  const out = [];
  // 1. BFO components vs JON Table 9 (aircraft at 35,000 ft; JON does not state the altitude)
  let worst = 0;
  for (const [t, la, lo, trk, kph, ua, us, dn, cp, sa, bi, pred] of IN.jon_table9_check.rows) {
    const b = bfoParts(secs(t), la, lo, 35000 * FT / 1000, trk, kph / 3.6), tot = b.sum + bi;
    const d = [b.upAircraft - ua, b.upSat - us, b.down - dn, b.comp - cp, tot - pred]; worst = Math.max(worst, ...d.map(Math.abs));
    out.push(`  ${t}  upAc ${b.upAircraft.toFixed(1)} (${ua})  upSat ${b.upSat.toFixed(1)} (${us})  down ${b.down.toFixed(1)} (${dn})  comp ${b.comp.toFixed(1)} (${cp})  total ${tot.toFixed(1)} (${pred})`);
  }
  out.unshift(`BFO model vs JON Table 9 (ours (JON)); largest difference ${worst.toFixed(1)} Hz`);
  // 2. WMM2010 test values (Table 5 of the WMM2010 report): D at 2010.0/2012.5, 0 and 100 km
  const tv = [[2010.0, 0, 80, 0, -6.13], [2010.0, 0, 0, 120, 0.97], [2010.0, 0, -80, 240, 70.21], [2010.0, 100, 80, 0, -6.57], [2012.5, 0, 0, 120, 0.88], [2012.5, 100, -80, 240, 69.45]];
  out.push('WMM2010 declination vs report Table 5: ' + tv.map(([y, h, la, lo, D]) => `${declination(la, lo, h, y).toFixed(2)} (${D})`).join(', '));
  out.push(`Declination 7 Mar 2014, 35,000 ft: 7N 94E ${decl(7, 94).toFixed(2)}, 0N 93E ${decl(0, 93).toFixed(2)}, 20S 93E ${decl(-20, 93).toFixed(2)}, 35S 93E ${decl(-35, 93).toFixed(2)} deg`);
  // 3. 7th arc: BTO 18,390 us at 20,000 ft at 93.7875E should be 34.2342S (UGIB p.52, same check as src/seventh-arc.js)
  let lo = -40, hi = -30; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; (bto(TEND, m, 93.7875, 20000 * FT / 1000) - 18390) * (bto(TEND, lo, 93.7875, 20000 * FT / 1000) - 18390) > 0 ? lo = m : hi = m; }
  out.push(`7th arc self-check: BTO 18,390 us, 20,000 ft at 93.7875E -> ${(-(lo + hi) / 2).toFixed(4)} S (UGIB p.52: 34.2342 S)`);
  const w = wx(secs('21:00:00'), -15, 93, isaP(35000));
  out.push(`${WX.e5 ? 'ERA5' : 'NCEP R1'} at 21:00, 15S 93E, FL350 (${isaP(35000).toFixed(0)} hPa): wind u ${w.u.toFixed(1)} v ${w.v.toFixed(1)} m/s, T ${w.T.toFixed(1)} K, speed of sound ${(soundMs(w.T) / KT).toFixed(0)} kt`);
  return out;
}

// ---------------- data fetch (free sources) ----------------
async function fetchInputs() {
  fs.mkdirSync(DATA, { recursive: true });
  for (const v of ['uwnd', 'vwnd', 'air']) { const f = path.join(DATA, `ncep-${v}.txt`); if (fs.existsSync(f)) continue;
    const r = await fetch(NCEP_BASE + NCEP_Q(v)); if (!r.ok) throw new Error('NCEP ' + v + ' ' + r.status); fs.writeFileSync(f, await r.text()); console.log('fetched', f); }
  const cof = path.join(DATA, 'wmm', 'WMM2010COF', 'WMM.COF');
  if (!fs.existsSync(cof)) throw new Error('missing ' + cof + ': download https://www.ngdc.noaa.gov/geomag/WMM/data/WMM2010/WMM2010COF.zip and unzip into data/fp-src/wmm/');
}

// ---------------- search ----------------
const MODES = ['CTT', 'CMT', 'CTH', 'CMH', 'LNAV'];
const MODE_NAME = { CTT: 'constant true track', CMT: 'constant magnetic track', CTH: 'constant true heading', CMH: 'constant magnetic heading', LNAV: 'LNAV great circle' };
const COLOR = { CTT: '#d62728', CMT: '#ff7f0e', CTH: '#9467bd', CMH: '#8c564b', LNAV: '#1f77b4' };
// turn window: after the 18:25:27 log-on, and complete before the first call starts at 18:39:53 (DSTG p.32)
const T_LO = secs('18:25:30'), T_HI = secs('18:39:53');
// parameter vector x = [v1 kt, tTurn s, theta deg, speed (Mach with wind, TAS kt without)]
const toP = (mode, x) => ({ mode, v1: x[0], tTurn: x[1], theta: x[2], speed: x[3] });
function clampX(x, opt) { return [Math.max(380, Math.min(540, x[0])), Math.max(T_LO, Math.min(T_HI, x[1])), x[2], opt.wind ? Math.max(0.60, Math.min(0.90, x[3])) : Math.max(330, Math.min(540, x[3]))]; }
function nelderMead(f, x0, steps, iters = 300) {
  const n = x0.length; let S = [x0, ...steps.map((s, i) => x0.map((v, j) => j === i ? v + s : v))].map(x => ({ x, f: f(x) }));
  for (let it = 0; it < iters; it++) {
    S.sort((a, b) => a.f - b.f);
    if (Math.abs(S[n].f - S[0].f) < 1e-4 && it > 40) break;
    const c = S[0].x.map((_, j) => S.slice(0, n).reduce((s, p) => s + p.x[j], 0) / n), w = S[n];
    const pt = a => c.map((v, j) => v + a * (w.x[j] - v)), r = { x: pt(-1) }; r.f = f(r.x);
    if (r.f < S[0].f) { const e = { x: pt(-2) }; e.f = f(e.x); S[n] = e.f < r.f ? e : r; }
    else if (r.f < S[n - 1].f) S[n] = r;
    else { const k = { x: pt(r.f < w.f ? -0.5 : 0.5) }; k.f = f(k.x); if (k.f < Math.min(r.f, w.f)) S[n] = k;
      else S = S.map((p, i) => i ? (q => ({ x: q, f: f(q) }))(p.x.map((v, j) => S[0].x[j] + 0.5 * (v - S[0].x[j]))) : p); }
  }
  S.sort((a, b) => a.f - b.f); return S[0];
}
function fitMode(mode, opt, log, fixSpeed = null) {
  if (fixSpeed != null) {   // profile: speed held fixed, the other three parameters fitted
    const g = y => score(toP(mode, clampX([...y, fixSpeed], opt)), opt).chi, cand = [];
    for (const v1 of [430, 470, 510]) for (let tt = T_LO; tt <= T_HI; tt += 150) for (let th = 150; th <= 215; th += 2.5) cand.push({ x: [v1, tt, th], f: g([v1, tt, th]) });
    cand.sort((a, b) => a.f - b.f); const seeds = []; for (const c of cand) { if (seeds.every(q => Math.abs(q.x[2] - c.x[2]) > 4)) seeds.push(c); if (seeds.length >= 3) break; }
    let b = null; for (const q of seeds) { const r = nelderMead(g, nelderMead(g, q.x, [15, 120, 1.5]).x, [5, 40, 0.3]); if (!b || r.f < b.f) b = r; }
    return { x: clampX([...b.x, fixSpeed], opt), f: b.f };
  }
  const f = x => score(toP(mode, clampX(x, opt)), opt).chi;
  // coarse grid
  const cand = [], speeds = opt.wind ? [0.70, 0.73, 0.76, 0.79, 0.82, 0.85] : [380, 410, 440, 470, 500, 530];
  for (const v1 of [430, 470, 510]) for (let tt = T_LO; tt <= T_HI; tt += 150) for (let th = 150; th <= 215; th += 2.5) for (const sp of speeds) {
    const x = [v1, tt, th, sp]; cand.push({ x, f: f(x) }); }
  cand.sort((a, b) => a.f - b.f);
  // refine the best distinct seeds
  const seeds = []; for (const c of cand) { if (seeds.every(s => Math.abs(s.x[2] - c.x[2]) > 4 || Math.abs(s.x[3] - c.x[3]) > (opt.wind ? 0.04 : 40))) seeds.push(c); if (seeds.length >= 6) break; }
  let best = null;
  for (const s of seeds) { const r = nelderMead(f, s.x, [15, 120, 1.5, opt.wind ? 0.015 : 15]); const r2 = nelderMead(f, r.x, [5, 40, 0.3, opt.wind ? 0.004 : 4]); if (!best || r2.f < best.f) best = r2; }
  best.x = clampX(best.x, opt);
  if (log) log(`  ${mode}: coarse ${cand.length} paths, best coarse chi2 ${cand[0].f.toFixed(1)} -> refined ${best.f.toFixed(2)}  v1 ${best.x[0].toFixed(0)} kt, turn ${hhmm(best.x[1])}, theta ${best.x[2].toFixed(2)}, speed ${best.x[3].toFixed(opt.wind ? 3 : 0)}`);
  return best;
}
// 'free start' (as JON Sect. 6.2): the path starts at 19:41:03 anywhere on arc 2 (latitude L) and is scored only on 19:41-00:19
const T2 = secs('19:41:03');
function arcLon(t, target, lat, hKm) { let lo = 80, hi = 105; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; (bto(t, lat, m, hKm) - target) * (bto(t, lat, lo, hKm) - target) > 0 ? lo = m : hi = m; } return (lo + hi) / 2; }
const freeP = (mode, y, opt) => ({ mode, theta: y[1], speed: y[2], start: { t: T2, lat: y[0], lon: arcLon(T2, 11500, y[0], opt.ft * FT / 1000) } });
function fitFree(mode, opt, fixSpeed = null) {
  const clampY = y => [Math.max(-6, Math.min(8, y[0])), y[1], Math.max(0.6, Math.min(0.9, fixSpeed ?? y[2]))];
  const f = y => score(freeP(mode, clampY(y), opt), opt).chi, cand = [];
  for (let L = -5; L <= 7; L += 0.5) for (let th = 150; th <= 215; th += 2.5) for (const sp of fixSpeed != null ? [fixSpeed] : [0.70, 0.74, 0.78, 0.82, 0.86]) cand.push({ x: [L, th, sp], f: f([L, th, sp]) });
  cand.sort((a, b) => a.f - b.f); const seeds = []; for (const c of cand) { if (seeds.every(q => Math.abs(q.x[1] - c.x[1]) > 4 || Math.abs(q.x[0] - c.x[0]) > 2)) seeds.push(c); if (seeds.length >= 4) break; }
  let b = null; for (const q of seeds) { const r = nelderMead(f, nelderMead(f, q.x, [1, 1.5, fixSpeed != null ? 0 : 0.015]).x, [0.3, 0.3, fixSpeed != null ? 0 : 0.004]); if (!b || r.f < b.f) b = r; }
  const y = clampY(b.x), p = freeP(mode, y, opt), sc = score(p, opt), sim = simulate(p, opt, true);
  return { mode, arc2_lat: +y[0].toFixed(3), arc2_lon: +p.start.lon.toFixed(3), [mode === 'LNAV' ? 'initial_true_course_deg' : /M/.test(mode.slice(1)) ? 'magnetic_angle_deg' : 'true_angle_deg']: +y[1].toFixed(2), mach: +y[2].toFixed(4),
    chi2: +sc.chi.toFixed(3), chi2_bto: +sc.chiBto.toFixed(3), chi2_bfo: +sc.chiBfo.toFixed(3), n_measurements: sc.n, end_00_19_29: { lat: +sc.end.lat.toFixed(4), lon: +sc.end.lon.toFixed(4) },
    residuals: sc.res.map(r => ({ time_utc: r.time_utc, lat: +r.lat.toFixed(3), lon: +r.lon.toFixed(3), gs_kt: +r.gs_kt.toFixed(1), bto_res_us: r.bto_res != null ? +r.bto_res.toFixed(1) : undefined, bfo_res_hz: r.bfo_res != null ? +r.bfo_res.toFixed(1) : undefined })),
    track: sim.track.map(([lo, la]) => [+lo.toFixed(4), +la.toFixed(4)]) };
}
// Like-for-like check against the Independent Group's path shape (UGIB 2020: due south along 93.7875 E, a great circle
// BEDAX - South Pole; sources/likely-estimates.json). The 93.7875 E meridian does not reach arc 2 at 35,000 ft (arc 2's most
// easterly point is ~93.7 E), so the test path starts on arc 3 (20:41:05) at 93.7875 E and flies 180 deg true; only Mach is
// fitted; scored on BTO 20:41-00:19 and BFO 20:41-00:11 (incl. 23:14).
function meridianTest(opt) {
  const hKm = opt.ft * FT / 1000, t3 = secs('20:41:05'); let lo = -20, hi = -2;
  for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; (bto(t3, m, 93.7875, hKm) - 11740) * (bto(t3, lo, 93.7875, hKm) - 11740) > 0 ? lo = m : hi = m; }
  const L = (lo + hi) / 2; let b = null;
  for (let M = 0.70; M <= 0.8601; M += 0.001) { const p = { mode: 'CTT', theta: 180, speed: M, start: { t: t3, lat: L, lon: 93.7875 } }, sc = score(p, opt); if (!b || sc.chi < b.sc.chi) b = { M, sc }; }
  return { note: 'CTT 180 deg true from arc 3 at 93.7875 E (20:41:05), Mach fitted; BTO 20:41-00:19 and BFO 20:41-00:11 incl. 23:14', arc3_lat: +L.toFixed(3),
    arc3_bto_check_us: +bto(t3, L, 93.7875, hKm).toFixed(1), mach: +b.M.toFixed(3), chi2: +b.sc.chi.toFixed(3), chi2_bto: +b.sc.chiBto.toFixed(3), chi2_bfo: +b.sc.chiBfo.toFixed(3), n_measurements: b.sc.n,
    end_00_19_29: { lat: +b.sc.end.lat.toFixed(4), lon: +b.sc.end.lon.toFixed(4) },
    residuals: b.sc.res.map(r => ({ time_utc: r.time_utc, lat: +r.lat.toFixed(3), gs_kt: +r.gs_kt.toFixed(1), bto_res_us: r.bto_res != null ? +r.bto_res.toFixed(1) : undefined, bfo_res_hz: r.bfo_res != null ? +r.bfo_res.toFixed(1) : undefined })) };
}
// local posterior around the best fit (flat priors on the grid): weights exp(-chi2/2); returns weighted samples
function posterior(mode, best, opt) {
  const out = [], [v0, t0, th0, s0] = best.x, ds = opt.wind ? 0.004 : 4;
  for (let dv = -40; dv <= 40; dv += 20) for (let dt = -300; dt <= 300; dt += 100) for (let k = -10; k <= 10; k++) for (let l = -10; l <= 10; l++) {
    const x = clampX([v0 + dv, t0 + dt, th0 + 0.4 * k, s0 + ds * l], opt), sc = score(toP(mode, x), opt);
    out.push({ x, chi: sc.chi, lat: sc.end.lat, lon: sc.end.lon });
  }
  return out;
}
const wq = (arr, q) => { const s = [...arr].sort((a, b) => a.v - b.v), tot = s.reduce((a, b) => a + b.w, 0); let c = 0; for (const e of s) { c += e.w; if (c >= q * tot) return e.v; } return s.at(-1).v; };

function describe(mode, x, opt) {
  const p = toP(mode, x), sc = score(p, opt), sim = simulate(p, opt, true);
  const post = sc.res.filter(r => secsOf(r.time_utc) > x[1]);
  return { mode, mode_name: MODE_NAME[mode], params: { pre_turn_ground_speed_kt: +x[0].toFixed(1), turn_time_utc: hhmm(x[1]), [opt.wind ? 'mach' : 'tas_kt']: +x[3].toFixed(opt.wind ? 4 : 1),
      [mode === 'LNAV' ? 'initial_true_course_deg' : /M/.test(mode.slice(1)) ? 'magnetic_angle_deg' : 'true_angle_deg']: +x[2].toFixed(2), altitude_ft: opt.ft, bfo_bias_hz: +sc.bias.toFixed(2) },
    at_bounds: [x[0] <= 380.01 && 'pre-turn speed at 380 kt limit', x[0] >= 539.99 && 'pre-turn speed at 540 kt limit', x[1] <= T_LO + 0.01 && 'turn at earliest allowed time', x[1] >= T_HI - 0.01 && 'turn at latest allowed time (18:39:53)'].filter(Boolean),
    chi2: +sc.chi.toFixed(3), chi2_bto: +sc.chiBto.toFixed(3), chi2_bfo: +sc.chiBfo.toFixed(3), n_measurements: sc.n,
    mean_ground_speed_after_turn_kt: +(post.reduce((s, r) => s + r.gs_kt, 0) / post.length).toFixed(1),
    end_00_19_29: { lat: +sc.end.lat.toFixed(4), lon: +sc.end.lon.toFixed(4), track_deg: +sc.end.trk.toFixed(1), ground_speed_kt: +(sc.end.gs / KT).toFixed(1) },
    at_messages: sc.res.map(r => ({ time_utc: r.time_utc, lat: +r.lat.toFixed(4), lon: +r.lon.toFixed(4), track_deg: +r.trk.toFixed(1), ground_speed_kt: +r.gs_kt.toFixed(1),
      ...(r.bto_meas ? { bto_meas_us: r.bto_meas, bto_pred_us: +r.bto_pred.toFixed(1), bto_res_us: +r.bto_res.toFixed(1), bto_used: r.bto_used } : {}),
      ...(r.bfo_meas ? { bfo_meas_hz: r.bfo_meas, bfo_pred_hz: +r.bfo_pred.toFixed(1), bfo_res_hz: +r.bfo_res.toFixed(1), bfo_used: r.bfo_used } : {}) })),
    track: sim.track.map(([lo, la]) => [+lo.toFixed(4), +la.toFixed(4)]) };
}
const secsOf = t => { const s = secs(t); return s < secs('12:00:00') ? s + 86400 : s; };

function run() {
  const t0 = Date.now(), log = s => console.log(s), MAIN = { wind: true, ft: 35000, bias: 150, bfoSd: 7 };
  const result = { meta: { built: new Date().toISOString().slice(0, 10), script: 'src/flight-paths.js', inputs: 'sources/flight-paths-inputs.json', write_up: 'sources/flight-paths.md',
    status: 'DRAFT for review: not on the map', main_config: `35,000 ft, ${ERA5 ? 'ERA5 (hourly, 0.25 deg, 10 levels 700-150 hPa)' : 'NCEP/NCAR R1'} wind and temperature, constant Mach, BFO bias 150 Hz fixed, BFO s.d. 7 Hz, BTO s.d. 29/62 us, JON message set`,
    wind_data: ERA5 ? ERA5.info : 'NCEP/NCAR Reanalysis 1, 6-hourly, 2.5 deg, 300/250/200 hPa (data/fp-src/ncep-*.txt)',
    ...(ERA5 ? {} : { note: 'NCEP comparison run (node src/flight-paths.js --ncep); the main result is sources/flight-paths.json (ERA5).' }) },
    checks: checks(), main: {}, sensitivity: {} };
  log('MAIN run'); const best = {};
  for (const m of MODES) best[m] = fitMode(m, MAIN, log);
  // posterior per mode and mode weights (equal prior per mode, same grid cell volume)
  const POST = {}; let Z = 0; const chiMin = Math.min(...MODES.map(m => best[m].f));
  for (const m of MODES) { POST[m] = posterior(m, best[m], MAIN); POST[m].forEach(s => s.w = Math.exp(-(s.chi - chiMin) / 2)); POST[m].Z = POST[m].reduce((a, s) => a + s.w, 0); Z += POST[m].Z; }
  for (const m of MODES) {
    const d = describe(m, best[m].x, MAIN), P = POST[m], lat = P.map(s => ({ v: s.lat, w: s.w }));
    d.weight = +(P.Z / Z).toFixed(4);
    d.crossing_lat_posterior = { median: +wq(lat, 0.5).toFixed(2), p2_5: +wq(lat, 0.025).toFixed(2), p16: +wq(lat, 0.16).toFixed(2), p84: +wq(lat, 0.84).toFixed(2), p97_5: +wq(lat, 0.975).toFixed(2),
      note: 'weighted by exp(-chi2/2) over a local grid around the best fit (v1 +-40 kt, turn +-5 min, angle +-4 deg, Mach +-0.04); flat priors' };
    const edge = P.filter(s => s.w > 0.01 * Math.max(...P.map(q => q.w)) && (Math.abs(s.x[2] - best[m].x[2]) > 3.9 || Math.abs(s.x[3] - best[m].x[3]) > 0.039)).length;
    d.crossing_lat_posterior.grid_edge_points_above_1pct = edge;
    result.main[m] = d;
    log(`  ${m}: weight ${d.weight}, crossing ${d.end_00_19_29.lat} ${d.end_00_19_29.lon}, 95% ${d.crossing_lat_posterior.p2_5}..${d.crossing_lat_posterior.p97_5} (edge pts ${edge})`);
  }
  const all = MODES.flatMap(m => POST[m].map(s => ({ v: s.lat, w: s.w })));
  result.main_all_modes_crossing_lat = { median: +wq(all, 0.5).toFixed(2), p2_5: +wq(all, 0.025).toFixed(2), p16: +wq(all, 0.16).toFixed(2), p84: +wq(all, 0.84).toFixed(2), p97_5: +wq(all, 0.975).toFixed(2) };
  // a family of good paths for the map: up to 40 draws from the combined posterior
  let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const pool = MODES.flatMap(m => POST[m].map(s => ({ ...s, mode: m }))), tot = pool.reduce((a, s) => a + s.w, 0), family = [];
  for (let k = 0; k < 40; k++) { let r = rnd() * tot; const s = pool.find(q => (r -= q.w) <= 0) || pool.at(-1); const d = describe(s.mode, s.x, MAIN); family.push({ mode: s.mode, chi2: d.chi2, end: d.end_00_19_29, params: d.params, track: d.track, at_messages: d.at_messages }); }
  // speed profile: best fit with Mach held fixed (why do faster/slower paths end further south/north?)
  log('MACH PROFILE'); result.mach_profile = {};
  for (const m of MODES) { result.mach_profile[m] = [];
    for (let M = 0.72; M <= 0.8601; M += 0.01) { const b = fitMode(m, MAIN, null, +M.toFixed(2)), d = describe(m, b.x, MAIN);
      result.mach_profile[m].push({ mach: +M.toFixed(2), chi2: d.chi2, chi2_bto: d.chi2_bto, chi2_bfo: d.chi2_bfo, lat: d.end_00_19_29.lat, lon: d.end_00_19_29.lon, mean_gs_kt: d.mean_ground_speed_after_turn_kt, turn: d.params.turn_time_utc, v1: d.params.pre_turn_ground_speed_kt, angle: d.params[Object.keys(d.params).find(k => /angle|course/.test(k))], at_bounds: d.at_bounds }); }
    log('  ' + m + ' ' + result.mach_profile[m].map(p => `${p.mach}:${p.chi2.toFixed(1)}@${p.lat.toFixed(1)}`).join(' ')); }
  // free start on arc 2 (no link to the radar track or the 18:25-18:40 data): best fit per mode, and a Mach profile
  log('FREE START (arc 2)'); result.free_start = { note: 'Path starts at 19:41:03 on arc 2 at a fitted latitude (JON Sect. 6.2 approach); scored on BTO 19:41-00:19 and BFO 19:41-00:11 incl. 23:14 only', best: {}, mach_profile: {} };
  for (const m of MODES) { const d = fitFree(m, MAIN); result.free_start.best[m] = d; log(`  ${m}: chi2 ${d.chi2} (n ${d.n_measurements}), arc2 lat ${d.arc2_lat}, Mach ${d.mach}, end ${d.end_00_19_29.lat} ${d.end_00_19_29.lon}`);
    result.free_start.mach_profile[m] = []; for (let M = 0.72; M <= 0.8601; M += 0.02) { const q = fitFree(m, MAIN, +M.toFixed(2)); result.free_start.mach_profile[m].push({ mach: +M.toFixed(2), chi2: q.chi2, arc2_lat: q.arc2_lat, lat: q.end_00_19_29.lat, lon: q.end_00_19_29.lon }); }
    log('    profile ' + result.free_start.mach_profile[m].map(q => `${q.mach}:${q.chi2.toFixed(1)}@${q.lat.toFixed(1)}`).join(' ')); }
  result.meridian_93_7875_test = meridianTest(MAIN); log('MERIDIAN 93.7875E test: ' + JSON.stringify(result.meridian_93_7875_test).slice(0, 300));
  // sensitivity runs (best fit per mode only)
  const SENS = { no_wind_constant_tas: { ...MAIN, wind: false }, fl300: { ...MAIN, ft: 30000 }, fl390: { ...MAIN, ft: 39000 },
    bias_fitted_prior_25hz: { ...MAIN, fitBias: true }, bfo_sd_4_3hz: { ...MAIN, bfoSd: 4.3 }, dstg_message_set: { ...MAIN, dstgSet: true } };
  for (const [k, opt] of Object.entries(SENS)) { log('SENSITIVITY ' + k); result.sensitivity[k] = {};
    for (const m of MODES) { const b = fitMode(m, opt, log), d = describe(m, b.x, opt); delete d.track; result.sensitivity[k][m] = d; } }
  if (ERA5 && fs.existsSync(path.join(ROOT, 'sources', 'flight-paths-ncep.json'))) result.comparison_vs_ncep = compareNcep(result);
  result.runtime_s = Math.round((Date.now() - t0) / 1000);
  fs.writeFileSync(path.join(ROOT, 'sources', ERA5 ? 'flight-paths.json' : 'flight-paths-ncep.json'), JSON.stringify(result, null, 1) + '\n');
  if (ERA5) writeGeo(result, family);
  log(`done in ${result.runtime_s} s`);
}
// per mode, the ERA5 result next to the R1 result in sources/flight-paths-ncep.json (main fit, posterior, free start)
function compareNcep(e) {
  const n = JSON.parse(fs.readFileSync(path.join(ROOT, 'sources', 'flight-paths-ncep.json'), 'utf8')), ang = p => p[Object.keys(p).find(k => /angle|course/.test(k))];
  const row = d => ({ chi2: d.chi2, chi2_bto: d.chi2_bto, chi2_bfo: d.chi2_bfo, weight: d.weight, mach: d.params.mach, pre_turn_ground_speed_kt: d.params.pre_turn_ground_speed_kt, turn_utc: d.params.turn_time_utc, angle_deg: ang(d.params),
    mean_gs_after_turn_kt: d.mean_ground_speed_after_turn_kt, at_bounds: d.at_bounds, crossing: { lat: d.end_00_19_29.lat, lon: d.end_00_19_29.lon }, lat_95: [d.crossing_lat_posterior.p2_5, d.crossing_lat_posterior.p97_5], lat_median: d.crossing_lat_posterior.median });
  const by_mode = {};
  for (const m of MODES) { const a = row(n.main[m]), b = row(e.main[m]);
    by_mode[m] = { ncep: a, era5: b, shift_km: +gcKm(a.crossing.lon, a.crossing.lat, b.crossing.lon, b.crossing.lat).toFixed(1), shift_lat_deg: +(b.crossing.lat - a.crossing.lat).toFixed(3), d_chi2: +(b.chi2 - a.chi2).toFixed(3) }; }
  const fs_ = {}; for (const m of MODES) { const a = n.free_start.best[m], b = e.free_start.best[m];
    fs_[m] = { ncep: { chi2: a.chi2, mach: a.mach, arc2_lat: a.arc2_lat, crossing: a.end_00_19_29 }, era5: { chi2: b.chi2, mach: b.mach, arc2_lat: b.arc2_lat, crossing: b.end_00_19_29 }, shift_km: +gcKm(a.end_00_19_29.lon, a.end_00_19_29.lat, b.end_00_19_29.lon, b.end_00_19_29.lat).toFixed(1) }; }
  const rank = r => MODES.slice().sort((x, y) => r.main[x].chi2 - r.main[y].chi2);
  return { by_mode, all_modes_crossing_lat: { ncep: n.main_all_modes_crossing_lat, era5: e.main_all_modes_crossing_lat }, mode_rank_by_chi2: { ncep: rank(n), era5: rank(e) },
    meridian_93_7875_test: { ncep: { chi2: n.meridian_93_7875_test.chi2, mach: n.meridian_93_7875_test.mach, crossing: n.meridian_93_7875_test.end_00_19_29 }, era5: { chi2: e.meridian_93_7875_test.chi2, mach: e.meridian_93_7875_test.mach, crossing: e.meridian_93_7875_test.end_00_19_29 } },
    free_start: fs_ };
}
function writeGeo(result, family) {
  const F = [], lic = 'CC BY 4.0', ARC = { '18:25:27': 1, '19:41:03': 2, '20:41:05': 3, '21:41:27': 4, '22:41:22': 5, '00:11:00': 6, '00:19:29': 7 };
  for (const f of family) F.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: f.track }, properties: { layer: 'flight-paths-draft', kind: 'family-path', mode: f.mode, chi2: f.chi2,
    speed_mach: f.params.mach, turn_time_utc: f.params.turn_time_utc, colour: COLOR[f.mode], method: 'derived', what: `Good-fitting path (${MODE_NAME[f.mode]}), drawn from the weighted set`, licence: lic } });
  for (const m of MODES) { const d = result.main[m];
    F.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: d.track }, properties: { layer: 'flight-paths-draft', kind: 'best-path', mode: m, mode_name: d.mode_name, speed_mach: d.params.mach,
      mean_ground_speed_kt: d.mean_ground_speed_after_turn_kt, turn_time_utc: d.params.turn_time_utc, score_chi2: d.chi2, n_measurements: d.n_measurements, weight: d.weight, colour: COLOR[m], method: 'derived',
      what: `Best-fitting ${d.mode_name} path from the last radar point (draft)`, confidence: 'Assumes one turn between 18:25 and 18:40, then a steady autopilot mode at constant Mach and 35,000 ft until 00:19, with no manoeuvres; see sources/flight-paths.md', licence: lic } });
    F.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [d.end_00_19_29.lon, d.end_00_19_29.lat] }, properties: { layer: 'flight-paths-draft', kind: 'arc7-crossing', mode: m, mode_name: d.mode_name,
      lat: d.end_00_19_29.lat, lon: d.end_00_19_29.lon, lat_95: [d.crossing_lat_posterior.p2_5, d.crossing_lat_posterior.p97_5], score_chi2: d.chi2, weight: d.weight, colour: COLOR[m], method: 'derived',
      what: `7th-arc crossing at 00:19:29 of the best ${d.mode_name} path`, licence: lic } });
    for (const a of d.at_messages) if (ARC[a.time_utc] && ARC[a.time_utc] < 7) F.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [a.lon, a.lat] }, properties: { layer: 'flight-paths-draft', kind: 'arc-position',
      arc: ARC[a.time_utc], time_utc: a.time_utc, mode: m, track_deg: a.track_deg, ground_speed_kt: a.ground_speed_kt, bto_res_us: a.bto_res_us, bfo_res_hz: a.bfo_res_hz, colour: COLOR[m], method: 'derived',
      what: `Arc ${ARC[a.time_utc]} at ${a.time_utc} UTC: where the best ${d.mode_name} path was`, licence: lic } });
  }
  fs.writeFileSync(path.join(ROOT, 'data', 'flight-paths-draft.geojson'), JSON.stringify({ type: 'FeatureCollection', features: F }) + '\n');
}

module.exports = { bto, bfoParts, sat, declination, simulate, score, secs, hhmm, MEAS, TEND, KT, NM,
  // for src/flight-manoeuvre.js: load WMM + declination grid + R1 wind once, and the path building blocks
  init: () => { if (!WMM) { WMM = loadWMM(); buildDecl(); loadWx(); } }, setWind: fn => { WX.e5 = fn; }, decl: (la, lo) => decl(la, lo), preTurn, groundVel, step, bearing, gcKm, isaP, soundMs, ecef, enu, IN, T_LO, T_HI, START, T0 };

// ---------------- main ----------------
if (require.main === module) (async () => {
  await fetchInputs(); WMM = loadWMM(); buildDecl(); loadWx();
  if (!process.argv.includes('--ncep')) { ERA5 = await require('./era5.js').load(); WX.e5 = ERA5.wx; console.log('wind/temperature: ERA5', JSON.stringify(ERA5.info)); }
  for (const l of checks()) console.log(l);
  if (process.argv.includes('--check')) return;
  if (process.argv.includes('--meridian')) { const o = { wind: true, ft: 35000, bias: 150, bfoSd: 7 }, fp = path.join(ROOT, 'sources', ERA5 ? 'flight-paths.json' : 'flight-paths-ncep.json'), r = JSON.parse(fs.readFileSync(fp, 'utf8')); r.meridian_93_7875_test = meridianTest(o); console.log(JSON.stringify(r.meridian_93_7875_test)); fs.writeFileSync(fp, JSON.stringify(r, null, 1) + '\n'); return; }
  // --recheck: the Inmarsat re-check (github.com/lilani-dk/mh370-inmarsat-recheck). (a) the BTO bias from my own calibration
  // (-495,675 us instead of -495,679, so +4 us on every prediction); (b) the BFO bias left free after the 18:25 log-on (prior s.d.
  // 1,000 Hz), to see which bias the flight data prefer on their own; (c) both. Best fit per mode; merged into flight-paths.json.
  if (process.argv.includes('--recheck')) { const MAIN = { wind: true, ft: 35000, bias: 150, bfoSd: 7 }, fp = path.join(ROOT, 'sources', 'flight-paths.json'), r = JSON.parse(fs.readFileSync(fp, 'utf8'));
    const RC = { own_bto_bias: { ...MAIN, btoShift: 4 }, bfo_bias_free: { ...MAIN, fitBias: true, biasPriorSd: 1000 }, own_bto_bias_and_bfo_bias_free: { ...MAIN, btoShift: 4, fitBias: true, biasPriorSd: 1000 } };
    r.recheck = { note: 'Inmarsat re-check: own BTO calibration (-495,675 us) and a free BFO bias after the 18:25 log-on; best fit per mode, same settings as main otherwise' };
    for (const [k, opt] of Object.entries(RC)) { r.recheck[k] = {}; for (const m of MODES) { const b = fitMode(m, opt, null), d = describe(m, b.x, opt); delete d.track; r.recheck[k][m] = d;
      console.log(k, m, 'chi2', d.chi2, 'bias', d.params.bfo_bias_hz, 'end', d.end_00_19_29.lat, d.end_00_19_29.lon, '| main', r.main[m].end_00_19_29.lat, r.main[m].end_00_19_29.lon); } }
    // bias profile: refit each mode with the BFO bias held at fixed values; how fast the fit gets worse shows how well the
    // flight data pin the bias down (a route change could otherwise absorb a different bias)
    r.recheck.bias_profile = {};
    for (const m of MODES) { r.recheck.bias_profile[m] = [];
      for (let B = 110; B <= 190; B += 10) { const opt = { ...MAIN, bias: B }, b = fitMode(m, opt, null), d = describe(m, b.x, opt);
        r.recheck.bias_profile[m].push({ bias_hz: B, chi2: d.chi2, lat: d.end_00_19_29.lat, lon: d.end_00_19_29.lon }); }
      console.log('profile', m, r.recheck.bias_profile[m].map(q => `${q.bias_hz}:${q.chi2.toFixed(1)}@${q.lat.toFixed(1)}`).join(' ')); }
    fs.writeFileSync(fp, JSON.stringify(r, null, 1) + '\n'); return; }
  if (process.argv.includes('--free')) { const o = { wind: true, ft: 35000, bias: 150, bfoSd: 7 }; for (const m of MODES) { const d = fitFree(m, o); delete d.track; console.log(m, d.chi2, d.n_measurements, d.arc2_lat, d.mach, JSON.stringify(d.end_00_19_29)); } return; }
  if (process.argv.includes('--probe')) { const o = { wind: true, ft: 35000, bias: 150, bfoSd: 7 }; let t = Date.now(); for (let i = 0; i < 200; i++) score({ mode: 'CMH', v1: 480, tTurn: secs('18:35:00'), theta: 185, speed: 0.8 }, o); console.log('ms/path', (Date.now() - t) / 200); const ms = process.argv.slice(3); if (ms[0] === 'profile') { for (let M = 0.72; M <= 0.8601; M += 0.01) { const b = fitMode(ms[1], o, null, +M.toFixed(2)); console.log(M.toFixed(2), b.f.toFixed(1)); } return; } for (const m of (ms.length ? ms : ['CTT'])) { t = Date.now(); const b = fitMode(m, o, console.log); console.log(JSON.stringify(describe(m, b.x, o).at_messages)); console.log('s', (Date.now() - t) / 1000); } return; }
  run();
})().catch(e => { console.error(e); process.exit(1); });
