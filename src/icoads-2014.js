// Ship weather reports near the 7th arc, 7-11 March 2014: ICOADS R3.1.0 (NOAA NCEI, public domain), IMMA1 format.
// Which ships (not buoys) reported from 15-45 S, 78-115 E between 18:00 UTC on 7 March and 00:00 UTC on 11 March, how far
// they were from the 7th arc, when, and what wind, sea and visibility they reported. A witness lead would be a ship close to
// the arc in daylight in the first days.
//   curl -o data/icoads/IMMA1_R3.1.0_2014-03.gz https://www.ncei.noaa.gov/data/international-comprehensive-ocean-atmosphere/v3/archive/final-untrim/IMMA1_R3.1.0_2014-03.gz
//   node src/icoads-2014.js   -> sources/icoads-2014.json
// IMMA1 core columns (ICOADS IMMA1 documentation, Table C0): YR 1-4, MO 5-6, DY 7-8, HR 9-12 (0.01 h), LAT 13-17 (0.01 deg),
// LON 18-23 (0.01 deg E), II 33-34, ID 35-43, D 47-49 (deg), W 51-53 (0.1 m/s), VV 55-56 (code), WW 57-58 (code),
// WH 101-102 (wind-wave height, 0.5 m); attachment 1 (ICOADS) at 109: PT (platform type) at 125-126 (0-5 = ships).
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), readline = require('readline');
const ROOT = path.join(__dirname, '..'), rad = Math.PI / 180, R = 6371;
const C = 299792.458, BIAS = -495679, G = [-2368.8, 4881.1, -3342.0], S10 = [18177.5, 38051.7, 440.0], S20 = [18178.4, 38050.8, 390.5], fS = (9 * 60 + 29) / 600, SAT = S10.map((v, i) => v + (S20[i] - v) * fS);
const A = 6378.137, E2 = 6.69437999014e-3;
const ecef = (lat, lon) => { const sl = Math.sin(lat * rad), N = A / Math.sqrt(1 - E2 * sl * sl); return [N * Math.cos(lat * rad) * Math.cos(lon * rad), N * Math.cos(lat * rad) * Math.sin(lon * rad), N * (1 - E2) * sl]; };
const d3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), bto = (lat, lon) => 2 * (d3(SAT, G) + d3(SAT, ecef(lat, lon))) / C * 1e6 + BIAS;
function arcLon(lat) { let prev = null; for (let lon = 120; lon >= 70; lon -= 0.05) { const v = bto(lat, lon) - 18400; if (prev && Math.sign(v) !== Math.sign(prev.v)) { let a = lon, b = prev.lon; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (Math.sign(bto(lat, m) - 18400) === Math.sign(v)) a = m; else b = m; } return (a + b) / 2; } prev = { lon, v }; } return null; }
const ARC = []; for (let lat = -14; lat >= -46; lat -= 0.02) { const lon = arcLon(lat); if (lon != null) ARC.push([lat, lon]); }
const gc = (a, b) => { const p1 = a[0] * rad, p2 = b[0] * rad, dl = (b[1] - a[1]) * rad; return 2 * R * Math.asin(Math.sqrt(Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2)); };
const toArc = p => { let b = null; for (const q of ARC) { const d = gc(p, q); if (!b || d < b.d) b = { d, lat: q[0] }; } return { km: Math.round(b.d), arc_lat: +b.lat.toFixed(1) }; };
const VV = { 90: '<50 m', 91: '50 m', 92: '200 m', 93: '500 m', 94: '1 km', 95: '2 km', 96: '4 km', 97: '10 km', 98: '20 km', 99: '>=50 km' };
// local solar time from longitude: daylight roughly 06-18 local
const local = (hUtc, lon) => ((hUtc + lon / 15) % 24 + 24) % 24;

const f = (l, a, b) => l.slice(a - 1, b).trim();
const file = path.join(ROOT, 'data', 'icoads', 'IMMA1_R3.1.0_2014-03.gz'), rows = [];
const rl = readline.createInterface({ input: fs.createReadStream(file).pipe(zlib.createGunzip()) });
rl.on('line', l => {
  const dy = +f(l, 7, 8), hr = +f(l, 9, 12) / 100, lat = +f(l, 13, 17) / 100, lon = +f(l, 18, 23) / 100;
  if (!(lat <= -15 && lat >= -45 && lon >= 78 && lon <= 115)) return;
  const tH = (dy - 8) * 24 + hr; if (tH < -6 || tH > 72) return;
  const pt = l.slice(108, 110) === ' 1' ? +l.slice(124, 126) : NaN; if (!(pt <= 5)) return;   // ships only (PT 0-5)
  const w = f(l, 51, 53), wh = f(l, 101, 102), vv = f(l, 55, 56);
  rows.push({ id: f(l, 35, 43), utc: `2014-03-${String(dy).padStart(2, '0')} ${String(Math.floor(hr)).padStart(2, '0')}:${String(Math.round((hr % 1) * 60)).padStart(2, '0')}`, hours_after_0019: +(tH - 19.5 / 60).toFixed(1),
    lat, lon, local_time_h: +local(hr, lon).toFixed(1), ...toArc([lat, lon]), wind_ms: w ? +w / 10 : null, wind_dir: f(l, 47, 49) || null, wind_wave_m: wh ? +wh / 2 : null, visibility: VV[vv] || null, platform_type: pt });
});
rl.on('close', () => {
  rows.sort((a, b) => a.km - b.km);
  const ships = [...new Set(rows.map(r => r.id))].map(id => { const v = rows.filter(r => r.id === id); const c = v[0]; return { id, reports: v.length, closest_km: c.km, at: c.utc, arc_lat: c.arc_lat, local_time_h: c.local_time_h, daylight: c.local_time_h >= 6.5 && c.local_time_h <= 18, visibility: c.visibility, wind_ms: c.wind_ms, wind_wave_m: c.wind_wave_m }; }).sort((a, b) => a.closest_km - b.closest_km);
  const out = { built: new Date().toISOString().slice(0, 10), script: 'src/icoads-2014.js', data: 'ICOADS R3.1.0 IMMA1, March 2014 (NOAA NCEI final-untrim archive)', window: '2014-03-07 18:00 to 2014-03-11 00:00 UTC, 15-45 S, 78-115 E, ships only (platform type 0-5)',
    note: 'Ship call signs are as reported to the WMO Voluntary Observing Ship scheme; many are masked or generic. Distances are to the 7th arc at sea level.', ships, reports: rows };
  fs.writeFileSync(path.join(ROOT, 'sources', 'icoads-2014.json'), JSON.stringify(out, null, 1) + '\n');
  for (const s of ships) console.log(JSON.stringify(s));
});
