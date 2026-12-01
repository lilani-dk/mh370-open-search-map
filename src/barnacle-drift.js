// Phase 3 (sources/barnacles.md), step 1: which drift paths from the 7th arc bring a flaperon-like object to Réunion when the
// real flaperon was found (29 July 2015), and where were they while the published barnacle grew (from mid January 2015)?
// Same open model as src/drift.js (OSCAR currents, MERRA-2 wind, windage, eddy random walk), forward from the ATSB reference
// 7th arc at 00:19 UTC on 8 March 2014. A particle "arrives" if it is within ARRIVE_KM of Réunion at any time in the last
// ARRIVE_DAYS days before the find. For those, daily positions from 15 January to 30 July 2015 are kept.
//   node src/barnacle-drift.js   -> data/barnacle-paths.json (not committed; large), printed counts per start latitude
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), D = p => path.join(ROOT, 'data', p);
const CFG = { start: '2014-03-08T00:19:00Z', end: '2015-07-30T00:00:00Z', dt_h: 6, lat_from: -40, lat_to: -20, lat_step: 0.25, offsets_km: [-30, 0, 30],
  per_start: 150, windage: [0.005, 0.01, 0.015], K_m2s: 1000, seed: 2015, reunion: [55.53, -21.11], arrive_km: 150, arrive_days: 20,
  find: '2015-07-29T12:00:00Z', keep_from: '2015-01-15T00:00:00Z' };
if (process.env.BARNACLE_CFG) Object.assign(CFG, JSON.parse(process.env.BARNACLE_CFG));
const rad = Math.PI / 180, DAY = 864e5, base = Date.UTC(2014, 2, 8);
let seed = CFG.seed; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
(async () => {
  const h5 = await import('h5wasm/node'); await h5.ready;
  const t0 = Date.parse(CFG.start), t1 = Date.parse(CFG.end);
  const days = []; for (let t = base; t <= t1 + DAY; t += DAY) days.push(new Date(t).toISOString().slice(0, 10).replace(/-/g, ''));
  const first = new h5.File(D('oscar/' + days[0] + '.nc4'), 'r'); const OLON = first.get('lon').value, OLAT = first.get('lat').value; first.close();
  const NX = OLON.length, NY = OLAT.length, NC = NX * NY, U = new Int16Array(NC * days.length), V = new Int16Array(NC * days.length);
  for (const [k, d] of days.entries()) { const h = new h5.File(D('oscar/' + d + '.nc4'), 'r'), u = h.get('u').value, v = h.get('v').value;
    for (let i = 0; i < NC; i++) { U[k * NC + i] = u[i] < -900 || isNaN(u[i]) ? -32768 : Math.round(u[i] * 100); V[k * NC + i] = v[i] < -900 || isNaN(v[i]) ? -32768 : Math.round(v[i] * 100); } h.close(); }
  const fw = new h5.File(D('merra/' + days[0] + '.nc4'), 'r'); const WLON = fw.get('lon').value, WLAT = fw.get('lat').value; fw.close();
  const WX = WLON.length, WY = WLAT.length, WC = WX * WY, WU = new Int16Array(WC * days.length * 4), WV = new Int16Array(WC * days.length * 4);
  for (const [k, d] of days.entries()) { const h = new h5.File(D('merra/' + d + '.nc4'), 'r'), u = h.get('U10M').value, v = h.get('V10M').value;
    for (let i = 0; i < WC * 4; i++) { WU[k * WC * 4 + i] = Math.round(u[i] * 10); WV[k * WC * 4 + i] = Math.round(v[i] * 10); } h.close(); }
  console.log(`loaded ${days.length} days`);
  const ox0 = OLON[0], oy0 = OLAT[0], odx = OLON[1] - OLON[0], ody = OLAT[1] - OLAT[0], wx0 = WLON[0], wy0 = WLAT[0], wdx = WLON[1] - WLON[0], wdy = WLAT[1] - WLAT[0];
  const cur = (x, y, td) => { const k = Math.min(days.length - 2, Math.max(0, Math.floor(td))), a = td - k, fx = (x - ox0) / odx, fy = (y - oy0) / ody, i = Math.floor(fx), j = Math.floor(fy);
    if (i < 0 || j < 0 || i >= NX - 1 || j >= NY - 1) return null; const bx = fx - i, by = fy - j; let su = 0, sv = 0, sw = 0;
    for (const [di, dj, w] of [[0, 0, (1 - bx) * (1 - by)], [1, 0, bx * (1 - by)], [0, 1, (1 - bx) * by], [1, 1, bx * by]]) { const c = (i + di) * NY + (j + dj), u0 = U[k * NC + c], u1 = U[(k + 1) * NC + c];
      if (u0 === -32768 || u1 === -32768) continue; su += w * ((1 - a) * u0 + a * u1); sv += w * ((1 - a) * V[k * NC + c] + a * V[(k + 1) * NC + c]); sw += w; }
    return sw < 0.5 ? null : [su / sw / 100, sv / sw / 100]; };
  const wind = (x, y, td) => { const q = Math.min(days.length * 4 - 1, Math.max(0, Math.round(td * 4))), i = Math.round((x - wx0) / wdx), j = Math.round((y - wy0) / wdy);
    if (i < 0 || j < 0 || i >= WX || j >= WY) return [0, 0]; const c = q * WC + j * WX + i; return [WU[c] / 10, WV[c] / 10]; };
  const arc = JSON.parse(fs.readFileSync(path.join(ROOT, 'layers', 'arc7.geojson'))).features.find(f => f.properties.layer === 'arc7-atsb-reference').geometry.coordinates;
  const onArc = lat => { for (let i = 1; i < arc.length; i++) { const [x0, y0] = arc[i - 1], [x1, y1] = arc[i]; if ((y0 - lat) * (y1 - lat) <= 0 && y0 !== y1) { const a = (lat - y0) / (y1 - y0); return [x0 + a * (x1 - x0), lat, Math.atan2((y1 - y0) * 110.57, (x1 - x0) * 111.32 * Math.cos(lat * rad))]; } } return null; };
  const starts = []; for (let lat = CFG.lat_from; lat <= CFG.lat_to + 1e-9; lat += CFG.lat_step) { const p = onArc(+lat.toFixed(3)); if (!p) continue; const [ax, ay, ang] = p;
    for (const off of CFG.offsets_km) { const nx = -Math.sin(ang), ny = Math.cos(ang), sgn = nx > 0 ? 1 : -1; starts.push({ lat: +lat.toFixed(2), off, x: ax + sgn * nx * off / (111.32 * Math.cos(ay * rad)), y: ay + sgn * ny * off / 110.57 }); } }
  const dts = CFG.dt_h * 3600, sig = Math.sqrt(2 * CFG.K_m2s * dts), steps = Math.floor((t1 - t0) / (CFG.dt_h * 36e5)), ts = (t0 - base) / DAY;
  const tFind = (Date.parse(CFG.find) - base) / DAY, tKeep = Math.round((Date.parse(CFG.keep_from) - base) / DAY), nKeep = Math.floor(ts + steps * dts / 86400) - tKeep + 1;
  const [rx, ry] = CFG.reunion, R2 = CFG.arrive_km ** 2, hits = [], perLat = {};
  for (const [si, s] of starts.entries()) {
    for (const wnd of CFG.windage) for (let n = 0; n < CFG.per_start; n++) {
      let x = s.x, y = s.y, arrived = false, alive = true; const keep = new Float32Array(nKeep * 2).fill(NaN);
      for (let st = 0; st < steps; st++) {
        const td = ts + st * dts / 86400, c = cur(x, y, td); if (!c) { alive = false; break; }
        const w = wind(x, y, td); x += (c[0] + wnd * w[0] + sig * gauss() / dts) * dts / (111320 * Math.cos(y * rad)); y += (c[1] + wnd * w[1] + sig * gauss() / dts) * dts / 110574;
        const tn = td + dts / 86400, dk = Math.floor(tn) - tKeep;
        if (dk >= 0 && dk < nKeep && Math.abs(tn - Math.round(tn)) < dts / 86400 / 2 + 1e-9) { keep[dk * 2] = x; keep[dk * 2 + 1] = y; }
        if (!arrived && tn >= tFind - CFG.arrive_days && tn <= tFind) { const dx = (x - rx) * 111.32 * Math.cos(y * rad), dy = (y - ry) * 110.57; if (dx * dx + dy * dy < R2) arrived = true; }
      }
      if (arrived) { hits.push({ lat: s.lat, off: s.off, wnd, alive, path: Array.from(keep, v => isNaN(v) ? null : +v.toFixed(3)) }); perLat[s.lat] = (perLat[s.lat] || 0) + 1; }
    }
    if (si % 30 === 0) console.log(`start ${si + 1}/${starts.length} (${s.lat}) hits so far ${hits.length}`);
  }
  fs.writeFileSync(D(process.env.BARNACLE_OUT || 'barnacle-paths.json'), JSON.stringify({ built: new Date().toISOString().slice(0, 10), cfg: CFG, first_day_utc: new Date(base + tKeep * DAY).toISOString().slice(0, 10), days: nKeep,
    released_per_lat: CFG.offsets_km.length * CFG.windage.length * CFG.per_start, hits }));
  console.log('arrivals per start latitude:', JSON.stringify(perLat), 'total', hits.length);
})().catch(e => { console.error(e); process.exit(1); });
