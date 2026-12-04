// Open debris-drift test: which part of the 7th arc best explains where and when MH370 debris was found?
// Forward Monte Carlo on free data, in the spirit of the CSIRO work (Griffin et al. 2016-2017) but fully reproducible:
//   currents  OSCAR v2 final, daily 0.25 deg, top-30 m average incl. wind-driven (Ekman) flow (NASA PO.DAAC, OPeNDAP subset)
//   wind      MERRA-2 10 m wind, 6-hourly (NASA GES DISC, OPeNDAP subset); debris gets a share of it (windage)
//   start     8 March 2014 00:19 UTC, along the 7th arc (ATSB reference arc) 20-40 S, across-arc offsets
//   motion    6-hour steps, bilinear in space, linear in time, random walk (eddy diffusivity), no beaching on the coarse grid
//   test      for each debris find (sources/likely-estimates.json, placed items): the share of particles from each arc
//             position that come within R km of the find before its find date. The flaperon also needs to arrive in the
//             120 days before it was found (barnacle growth showed it was afloat until shortly before; Al-Qattan 2023).
// Every assumption is in CFG below and recorded in the output. Output: sources/drift-results.json, layers/drift-arc.geojson
//   node src/drift.js
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), D = p => path.join(ROOT, 'data', p);
const CFG = {
  start: '2014-03-08T00:19:00Z', end: '2016-12-31T00:00:00Z', dt_h: 6,
  lat_from: -40, lat_to: -20, lat_step: 0.25, offsets_km: [-60, -30, 0, 30, 60], per_start: 120,
  windage: [0.005, 0.015, 0.025],         // share of the 10 m wind added to the current (low, mid, high floating debris)
  K_m2s: 1000,                            // eddy diffusivity for the random walk
  R_km: 50,                               // "arrived" = within this distance of the find location
  flaperon_window_days: 120, eps: 1e-3,   // flaperon must arrive within 120 days before its find date; eps keeps zeros finite
  seed: 12345,
  // No MH370 debris was ever found in Western Australia (ATSB/CSIRO). Expected WA finds for a start = (finds elsewhere, 18)
  // x (share of its particles reaching the WA coast / share reaching any find location) x wa_report; likelihood exp(-expected).
  // ASSUMPTION wa_report: how likely a piece on a WA beach is found and reported, relative to the African and island coasts.
  wa_report: 1, smooth_deg: 0.5,
  // windage direction: degrees to the LEFT of downwind (CSIRO 2017: the real flaperon 'goes about 20 degrees to the left')
  leeway_angle_deg: 0,
};
// Western Australia coast, 21.5-35 S (approximate line through coastal points)
const WA = [[113.6, -21.8], [113.4, -23.0], [113.7, -24.2], [113.2, -25.6], [113.9, -26.8], [114.2, -28.4], [114.9, -29.8], [115.0, -30.9], [115.6, -32.6], [115.0, -33.6], [115.0, -34.3], [116.0, -35.0]];
if (process.env.DRIFT_CFG) Object.assign(CFG, JSON.parse(process.env.DRIFT_CFG));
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
  // ---- arc and starts
  const arc = JSON.parse(fs.readFileSync(path.join(ROOT, 'layers', 'arc7.geojson'))).features.find(f => f.properties.layer === 'arc7-atsb-reference').geometry.coordinates;
  const onArc = lat => { for (let i = 1; i < arc.length; i++) { const [x0, y0] = arc[i - 1], [x1, y1] = arc[i]; if ((y0 - lat) * (y1 - lat) <= 0 && y0 !== y1) { const a = (lat - y0) / (y1 - y0); return [x0 + a * (x1 - x0), lat, Math.atan2((y1 - y0), (x1 - x0) * Math.cos(lat * rad))]; } } return null; };
  const starts = [];
  for (let lat = CFG.lat_from; lat <= CFG.lat_to + 1e-9; lat += CFG.lat_step) { const p = onArc(+lat.toFixed(3)); if (!p) continue; const [ax, ay, ang] = p;
    for (const off of CFG.offsets_km) { const nx = -Math.sin(ang), ny = Math.cos(ang);   // unit normal to the arc (east-ish side positive)
      const sgn = nx > 0 ? 1 : -1; starts.push({ lat: +lat.toFixed(3), off, x: ax + sgn * nx * off / (111.32 * Math.cos(ay * rad)), y: ay + sgn * ny * off / 110.57 }); } }
  // ---- finds
  const SRC = JSON.parse(fs.readFileSync(path.join(ROOT, 'sources', 'likely-estimates.json')));
  // DRIFT_DATES='{"item-04":"2015-12-23"}' replaces find dates (sensitivity runs: earlier sightings, sources/debris-catalogue.md)
  const DATES = process.env.DRIFT_DATES ? JSON.parse(process.env.DRIFT_DATES) : {};
  const finds = SRC.debris.filter(d => d.lat != null).map(d => ({ id: d.id, item: d.item, x: d.lon, y: d.lat, t: (Date.parse((DATES[d.id] || d.found) + 'T12:00:00Z') - Date.UTC(2014, 2, 8)) / DAY, flaperon: /flaperon/i.test(d.item) }));
  // ---- optional: coast cells (DRIFT_COAST=sources/coast-cells.json, src/coast-effort.js): for every start, the share of its
  // particles that came within R km of each 1° stretch of the Indian Ocean coast by the end; for the reporting-effort test
  // (src/drift-reporting.js). Lookup on a 0.25° grid: a box counts for a cell if its centre is within R km of the cell's coast.
  const COAST = process.env.DRIFT_COAST ? JSON.parse(fs.readFileSync(path.join(ROOT, process.env.DRIFT_COAST))).cells : null;
  const coastBox = new Map(), coastHit = COAST ? new Float64Array(starts.length * COAST.length) : null;
  if (COAST) for (const [ci, cc] of COAST.entries()) for (const [px, py] of cc.pts) {
    const r = CFG.R_km / 110.57, rx = r / Math.cos(py * rad);
    for (let bx = Math.floor((px - rx) * 4); bx <= Math.floor((px + rx) * 4); bx++) for (let by = Math.floor((py - r) * 4); by <= Math.floor((py + r) * 4); by++) {
      const cx = (bx + .5) / 4, cy = (by + .5) / 4; if (Math.hypot((cx - px) * 111.32 * Math.cos(cy * rad), (cy - py) * 110.57) > CFG.R_km) continue;
      const k = bx * 100000 + by; let a = coastBox.get(k); if (!a) coastBox.set(k, a = new Set()); a.add(ci); } }
  for (const [k, v] of coastBox) coastBox.set(k, Int32Array.from(v));
  // ---- run
  const steps = Math.floor((t1 - t0) / (CFG.dt_h * 36e5)), dts = CFG.dt_h * 3600, sig = Math.sqrt(2 * CFG.K_m2s * dts);
  const ca = Math.cos(CFG.leeway_angle_deg * rad), sa = Math.sin(CFG.leeway_angle_deg * rad);   // rotate the wind vector counter-clockwise = to the left
  const hit = new Float64Array(starts.length * finds.length), waHit = new Float64Array(starts.length), anyHit = new Float64Array(starts.length);   // share of a start's particles that reached each find in time
  const R2 = CFG.R_km ** 2, ts = (t0 - Date.UTC(2014, 2, 8)) / DAY;
  // optional: keep the paths of particles that reached a find (every 2 days, up to the arrival), for the paths layer
  const PATHS = process.env.DRIFT_PATHS ? finds.map(() => []) : null, MAXP = 300, trk = [];
  for (const [si, s] of starts.entries()) {
    for (const wnd of CFG.windage) for (let n = 0; n < CFG.per_start; n++) {
      let x = s.x, y = s.y, alive = true, wa = 0, anyFind = 0; const got = new Uint8Array(finds.length), cgot = COAST ? new Uint8Array(COAST.length) : null; if (PATHS) { trk.length = 0; trk.push([+x.toFixed(2), +y.toFixed(2)]); }
      for (let st = 0; st < steps && alive; st++) {
        const td = ts + st * dts / 86400, c = cur(x, y, td); if (!c) { alive = false; break; }   // ran aground on the coarse grid
        const w0 = wind(x, y, td), w = [w0[0] * ca - w0[1] * sa, w0[0] * sa + w0[1] * ca], ux = c[0] + wnd * w[0] + sig * gauss() / dts, vy = c[1] + wnd * w[1] + sig * gauss() / dts;
        x += ux * dts / (111320 * Math.cos(y * rad)); y += vy * dts / 110574;
        if (PATHS && (st & 7) === 7) trk.push([+x.toFixed(2), +y.toFixed(2)]);
        if ((st & 3) === 3) for (const [fi, f] of finds.entries()) { if (got[fi] || td > f.t) continue; if (f.flaperon && td < f.t - CFG.flaperon_window_days) continue;
          const dx = (x - f.x) * 111.32 * Math.cos(y * rad), dy = (y - f.y) * 110.57; if (dx * dx + dy * dy < R2) { got[fi] = 1;
            if (PATHS) { const P = PATHS[fi], rec = { lat: s.lat, off: s.off, wnd, days: +td.toFixed(0), path: [...trk, [+x.toFixed(2), +y.toFixed(2)]] }; if (P.length < MAXP) P.push(rec); else { const k = Math.floor(rnd() * (P.length + 1)); if (k < MAXP) P[k] = rec; } } } }
        if (COAST && (st & 3) === 3) { const a = coastBox.get(Math.floor(x * 4) * 100000 + Math.floor(y * 4)); if (a) for (const ci of a) cgot[ci] = 1; }
        if ((st & 3) === 3) { if (!anyFind) for (const f of finds) { const dx = (x - f.x) * 111.32 * Math.cos(y * rad), dy = (y - f.y) * 110.57; if (dx * dx + dy * dy < R2) { anyFind = 1; break; } }
          if (!wa && x > 110) for (let k = 1; k < WA.length; k++) { const [ax, ay] = WA[k - 1], [bx, by] = WA[k]; const cx = Math.cos(y * rad) * 111.32, px = (x - ax) * cx, py = (y - ay) * 110.57, qx = (bx - ax) * cx, qy = (by - ay) * 110.57; const tt = Math.max(0, Math.min(1, (px * qx + py * qy) / (qx * qx + qy * qy))); if ((px - tt * qx) ** 2 + (py - tt * qy) ** 2 < R2) { wa = 1; break; } } }
      }
      if (process.env.DRIFT_DEBUG && n === 0) console.log(`  start ${s.lat}/${s.off} windage ${wnd}: end ${y.toFixed(2)} ${x.toFixed(2)}, moved ${Math.hypot((x - s.x) * 111.32 * Math.cos(y * rad), (y - s.y) * 110.57).toFixed(0)} km${alive ? '' : ' (aground)'}`);
      for (let fi = 0; fi < finds.length; fi++) if (got[fi]) hit[si * finds.length + fi] += 1 / (CFG.per_start * CFG.windage.length);
      if (COAST) for (let ci = 0; ci < COAST.length; ci++) if (cgot[ci]) coastHit[si * COAST.length + ci] += 1 / (CFG.per_start * CFG.windage.length);
      waHit[si] += wa / (CFG.per_start * CFG.windage.length); anyHit[si] += anyFind / (CFG.per_start * CFG.windage.length);
    }
    if (si % 20 === 0) console.log(`start ${si + 1}/${starts.length} (${s.lat}, ${s.off} km)`);
  }
  if (PATHS) fs.writeFileSync(process.env.DRIFT_PATHS, JSON.stringify(finds.map((f, i) => ({ id: f.id, item: f.item, x: f.x, y: f.y, found_day: Math.round(f.t), paths: PATHS[i] }))));
  // ---- likelihood per arc latitude (offsets pooled)
  const lats = [...new Set(starts.map(s => s.lat))].sort((a, b) => a - b);
  const rows = lats.map(lat => { const ss = starts.map((s, i) => [s, i]).filter(([s]) => Math.abs(s.lat - lat) <= CFG.smooth_deg + 1e-9);
    const p = finds.map((f, fi) => ss.reduce((a, [, i]) => a + hit[i * finds.length + fi], 0) / ss.length);
    const fwa = ss.reduce((a, [, i]) => a + waHit[i], 0) / ss.length, fany = ss.reduce((a, [, i]) => a + anyHit[i], 0) / ss.length;
    const expWA = finds.length * CFG.wa_report * fwa / Math.max(fany, 1e-4), logFinds = p.reduce((a, v) => a + Math.log(v + CFG.eps), 0);
    return { lat, logL: logFinds - expWA, logFinds, expWA, fwa, fany, p, reached: p.filter(v => v > 0).length }; });
  const mx = Math.max(...rows.map(r => r.logL)); let Z = 0; for (const r of rows) { r.w = Math.exp(r.logL - mx); Z += r.w; } for (const r of rows) r.post = r.w / Z;
  const best = rows.reduce((a, b) => b.post > a.post ? b : a);
  const cum = []; let c = 0; for (const r of rows) { c += r.post; cum.push([r.lat, c]); }
  const q = v => cum.find(([, cc]) => cc >= v)[0];
  const out = { run: new Date().toISOString().slice(0, 10), currents: FIELD.label, ...(process.env.DRIFT_DATES ? { date_overrides: DATES } : {}), config: CFG, finds: finds.map(f => f.id), best_lat: best.lat, interval_68: [q(0.16), q(0.84)], interval_95: [q(0.025), q(0.975)],
    rows: rows.map(r => ({ lat: r.lat, posterior: +r.post.toFixed(5), finds_reached: r.reached, share_to_WA: +r.fwa.toFixed(4), share_to_finds: +r.fany.toFixed(4), expected_WA_finds: +r.expWA.toFixed(2), logL_finds: +r.logFinds.toFixed(2), p: r.p.map(v => +v.toFixed(4)) })) };
  if (COAST) { out.coast_cells = process.env.DRIFT_COAST; out.coast = lats.map(lat => { const ss = starts.map((s, i) => [s, i]).filter(([s]) => Math.abs(s.lat - lat) <= CFG.smooth_deg + 1e-9);
    return COAST.map((_, ci) => +(ss.reduce((a, [, i]) => a + coastHit[i * COAST.length + ci], 0) / ss.length).toFixed(5)); }); }
  fs.writeFileSync(path.join(ROOT, 'sources', process.env.DRIFT_OUT || 'drift-results.json'), JSON.stringify(out, null, 1) + '\n');
  console.log(`best arc latitude ${best.lat}; 68% ${out.interval_68.join(' to ')}; 95% ${out.interval_95.join(' to ')}`);
  for (const r of rows.filter((_, i) => i % 2 === 0)) console.log(r.lat.toFixed(2), 'post', r.post.toFixed(4), 'finds reached', r.reached + '/' + finds.length, 'to WA', (100 * r.fwa).toFixed(1) + '%', 'to finds', (100 * r.fany).toFixed(1) + '%', 'exp WA finds', r.expWA.toFixed(1));
})().catch(e => { console.error(e); process.exit(1); });
