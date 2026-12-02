// Data for the explainer page arcs/ ("How the arcs are made"): for each of the seven handshakes, the arithmetic from the logged
// BTO to the ring on the Earth, with the map's own model (src/flight-paths.js: JON Table 4 ephemeris, Perth GES, published bias).
//   node src/arcs-explainer.js   -> web/arcs-explainer.json
'use strict';
const fs = require('fs'), path = require('path');
const FP = require('./flight-paths.js'), IN = FP.IN;
const ROOT = path.join(__dirname, '..');
const C = IN.constants.c_km_s.value, BIAS = IN.constants.bto_bias_us.value, G = IN.constants.perth_ges_ecef_km.value;
const rad = Math.PI / 180, deg = 180 / Math.PI, norm = a => Math.hypot(a[0], a[1], a[2]), sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const HKM = 35000 * 0.3048 / 1000;
const geod = p => { const lon = Math.atan2(p[1], p[0]) * deg, r = Math.hypot(p[0], p[1]); let lat = Math.atan2(p[2], r * (1 - 6.69437999014e-3)); return [lat * deg, lon]; };
const dest = (lat, lon, brg, km) => { const d = km / 6371.0088, p1 = lat * rad, l1 = lon * rad, b = brg * rad;
  const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(b)); return [p2 * deg, (l1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2))) * deg]; };
// pings: [time, BTO as logged, BTO used, note]
const PINGS = [
  ['18:25:27', 17120, 12520, 'a log-on request on the R600 channel, which analysts correct by −4,600 µs (JON Table 6 note 1)'],
  ['19:41:03', 11500, 11500, ''], ['20:41:05', 11740, 11740, ''], ['21:41:27', 12780, 12780, ''], ['22:41:22', 14540, 14540, ''],
  ['24:11:00', 18040, 18040, ''],
  ['24:19:29', 23000, 18400, 'again a log-on request on the R600 channel, with the same −4,600 µs correction (ATSB)'],
];
const out = { built: new Date().toISOString().slice(0, 10), script: 'src/arcs-explainer.js', bias_us: BIAS, bias_mine_us: -495675, c_km_s: C, altitude_ft: 35000,
  ges: (() => { const [la, lo] = geod(G); return { lat: +la.toFixed(3), lon: +lo.toFixed(3) }; })(), satellite_track: [], pings: [] };
for (let s = FP.secs('16:30:00'); s <= FP.secs('24:20:00'); s += 600) { const [la, lo] = geod(FP.sat(s).p); out.satellite_track.push([+la.toFixed(3), +lo.toFixed(3)]); }
for (const [i, [t, logged, used, note]] of PINGS.entries()) {
  const s = FP.secs(t), S = FP.sat(s).p, [sla, slo] = geod(S);
  const total = used - BIAS, roundKm = total * 1e-6 * C, gesKm = norm(sub(S, G)), acKm = roundKm / 2 - gesKm;
  const ring = [];
  for (let b = 0; b <= 360; b += 2) {   // ground distance from the sub-satellite point where the slant range equals acKm
    let lo = 0, hi = 9500;
    for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2, [la, ln] = dest(sla, slo, b, m), A = 6378.137, e2 = 6.69437999014e-3, sl = Math.sin(la * rad), N = A / Math.sqrt(1 - e2 * sl * sl);
      const P = [(N + HKM) * Math.cos(la * rad) * Math.cos(ln * rad), (N + HKM) * Math.cos(la * rad) * Math.sin(ln * rad), (N * (1 - e2) + HKM) * sl];
      norm(sub(S, P)) < acKm ? lo = m : hi = m; }
    const [la, ln] = dest(sla, slo, b, lo); ring.push([+la.toFixed(3), +ln.toFixed(3)]);
  }
  const groundKm = (() => { let lo = 0, hi = 9500; const ref = [0, 1, 2]; for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2, [la, ln] = dest(sla, slo, 180, m), A = 6378.137, e2 = 6.69437999014e-3, sl = Math.sin(la * rad), N = A / Math.sqrt(1 - e2 * sl * sl);
    const P = [(N + HKM) * Math.cos(la * rad) * Math.cos(ln * rad), (N + HKM) * Math.cos(la * rad) * Math.sin(ln * rad), (N * (1 - e2) + HKM) * sl]; norm(sub(S, P)) < acKm ? lo = m : hi = m; } return lo; })();
  // the satellite's elevation seen from the ring (south point): how high in the sky the aircraft saw it
  const elev = 90 - groundKm / 6371.0088 * deg - Math.atan2(Math.sin(groundKm / 6371.0088), (6371 + 35786) / 6371 - Math.cos(groundKm / 6371.0088)) * deg;
  out.pings.push({ n: i + 1, time_utc: (s >= 86400 ? '2014-03-08 ' + String(Math.floor(s / 3600) - 24).padStart(2, '0') + t.slice(2) : '2014-03-07 ' + t),
    bto_logged_us: logged, bto_used_us: used, note, round_trip_us: Math.round(total), round_trip_km: Math.round(roundKm), ges_leg_km: Math.round(gesKm), aircraft_leg_km: Math.round(acKm),
    ring_radius_km: Math.round(groundKm), elevation_deg: +elev.toFixed(1), subsat: [+sla.toFixed(3), +slo.toFixed(3)], ring });
}
fs.writeFileSync(path.join(ROOT, 'web', 'arcs-explainer.json'), JSON.stringify(out) + '\n');
for (const p of out.pings) console.log(p.n, p.time_utc, p.bto_used_us, 'round trip', p.round_trip_km, 'km, GES leg', p.ges_leg_km, 'aircraft leg', p.aircraft_leg_km, 'ring radius', p.ring_radius_km, 'km, elev', p.elevation_deg, 'subsat', p.subsat.join(','));
