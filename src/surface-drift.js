// Forward drift of floating debris from the 7th arc for the 2014 surface-search period: daily positions of every particle,
// 8 March to 29 April 2014 (00:00 UTC each day). Same open model as src/drift.js (OSCAR currents, MERRA-2 wind, windage,
// eddy random walk). Used by src/surface-search.js (were the debris fields flown over?) and src/sightings.js.
//   node src/surface-drift.js   -> data/surface-paths.bin (Float32 lon,lat per particle per day) + data/surface-paths.json (index)
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), D = p => path.join(ROOT, 'data', p);
const CFG = { start: '2014-03-08T00:19:00Z', end: '2014-04-29T00:00:00Z', dt_h: 3, lat_from: -40, lat_to: -20, lat_step: 0.25, offsets_km: [-30, 0, 30],
  per_start: 100, windage: [0.005, 0.01, 0.015, 0.025], K_m2s: 1000, seed: 314 };
if (process.env.SURFACE_CFG) Object.assign(CFG, JSON.parse(process.env.SURFACE_CFG));
const rad = Math.PI / 180, DAY = 864e5, base = Date.UTC(2014, 2, 8);
let seed = CFG.seed; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
(async () => {
  const h5 = await import('h5wasm/node'); await h5.ready;
  const t0 = Date.parse(CFG.start), t1 = Date.parse(CFG.end);
  const days = []; for (let t = base; t <= t1 + DAY; t += DAY) days.push(new Date(t).toISOString().slice(0, 10).replace(/-/g, ''));
  const first = new h5.File(D('oscar/' + days[0] + '.nc4'), 'r'); const OLON = first.get('lon').value, OLAT = first.get('lat').value; first.close();
  const NX = OLON.length, NY = OLAT.length, NC = NX * NY, U = new Float32Array(NC * days.length), V = new Float32Array(NC * days.length);
  for (const [k, d] of days.entries()) { const h = new h5.File(D('oscar/' + d + '.nc4'), 'r'), u = h.get('u').value, v = h.get('v').value;
    for (let i = 0; i < NC; i++) { U[k * NC + i] = u[i] < -900 || isNaN(u[i]) ? NaN : u[i]; V[k * NC + i] = v[i] < -900 || isNaN(v[i]) ? NaN : v[i]; } h.close(); }
  const fw = new h5.File(D('merra/' + days[0] + '.nc4'), 'r'); const WLON = fw.get('lon').value, WLAT = fw.get('lat').value; fw.close();
  const WX = WLON.length, WY = WLAT.length, WC = WX * WY, WU = new Float32Array(WC * days.length * 4), WV = new Float32Array(WC * days.length * 4);
  for (const [k, d] of days.entries()) { const h = new h5.File(D('merra/' + d + '.nc4'), 'r'), u = h.get('U10M').value, v = h.get('V10M').value;
    for (let i = 0; i < WC * 4; i++) { WU[k * WC * 4 + i] = u[i]; WV[k * WC * 4 + i] = v[i]; } h.close(); }
  const ox0 = OLON[0], oy0 = OLAT[0], odx = OLON[1] - OLON[0], ody = OLAT[1] - OLAT[0], wx0 = WLON[0], wy0 = WLAT[0], wdx = WLON[1] - WLON[0], wdy = WLAT[1] - WLAT[0];
  const cur = (x, y, td) => { const k = Math.min(days.length - 2, Math.max(0, Math.floor(td))), a = td - k, fx = (x - ox0) / odx, fy = (y - oy0) / ody, i = Math.floor(fx), j = Math.floor(fy);
    if (i < 0 || j < 0 || i >= NX - 1 || j >= NY - 1) return null; const bx = fx - i, by = fy - j; let su = 0, sv = 0, sw = 0;
    for (const [di, dj, w] of [[0, 0, (1 - bx) * (1 - by)], [1, 0, bx * (1 - by)], [0, 1, (1 - bx) * by], [1, 1, bx * by]]) { const c = (i + di) * NY + (j + dj), u0 = U[k * NC + c], u1 = U[(k + 1) * NC + c];
      if (isNaN(u0) || isNaN(u1)) continue; su += w * ((1 - a) * u0 + a * u1); sv += w * ((1 - a) * V[k * NC + c] + a * V[(k + 1) * NC + c]); sw += w; }
    return sw < 0.5 ? null : [su / sw, sv / sw]; };
  const wind = (x, y, td) => { const q = Math.min(days.length * 4 - 1, Math.max(0, Math.round(td * 4))), i = Math.round((x - wx0) / wdx), j = Math.round((y - wy0) / wdy);
    if (i < 0 || j < 0 || i >= WX || j >= WY) return [0, 0]; const c = q * WC + j * WX + i; return [WU[c], WV[c]]; };
  const arc = JSON.parse(fs.readFileSync(path.join(ROOT, 'layers', 'arc7.geojson'))).features.find(f => f.properties.layer === 'arc7-atsb-reference').geometry.coordinates;
  const onArc = lat => { for (let i = 1; i < arc.length; i++) { const [x0, y0] = arc[i - 1], [x1, y1] = arc[i]; if ((y0 - lat) * (y1 - lat) <= 0 && y0 !== y1) { const a = (lat - y0) / (y1 - y0); return [x0 + a * (x1 - x0), lat, Math.atan2((y1 - y0) * 110.57, (x1 - x0) * 111.32 * Math.cos(lat * rad))]; } } return null; };
  const starts = []; for (let lat = CFG.lat_from; lat <= CFG.lat_to + 1e-9; lat += CFG.lat_step) { const p = onArc(+lat.toFixed(3)); if (!p) continue; const [ax, ay, ang] = p;
    for (const off of CFG.offsets_km) { const nx = -Math.sin(ang), ny = Math.cos(ang), sgn = nx > 0 ? 1 : -1; starts.push({ lat: +lat.toFixed(2), off, x: ax + sgn * nx * off / (111.32 * Math.cos(ay * rad)), y: ay + sgn * ny * off / 110.57 }); } }
  const nDays = Math.round((t1 - base) / DAY) + 1, per = CFG.windage.length * CFG.per_start, NP = starts.length * per;
  const buf = new Float32Array(NP * nDays * 2).fill(NaN), index = [];
  const dts = CFG.dt_h * 3600, sig = Math.sqrt(2 * CFG.K_m2s * dts), steps = Math.ceil((t1 - t0) / (CFG.dt_h * 36e5)), ts = (t0 - base) / DAY;
  let p = 0;
  for (const s of starts) for (const wnd of CFG.windage) for (let n = 0; n < CFG.per_start; n++, p++) {
    index.push([s.lat, s.off, wnd]);
    let x = s.x, y = s.y;
    for (let st = 0; st < steps; st++) {
      const td = ts + st * dts / 86400, c = cur(x, y, td); if (!c) break;
      const w = wind(x, y, td); x += (c[0] + wnd * w[0] + sig * gauss() / dts) * dts / (111320 * Math.cos(y * rad)); y += (c[1] + wnd * w[1] + sig * gauss() / dts) * dts / 110574;
      // the run starts at 00:19, so steps never land exactly on midnight: keep the position at the first step of each new day
      // (at most 3 h after 00:00 UTC; the index "day k" means about 00:19-03:00 UTC on 8 March + k days)
      const tn = td + dts / 86400, k = Math.floor(tn); if (k > Math.floor(td) && k < nDays) { buf[(p * nDays + k) * 2] = x; buf[(p * nDays + k) * 2 + 1] = y; }
      if (st === 0) { buf[(p * nDays) * 2] = s.x; buf[(p * nDays) * 2 + 1] = s.y; }
    }
  }
  fs.writeFileSync(D('surface-paths.bin'), Buffer.from(buf.buffer));
  fs.writeFileSync(D('surface-paths.json'), JSON.stringify({ built: new Date().toISOString().slice(0, 10), cfg: CFG, first_day_utc: '2014-03-08', days: nDays, particles: NP, per_start: per, index }));
  console.log(`${NP} particles x ${nDays} days -> data/surface-paths.bin (${(buf.byteLength / 1e6).toFixed(0)} MB)`);
})().catch(e => { console.error(e); process.exit(1); });
