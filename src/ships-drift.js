// Did any ship in 2014 pass through where MH370's floating debris would have been? Forward drift (the same open model as
// src/drift.js: OSCAR currents, MERRA-2 wind, windage, eddy random walk) from the 7th arc at 00:19 UTC on 8 March 2014,
// compared with every ship event near the arc (sources/ships-2014.json, Global Fishing Watch AIS events).
// For each ship event and each start latitude on the arc: the share of particles within R_KM of the ship at the event time.
// R_KM is generous on purpose: a debris field spreads, and a ship moves between AIS events.
//   node src/ships-drift.js   -> sources/ships-drift.json (per event and per start), printed summary
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), D = p => path.join(ROOT, 'data', p);
const CFG = { start: '2014-03-08T00:19:00Z', days: 40, dt_h: 3, lat_from: -40, lat_to: -30, lat_step: 0.25, offsets_km: [-30, 0, 30],
  per_start: 200, windage: [0.005, 0.01, 0.015], K_m2s: 1000, R_KM: 20, seed: 4242 };
if (process.env.SHIPS_DRIFT_CFG) Object.assign(CFG, JSON.parse(process.env.SHIPS_DRIFT_CFG));
const OUT = process.env.SHIPS_DRIFT_OUT || 'ships-drift.json';
const rad = Math.PI / 180, DAY = 864e5;
let seed = CFG.seed; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

(async () => {
  const h5 = await import('h5wasm/node'); await h5.ready;
  const t0 = Date.parse(CFG.start), base = Date.UTC(2014, 2, 8);
  const days = []; for (let k = 0; k <= CFG.days + 1; k++) days.push(new Date(base + k * DAY).toISOString().slice(0, 10).replace(/-/g, ''));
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
  // starts on the ATSB reference 7th arc
  const arc = JSON.parse(fs.readFileSync(path.join(ROOT, 'layers', 'arc7.geojson'))).features.find(f => f.properties.layer === 'arc7-atsb-reference').geometry.coordinates;
  const onArc = lat => { for (let i = 1; i < arc.length; i++) { const [x0, y0] = arc[i - 1], [x1, y1] = arc[i]; if ((y0 - lat) * (y1 - lat) <= 0 && y0 !== y1) { const a = (lat - y0) / (y1 - y0); return [x0 + a * (x1 - x0), lat, Math.atan2((y1 - y0) * 110.57, (x1 - x0) * 111.32 * Math.cos(lat * rad))]; } } return null; };
  const starts = []; for (let lat = CFG.lat_from; lat <= CFG.lat_to + 1e-9; lat += CFG.lat_step) { const p = onArc(+lat.toFixed(3)); if (!p) continue; const [ax, ay, ang] = p;
    for (const off of CFG.offsets_km) { const nx = -Math.sin(ang), ny = Math.cos(ang), sgn = nx > 0 ? 1 : -1; starts.push({ lat: +lat.toFixed(2), off, x: ax + sgn * nx * off / (111.32 * Math.cos(ay * rad)), y: ay + sgn * ny * off / 110.57 }); } }
  // ship events in the drift window, within 800 km of the arc
  const SH = JSON.parse(fs.readFileSync(path.join(ROOT, 'sources', 'ships-2014.json'))).rows.filter(r => r.hours_after_crash > 0 && r.hours_after_crash < CFG.days * 24 && r.km_to_arc < 800 && r.type !== 'port_visit');
  const evs = SH.map(r => ({ ...r, td: (Date.parse(r.start_utc.replace(' ', 'T') + ':00Z') - base) / DAY, te: (Date.parse(r.end_utc.replace(' ', 'T') + ':00Z') - base) / DAY }));
  console.log(`${starts.length} starts x ${CFG.per_start * CFG.windage.length} particles; ${evs.length} ship events in ${CFG.days} days`);
  const hits = new Float64Array(starts.length * evs.length), R2 = CFG.R_KM ** 2, dts = CFG.dt_h * 3600, sig = Math.sqrt(2 * CFG.K_m2s * dts), steps = Math.round(CFG.days * 24 / CFG.dt_h), ts = (t0 - base) / DAY;
  for (const [si, s] of starts.entries()) {
    for (const wnd of CFG.windage) for (let n = 0; n < CFG.per_start; n++) {
      let x = s.x, y = s.y; const got = new Uint8Array(evs.length);
      for (let st = 0; st < steps; st++) {
        const td = ts + st * dts / 86400, c = cur(x, y, td); if (!c) break;
        const w = wind(x, y, td); x += (c[0] + wnd * w[0] + sig * gauss() / dts) * dts / (111320 * Math.cos(y * rad)); y += (c[1] + wnd * w[1] + sig * gauss() / dts) * dts / 110574;
        for (let e = 0; e < evs.length; e++) { const ev = evs[e]; if (got[e] || td < ev.td - 0.125 || td > ev.te + 0.125) continue;   // during the event (plus 3 h)
          const dx = (x - ev.lon) * 111.32 * Math.cos(y * rad), dy = (y - ev.lat) * 110.57; if (dx * dx + dy * dy < R2) got[e] = 1; }
      }
      for (let e = 0; e < evs.length; e++) if (got[e]) hits[si * evs.length + e] += 1 / (CFG.per_start * CFG.windage.length);
    }
    if (si % 12 === 0) console.log(`start ${si + 1}/${starts.length} (${s.lat}, ${s.off} km)`);
  }
  // per event: the start latitudes (offsets pooled) whose debris reached it, with the share
  const lats = [...new Set(starts.map(s => s.lat))];
  const out = evs.map((ev, e) => { const by = lats.map(lat => { const ss = starts.map((s, i) => [s, i]).filter(([s]) => s.lat === lat); return { lat, share: +(ss.reduce((a, [, i]) => a + hits[i * evs.length + e], 0) / ss.length).toFixed(4) }; }).filter(b => b.share > 0);
    const { td, te, ...r } = ev; return { ...r, debris_from: by, max_share: by.length ? Math.max(...by.map(b => b.share)) : 0 }; });
  fs.writeFileSync(path.join(ROOT, 'sources', OUT), JSON.stringify({ built: new Date().toISOString().slice(0, 10), cfg: CFG, note: 'share = fraction of particles from that arc latitude (offsets -30/0/+30 km pooled, windage 0.5/1/1.5 %) within R_KM of the ship during the event (+-3 h)', events: out }, null, 1) + '\n');
  for (const r of out.filter(r => r.max_share > 0).sort((a, b) => b.max_share - a.max_share).slice(0, 40)) {
    const best = r.debris_from.reduce((m, b) => b.share > m.share ? b : m);
    console.log(`${r.name.padEnd(22)} ${r.start_utc} day ${(r.hours_after_crash / 24).toFixed(1).padStart(5)} ${r.type.padEnd(9)} ${r.lat},${r.lon}  max ${(r.max_share * 100).toFixed(1)}% from ${best.lat}  lats ${r.debris_from.map(b => b.lat).join(' ')}`);
  }
})().catch(e => { console.error(e); process.exit(1); });
