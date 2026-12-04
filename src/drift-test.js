// Skill test of the drift model (src/drift.js) against real drifting buoys (NOAA GDP, data/drifters-2014-2016.json):
// start virtual particles where a buoy was, run them with the same currents, wind and random walk, and compare with where
// the buoy really was 30, 90 and 180 days later. Baseline: the buoy did not move. Skill = 1 - model error / baseline error.
// Drogued buoys follow the 15 m current (no windage); buoys that lost their drogue float like debris (windage tested).
// The data loading and current/wind lookup below are the same code as in src/drift.js.
//   node src/fetch-drifters.mjs && node src/drift-test.js   -> sources/drift-test.json
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), D = p => path.join(ROOT, 'data', p);
const CFG = { start: '2014-03-08T00:19:00Z', end: '2016-12-31T00:00:00Z', dt_h: 6, K_m2s: 1000, seed: 7 };
const rad = Math.PI / 180;
let seed = CFG.seed; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
(async () => {
  const h5 = await import('h5wasm/node'); await h5.ready;
  const t0 = Date.parse(CFG.start), t1 = Date.parse(CFG.end), DAY = 864e5;
  const days = []; for (let t = Date.UTC(2014, 2, 8); t <= t1; t += DAY) days.push(new Date(t).toISOString().slice(0, 10).replace(/-/g, ''));
  // ---- currents: OSCAR [lon][lat] per day -> Int16 cm/s, -32768 = land/missing
  const first = new h5.File(D('oscar/' + days[0] + '.nc4'), 'r'); const OLON = first.get('lon').value, OLAT = first.get('lat').value;
  const NX = OLON.length, NY = OLAT.length, NC = NX * NY; first.close();
  const U = new Int16Array(NC * days.length), V = new Int16Array(NC * days.length);
  let nd = 0;
  for (const [k, d] of days.entries()) { const f = D('oscar/' + d + '.nc4'); if (!fs.existsSync(f)) throw new Error('missing currents ' + d);
    const h = new h5.File(f, 'r'), u = h.get('u').value, v = h.get('v').value;
    for (let i = 0; i < NC; i++) { U[k * NC + i] = u[i] < -900 || isNaN(u[i]) ? -32768 : Math.round(u[i] * 100); V[k * NC + i] = v[i] < -900 || isNaN(v[i]) ? -32768 : Math.round(v[i] * 100); } h.close(); nd++; }
  // ---- wind: MERRA-2 [t][lat][lon], 4 per day -> Int16 dm/s
  const fw = new h5.File(D('merra/' + days[0] + '.nc4'), 'r'); const WLON = fw.get('lon').value, WLAT = fw.get('lat').value;
  const WX = WLON.length, WY = WLAT.length, WC = WX * WY; fw.close();
  const WU = new Int16Array(WC * days.length * 4), WV = new Int16Array(WC * days.length * 4);
  for (const [k, d] of days.entries()) { const f = D('merra/' + d + '.nc4'); if (!fs.existsSync(f)) throw new Error('missing wind ' + d);
    const h = new h5.File(f, 'r'), u = h.get('U10M').value, v = h.get('V10M').value;
    for (let i = 0; i < WC * 4; i++) { WU[k * WC * 4 + i] = Math.round(u[i] * 10); WV[k * WC * 4 + i] = Math.round(v[i] * 10); } h.close(); }
  console.log(`loaded ${nd} days of currents and winds`);
  const ox0 = OLON[0], oy0 = OLAT[0], odx = OLON[1] - OLON[0], ody = OLAT[1] - OLAT[0];
  const wx0 = WLON[0], wy0 = WLAT[0], wdx = WLON[1] - WLON[0], wdy = WLAT[1] - WLAT[0];
  // current at (lon, lat, time in days since 8 Mar 00:00); returns null on land
  let cur = (x, y, td) => { const k = Math.min(days.length - 2, Math.max(0, Math.floor(td))), a = td - k;
    const fx = (x - ox0) / odx, fy = (y - oy0) / ody, i = Math.floor(fx), j = Math.floor(fy); if (i < 0 || j < 0 || i >= NX - 1 || j >= NY - 1) return null;
    const bx = fx - i, by = fy - j; let su = 0, sv = 0, sw = 0;
    for (const [di, dj, w] of [[0, 0, (1 - bx) * (1 - by)], [1, 0, bx * (1 - by)], [0, 1, (1 - bx) * by], [1, 1, bx * by]]) {
      const c = (i + di) * NY + (j + dj), u0 = U[k * NC + c], u1 = U[(k + 1) * NC + c]; if (u0 === -32768 || u1 === -32768) continue;
      su += w * ((1 - a) * u0 + a * u1); sv += w * ((1 - a) * V[k * NC + c] + a * V[(k + 1) * NC + c]); sw += w; }
    return sw < 0.5 ? null : [su / sw / 100, sv / sw / 100]; };
  let wind = (x, y, td) => { const q = Math.min(days.length * 4 - 1, Math.max(0, Math.round(td * 4))), fx = (x - wx0) / wdx, fy = (y - wy0) / wdy, i = Math.round(fx), j = Math.round(fy);
    if (i < 0 || j < 0 || i >= WX || j >= WY) return [0, 0]; const c = q * WC + j * WX + i; return [WU[c] / 10, WV[c] / 10]; };
  // drift ensemble: CURRENTS=bran|hycom, STOKES=1 and/or WIND=era5 swap in other fields (src/drift-fields.js); default unchanged
  const FIELD = await require('./drift-fields').fromEnv(cur, days); cur = FIELD.cur; if (FIELD.wind) wind = FIELD.wind;   // WIND=era5
  const B = JSON.parse(fs.readFileSync(D('drifters-2014-2016.json')));
  const day0 = Date.UTC(2014, 2, 8) / 1000, dts = CFG.dt_h * 3600, sig = Math.sqrt(2 * CFG.K_m2s * dts), NP = 40;
  const km = (x1, y1, x2, y2) => Math.hypot((x2 - x1) * 111.32 * Math.cos((y1 + y2) / 2 * rad), (y2 - y1) * 110.57);
  const H = [30, 90, 180], cases = [['drogued', 0], ['undrogued', 0], ['undrogued', 0.01], ['undrogued', 0.02], ['undrogued', 0.03]];
  const res = {}; for (const [k, w] of cases) for (const h of H) res[`${k} ${w} ${h}`] = { model: [], still: [] };
  for (const b of B) {
    const P = b.pts; let lastStart = -1e12;
    for (let i = 0; i < P.length; i++) { const [t, x, y] = P[i]; if (t - lastStart < 30 * 86400) continue;
      const drogued = !(b.drogue_lost && t >= b.drogue_lost);
      for (const h of H) { const target = t + h * 86400, j = P.findIndex(q => Math.abs(q[0] - target) < 3 * 3600); if (j < 0) continue;
        if (drogued && b.drogue_lost && target >= b.drogue_lost) continue;   // the buoy keeps one state for the whole segment
        for (const [k, w] of cases) { if ((k === 'drogued') !== drogued) continue;
          let sx = 0, sy = 0, n = 0;
          for (let p = 0; p < NP; p++) { let px = x, py = y, ok = true;
            for (let s = 0; s < h * 4; s++) { const td = (t - day0) / 86400 + s / 4, c = cur(px, py, td); if (!c) { ok = false; break; }
              const wv = wind(px, py, td), ux = c[0] + w * wv[0] + sig * gauss() / dts, vy = c[1] + w * wv[1] + sig * gauss() / dts;
              px += ux * dts / (111320 * Math.cos(py * rad)); py += vy * dts / 110574; }
            if (ok) { sx += px; sy += py; n++; } }
          if (n < NP / 2) continue;
          const r = res[`${k} ${w} ${h}`]; r.model.push(km(sx / n, sy / n, P[j][1], P[j][2])); r.still.push(km(x, y, P[j][1], P[j][2])); } }
      lastStart = t; }
  }
  const med = a => { const s = [...a].sort((p, q) => p - q); return s.length ? s[s.length >> 1] : NaN; };
  const out = {};
  for (const [key, r] of Object.entries(res)) { if (!r.model.length) continue; const m = med(r.model), s = med(r.still);
    out[key] = { segments: r.model.length, median_error_km: Math.round(m), median_no_motion_km: Math.round(s), skill: +(1 - m / s).toFixed(2) };
    console.log(key.padEnd(18), 'n=' + String(r.model.length).padStart(4), 'model error', String(Math.round(m)).padStart(4), 'km | buoy moved', String(Math.round(s)).padStart(4), 'km | skill', (1 - m / s).toFixed(2)); }
  fs.writeFileSync(path.join(ROOT, 'sources', process.env.DRIFT_OUT || 'drift-test.json'), JSON.stringify({ run: new Date().toISOString().slice(0, 10), currents: FIELD.label, buoys: B.length, results: out }, null, 1) + '\n');
})().catch(e => { console.error(e); process.exit(1); });
