// What if: a ditching (owner's question 2026-12-04). Someone pulls out of the dive that the last two BFOs show
// (src/descent.js), glides with no engines and puts the aircraft down on the sea. Drawn on the map's two main routes
// (src/flight-paths.js) at their 00:19:29 points:
// - how far the glide reaches when the dive is stopped at 20,000 or 10,000 ft: glide ratio about 17:1, about 2.8 NM per
//   1,000 ft (ATSB, The Operational Search for MH370, 2017), a ring of that radius (a turn costs some of it);
// - the sea and the light there (the nearest point of the sea-state layer, ERA5, src/sea-state.js; the sun with the same
//   formula 15 minutes later, when a glide from 20,000 ft would end);
// - the way a ditching would land: along the swell, into the wind as far as that allows (the usual ditching advice);
// - the published piloted-ditching point of Blelly & Marchand (2023, sources/likely-estimates.json);
// - why the ATSB thought a ditching unlikely (sources/end-of-flight.md).
//   node src/ditching.js   -> sources/ditching.json, layers/ditching.geojson (the "What if" layer, off by default)
'use strict';
const fs = require('fs'), path = require('path');
const F = require('./flight-paths.js');
const ROOT = path.join(__dirname, '..');
const NM = 1.852, NM_PER_KFT = 2.8;
const rd = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const fp = rd('sources/flight-paths.json'), sea = rd('layers/sea-state-2014.geojson'), est = rd('sources/likely-estimates.json');
const ROUTES = [['CTT', '#d62728', 'red route (constant true track)'], ['LNAV', '#22b8cf', 'cyan route (great circle)']];
const RECOVER = [[20000, 'pulled out at 20,000 ft'], [10000, 'pulled out at 10,000 ft']];

function sunElev(la, lo, unix) {   // as src/sea-state.js (NOAA low-precision)
  const d = unix / 86400 + 2440587.5 - 2451545.0, g = (357.529 + 0.98560028 * d) * Math.PI / 180, q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * Math.PI / 180, e = (23.439 - 0.00000036 * d) * Math.PI / 180;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = (18.697374558 + 24.06570982441908 * d) % 24, ha = ((gmst * 15 + lo) * Math.PI / 180) - ra, phi = la * Math.PI / 180;
  return Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(ha)) * 180 / Math.PI;
}
const light = s => s < -12 ? 'dark' : s < -6 ? 'nautical twilight: a dark sea, a faint horizon' : s < 0 ? 'civil twilight: dawn, the horizon visible' : 'daylight';
const circle = (lon, lat, km, n = 96) => { const r = []; for (let i = 0; i <= n; i++) { const [x, y] = F.step(lon, lat, i * 360 / n, km); r.push([+x.toFixed(4), +y.toFixed(4)]); } return r; };
const num = (s, re) => { const m = re.exec(s || ''); return m ? +m[1] : null; };

const out = { about: 'What if someone pulled out of the dive and ditched? Glide reach, sea and light, and landing direction at the main routes\' 00:19:29 points. A thought experiment for the owner (2026-12-04).', glide: { nm_per_1000ft: NM_PER_KFT, source: 'ATSB, The Operational Search for MH370, 3 Oct 2017' }, routes: [] };
const feats = [];
const SRC = 'My calculation (src/ditching.js): glide ratio from the ATSB (2017); sea state from ERA5 (Copernicus, src/sea-state.js); my main routes';
const WHY_NOT = 'Why the ATSB thought it unlikely: the last two messages show a fast, speeding-up descent, not a glide; the flap piece found was most likely retracted, and a ditching normally uses flaps; the debris is broken up. A pilot could still have recovered from the dive (Ulich et al. 2020; Blelly and Marchand 2023). See sources/end-of-flight.md';
for (const [mode, col, name] of ROUTES) {
  const e = fp.main[mode].end_00_19_29;
  // the nearest sea-state point on the 7th arc
  let best = null;
  for (const f of sea.features) { const c = f.geometry.coordinates, m = [(c[0][0] + c[c.length - 1][0]) / 2, (c[0][1] + c[c.length - 1][1]) / 2], d = F.gcKm(e.lon, e.lat, m[0], m[1]); if (!best || d < best.d) best = { d, p: f.properties }; }
  const p = best.p, swellFrom = num(p.waves, /from (\d+)°/), windFrom = num(p.wind, /from (\d+)°/), hs = p.hs_m, swell = num(p.waves, /swell ([\d.]+) m/), windKt = num(p.wind, /\((\d+) kt/);
  // land along the swell, picking the one of the two directions with the wind more ahead (into the wind)
  const along = [(swellFrom + 90) % 360, (swellFrom + 270) % 360], into = d => Math.cos((d - windFrom) * Math.PI / 180);   // heading d; wind from windFrom: headwind when equal
  const land = into(along[0]) >= into(along[1]) ? along[0] : along[1];
  const t0 = Date.UTC(2014, 2, 8, 0, 19, 29) / 1000, sun19 = sunElev(e.lat, e.lon, t0), sun34 = sunElev(e.lat, e.lon, t0 + 15 * 60);
  const r = { mode, route: name, at_001929: { lat: e.lat, lon: e.lon }, sea_from: { lat_on_arc: +best.p.what.match(/at ([\d.]+)°S/)[1], km_away: Math.round(best.d) }, hs_m: hs, swell_m: swell, swell_from_deg: swellFrom, wind_kt: windKt, wind_from_deg: windFrom,
    land_heading_deg: land, sun_001929_deg: +sun19.toFixed(1), sun_003429_deg: +sun34.toFixed(1), reach_nm: RECOVER.map(([ft]) => Math.round(ft / 1000 * NM_PER_KFT)) };
  out.routes.push(r);
  console.log(`${mode}: sea ${hs} m (swell ${swell} m from ${swellFrom}), wind ${windKt} kt from ${windFrom}; land heading ${land}; sun ${r.sun_001929_deg} -> ${r.sun_003429_deg} deg; reach ${r.reach_nm.join('/')} NM`);
  const seaTxt = `Sea there (ERA5, 00:19 UTC): waves ${hs} m (swell ${swell} m from ${swellFrom}°), wind ${windKt} kt from ${windFrom}°. Light: sun ${r.sun_001929_deg}° at 00:19, ${r.sun_003429_deg}° at 00:34 UTC, ${light(sun34)}.`;
  const base = { layer: 'ditching', colour: col, route: name, method: 'derived', source: SRC, licence: 'Contains modified Copernicus Climate Change Service information (ERA5); this layer CC BY 4.0' };
  RECOVER.forEach(([ft, lab], i) => {
    const nm = r.reach_nm[i];
    feats.push({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [circle(e.lon, e.lat, nm * NM)] }, properties: { ...base, kind: 'dt-reach', rank: i,
      what: `Ditching within reach if ${lab} (${name})`, note: `A glide of about 2.8 NM per 1,000 ft (ATSB 2017) reaches about ${nm} NM from ${ft.toLocaleString('en')} ft, less after turns. A ditching anywhere inside the ring. ${WHY_NOT}.` } });
  });
  // the landing direction: a short arrow through the point, along the swell, into the wind
  const [ax, ay] = F.step(e.lon, e.lat, (land + 180) % 360, 9 * NM), [bx, by] = F.step(e.lon, e.lat, land, 9 * NM), [hx1, hy1] = F.step(bx, by, (land + 150) % 360, 3 * NM), [hx2, hy2] = F.step(bx, by, (land + 210) % 360, 3 * NM);
  feats.push({ type: 'Feature', geometry: { type: 'MultiLineString', coordinates: [[[ax, ay], [bx, by]], [[hx1, hy1], [bx, by], [hx2, hy2]]].map(l => l.map(q => [+q[0].toFixed(4), +q[1].toFixed(4)])) }, properties: { ...base, kind: 'dt-land',
    what: `The way a ditching would land here: heading ${land}° (${name})`, note: `Ditching advice is to land along the swell, not into it, and into the wind as far as that allows. Here that is a heading of about ${land}°. ${seaTxt}` } });
  feats.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [e.lon, e.lat] }, properties: { ...base, kind: 'dt-arc',
    what: `00:19:29 UTC, start of the dive (${name})`, note: `${Math.abs(e.lat)}°S, ${e.lon}°E. ${seaTxt} ${WHY_NOT}.` } });
}
const bm = est.estimates ? est.estimates.find(x => x.id === 'blelly-marchand-2023') : (Array.isArray(est) ? est : Object.values(est).flat()).find(x => x && x.id === 'blelly-marchand-2023');
if (bm) feats.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [bm.lon, bm.lat] }, properties: { layer: 'ditching', kind: 'dt-pub', colour: '#f59f00',
  what: 'Published ditching point: Blelly and Marchand (2023)', note: `${Math.abs(bm.lat)}°S, ${bm.lon}°E. ${bm.basis} ${bm.uncertainty}`, method: 'published', source: `${bm.source}, ${bm.page}`, licence: 'Position as published; this layer CC BY 4.0' } });
fs.writeFileSync(path.join(ROOT, 'sources', 'ditching.json'), JSON.stringify(out, null, 1) + '\n');
fs.writeFileSync(path.join(ROOT, 'layers', 'ditching.geojson'), JSON.stringify({ type: 'FeatureCollection', features: feats }) + '\n');
console.log(`ditching: ${feats.length} features${bm ? '' : ' (Blelly & Marchand not found)'}`);
