// Sea state on the 7th arc at the end of flight (owner 2026-12-02): ERA5 waves, swell and 10 m wind at 00:19 UTC on 8 March
// 2014 (linear in time between the 00:00 and 01:00 analyses), plus the sun's elevation (was it still dark?).
// Input: data/era5/sea/*.nc from src/era5-sea-fetch.js (ERA5 single levels: waves 0.5 deg, wind 0.25 deg).
//   node src/sea-state.js   -> layers/sea-state-2014.geojson, sources/sea-state-results.json
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), DIR = path.join(ROOT, 'data', 'era5', 'sea');
const T = Date.UTC(2014, 2, 8, 0, 19, 0) / 1000;
const licence = 'Contains modified Copernicus Climate Change Service information (ERA5, Hersbach et al. 2020); this layer CC BY 4.0';

async function grid(file, vars) {
  const h5 = await import('h5wasm/node'); await h5.ready;
  const f = new h5.File(path.join(DIR, file), 'r');
  const lat = Array.from(f.get('latitude').value, Number), lon = Array.from(f.get('longitude').value, Number), time = Array.from(f.get('valid_time').value, Number);
  const V = {}; for (const k of vars) V[k] = Float32Array.from(f.get(k).value); f.close();
  const NY = lat.length, NX = lon.length, dlat = lat[1] - lat[0], dlon = lon[1] - lon[0];
  const it = time.findIndex((t, i) => t <= T && time[i + 1] > T); if (it < 0) throw new Error('00:19 not inside the times of ' + file);
  const at = (T - time[it]) / (time[it + 1] - time[it]);
  // bilinear at (la, lo), linear in time; NaN (land / missing) poisons the result on purpose
  function val(k, la, lo, ti) {
    const fy = (la - lat[0]) / dlat, fx = (lo - lon[0]) / dlon, y = Math.floor(fy), x = Math.floor(fx), ay = fy - y, ax = fx - x;
    if (y < 0 || x < 0 || y >= NY - 1 || x >= NX - 1) return NaN;
    const g = (yy, xx) => V[k][(ti * NY + yy) * NX + xx];
    return (g(y, x) * (1 - ax) + g(y, x + 1) * ax) * (1 - ay) + (g(y + 1, x) * (1 - ax) + g(y + 1, x + 1) * ax) * ay;
  }
  return (k, la, lo) => val(k, la, lo, it) * (1 - at) + val(k, la, lo, it + 1) * at;
}

// sun elevation (NOAA low-precision formulas; good to ~0.5 deg, enough for "dark or not")
function sunElev(la, lo, unix) {
  const d = unix / 86400 + 2440587.5 - 2451545.0, g = (357.529 + 0.98560028 * d) * Math.PI / 180, q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * Math.PI / 180, e = (23.439 - 0.00000036 * d) * Math.PI / 180;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = (18.697374558 + 24.06570982441908 * d) % 24, ha = ((gmst * 15 + lo) * Math.PI / 180) - ra, phi = la * Math.PI / 180;
  return Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(ha)) * 180 / Math.PI;
}
const douglas = h => h < 0.1 ? [1, 'calm (rippled)'] : h < 0.5 ? [2, 'smooth'] : h < 1.25 ? [3, 'slight'] : h < 2.5 ? [4, 'moderate'] : h < 4 ? [5, 'rough'] : h < 6 ? [6, 'very rough'] : h < 9 ? [7, 'high'] : [8, 'very high'];
const BF = [0.3, 1.6, 3.4, 5.5, 8.0, 10.8, 13.9, 17.2, 20.8, 24.5, 28.5, 32.7], beaufort = w => { let b = 0; while (b < 12 && w >= BF[b]) b++; return b; };
const BFN = ['calm', 'light air', 'light breeze', 'gentle breeze', 'moderate breeze', 'fresh breeze', 'strong breeze', 'near gale', 'gale', 'strong gale', 'storm', 'violent storm', 'hurricane force'];
const light = s => s < -18 ? 'night' : s < -12 ? 'astronomical twilight (dark)' : s < -6 ? 'nautical twilight (dark sea, faint horizon)' : s < 0 ? 'civil twilight (dawn)' : 'daylight';

(async () => {
  const W = await grid('data_stream-wave_stepType-instant.nc', ['swh', 'shww', 'shts', 'mwd', 'mwp']);
  const A = await grid('data_stream-oper_stepType-instant.nc', ['u10', 'v10']);
  function at(la, lo) {
    const u = A('u10', la, lo), v = A('v10', la, lo), ws = Math.hypot(u, v), from = (Math.atan2(-u, -v) * 180 / Math.PI + 360) % 360;
    const hs = W('swh', la, lo), sun = sunElev(la, lo, T), [dc, dn] = douglas(hs), b = beaufort(ws);
    return { hs, wind_waves_m: W('shww', la, lo), swell_m: W('shts', la, lo), period_s: W('mwp', la, lo), wave_from_deg: W('mwd', la, lo), wind_ms: ws, wind_from_deg: from, sun, douglas: dc, douglas_name: dn, bf: b };
  }
  const arc = JSON.parse(fs.readFileSync(path.join(ROOT, 'layers', 'arc7.geojson'), 'utf8')).features.find(f => f.properties.layer === 'arc7-atsb-reference').geometry.coordinates;
  const ring = arc.flat ? (Array.isArray(arc[0][0]) ? arc.flat() : arc) : arc;
  // points along the arc between 20 S and 40 S, about every 0.25 deg of latitude
  const pts = ring.filter(p => p[1] <= -20 && p[1] >= -40).sort((a, b) => b[1] - a[1]);
  const samples = []; let lastLat = 99;
  for (const p of pts) if (lastLat - p[1] >= 0.25 || !samples.length) { samples.push(p); lastLat = p[1]; }
  const F = [], rows = [];
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1], b = samples[i], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], s = at(m[1], m[0]);
    if (!Number.isFinite(s.hs)) continue;
    rows.push({ lat: +m[1].toFixed(2), lon: +m[0].toFixed(2), hs: +s.hs.toFixed(2), wind: +s.wind_ms.toFixed(1), sun: +s.sun.toFixed(1) });
    F.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: [a, b].map(p => p.map(v => +v.toFixed(4))) }, properties: {
      layer: 'sea-state-2014', kind: 'sea-seg', method: 'model', hs_m: +s.hs.toFixed(1),
      what: `Sea state on the 7th arc at ${Math.abs(m[1]).toFixed(1)}°S, 00:19 UTC 8 March 2014`,
      waves: `${s.hs.toFixed(1)} m significant wave height (sea state ${s.douglas}, ${s.douglas_name}): wind waves ${s.wind_waves_m.toFixed(1)} m, swell ${s.swell_m.toFixed(1)} m, mean period ${s.period_s.toFixed(0)} s, from ${Math.round(s.wave_from_deg)}°`,
      wind: `${s.wind_ms.toFixed(0)} m/s (${Math.round(s.wind_ms * 1.94384)} kt, Beaufort ${s.bf}, ${BFN[s.bf]}) from ${Math.round(s.wind_from_deg)}°`,
      light: `Sun ${s.sun.toFixed(0)}° ${s.sun < 0 ? 'below' : 'above'} the horizon: ${light(s.sun)}`,
      note: 'ERA5 reanalysis (0.5° waves, 0.25° wind), interpolated in time between 00:00 and 01:00 UTC. Significant wave height is the average of the highest third of waves; single waves can be about twice as high.',
      source: 'ERA5 hourly single levels (Hersbach et al. 2020), doi:10.24381/cds.adbb2d47; src/sea-state.js', licence } });
  }
  // the end points of our route fits (layers/flight-paths.geojson, the best path per mode)
  const fp = JSON.parse(fs.readFileSync(path.join(ROOT, 'layers', 'flight-paths.geojson'), 'utf8')).features.filter(f => f.properties.kind === 'fp-best');
  const ends = fp.map(f => { const c = f.geometry.coordinates, e = c[c.length - 1], s = at(e[1], e[0]);
    return { mode: f.properties.mode || f.properties.what, lat: +e[1].toFixed(2), lon: +e[0].toFixed(2), hs_m: +s.hs.toFixed(2), swell_m: +s.swell_m.toFixed(2), wind_ms: +s.wind_ms.toFixed(1), sun_deg: +s.sun.toFixed(1), light: light(s.sun) }; });
  fs.writeFileSync(path.join(ROOT, 'layers', 'sea-state-2014.geojson'), JSON.stringify({ type: 'FeatureCollection', features: F }) + '\n');
  const hs = rows.map(r => r.hs), wind = rows.map(r => r.wind), sun = rows.map(r => r.sun);
  const out = { time_utc: '2014-03-08 00:19', arc_20_40S: { segments: rows.length, hs_m: [Math.min(...hs), Math.max(...hs)], wind_ms: [Math.min(...wind), Math.max(...wind)], sun_deg: [Math.min(...sun), Math.max(...sun)] }, route_ends: ends, rows };
  fs.writeFileSync(path.join(ROOT, 'sources', 'sea-state-results.json'), JSON.stringify(out, null, 1) + '\n');
  console.log(JSON.stringify({ ...out, rows: undefined }, null, 1));
  for (const r of rows.filter((_, i) => i % 8 === 0)) console.log(r);
})().catch(e => { console.error(e); process.exit(1); });
