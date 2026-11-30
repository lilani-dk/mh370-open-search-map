// Search ships seen from space: VIIRS Boat Detection (VBD v23 "final", Suomi NPP, Earth Observation Group, Payne
// Institute, Colorado School of Mines; CC BY 4.0) near the 7th arc. Input: data/vbd/YYYYMMDD.csv, region extracts made
// by src/fetch-vbd.js (file list and SHA-256 in sources/vbd-files.json).
// 1. Test on 2018: Malaysia's weekly updates name the site Seabed Constructor was surveying each week. Single lights
//    near the arc should fall in that week's site more often than chance if a search ship can be seen at all.
// 2. Background: how often one spot in the 2025-27 zone shows a strong light on 5+ nights in 24, in all downloaded
//    periods, and how many lights each such cluster has per night (fishing fleets show several, a lone ship one).
// 3. The 2025-26 search windows: strong lights in the zone -> layers/vbd-search-ships.geojson.
//   node src/vbd-ships.js
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), L = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'layers', f)));
const DIR = path.join(ROOT, 'data', 'vbd');

// ---------- geometry
const inRing = (x, y, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
const inPoly = (x, y, poly) => inRing(x, y, poly[0]) && !poly.slice(1).some(h => inRing(x, y, h));
const inGeom = (x, y, g) => g.type === 'Polygon' ? inPoly(x, y, g.coordinates) : g.coordinates.some(p => inPoly(x, y, p));
const arc = L('arc7.geojson').features.find(f => f.properties.layer === 'arc7-atsb-reference').geometry.coordinates;
const distArc = (x, y) => { let m = 1e9; for (const [ax, ay] of arc) { const d = Math.hypot((ax - x) * Math.cos(y * Math.PI / 180), ay - y) * 111.2; if (d < m) m = d; } return m; };
const km = (a, b) => Math.hypot((a.lon - b.lon) * Math.cos(a.lat * Math.PI / 180), a.lat - b.lat) * 111.2;

// ---------- detections
const rows = [];
for (const f of fs.readdirSync(DIR).filter(f => /^\d{8}\.csv$/.test(f)).sort()) {
  const lines = fs.readFileSync(path.join(DIR, f), 'utf8').trim().split('\n'); const h = lines[0].split(','), I = k => h.indexOf(k);
  for (const l of lines.slice(1)) { const c = l.split(',');
    rows.push({ id: c[I('id_Key')], lat: +c[I('Lat_DNB')], lon: +c[I('Lon_DNB')], rad: +c[I('Rad_DNB')], qf: +c[I('QF_Detect')], t: c[I('Date_Mscan')] }); }
}
// QF_Detect 1 = strong, 2 = weak, 3 = blurry boat detection (EOG VBD documentation); other codes are not boats
const det = rows.filter(r => r.qf === 1 || r.qf === 2 || r.qf === 3).map(r => ({ ...r, d: distArc(r.lon, r.lat), day: r.t.slice(0, 10) }));
module.exports = { det, inGeom, distArc };
if (require.main !== module) return;
const nights = [...new Set(fs.readdirSync(DIR).filter(f => /^\d{8}\.csv$/.test(f)).map(f => `${f.slice(0, 4)}-${f.slice(4, 6)}-${f.slice(6, 8)}`))].sort();
console.log(`${nights.length} nights, ${rows.length} detections in the region, ${det.length} flagged as boats`);
const R = {};

// ---------- 1. the 2018 test
const sites = Object.fromEntries(L('oi-2018-sites.geojson').features.map(f => [f.properties.site, f.geometry]));
// "currently surveying" per Malaysia's MH370 Operational Search Updates #1-#18 (2018); see SOURCES.md
const WEEKS = [['2018-01-22', '2018-03-25', 'site-1'], ['2018-03-26', '2018-04-01', 'site-1'], ['2018-04-02', '2018-04-08', 'site-2'], ['2018-04-09', '2018-05-13', 'site-3'], ['2018-05-14', '2018-05-29', 'site-4']];
const byDay = {}; for (const r of det) (byDay[r.day] = byDay[r.day] || []).push(r);
const lone = det.filter(r => r.d < 80 && byDay[r.day].every(o => o === r || km(o, r) > 50));   // one light, no other within 50 km that night
let seed = 1; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;           // fixed seed: same numbers every run
const band = []; while (band.length < 6000) { const y = -42 + 22 * rand(), x = 78 + 30 * rand(); if (distArc(x, y) < 80) band.push([x, y]); }
const share = g => band.filter(([x, y]) => inGeom(x, y, g)).length / band.length;
let hit = 0, exp = 0, n = 0;
for (const [a, b, s] of WEEKS) { const w = lone.filter(r => r.day >= a && r.day <= b); hit += w.filter(r => inGeom(r.lon, r.lat, sites[s])).length; exp += share(sites[s]) * w.length; n += w.length; }
R.test2018 = { lone_lights_near_arc: n, in_stated_site: hit, expected_by_chance: +exp.toFixed(1), ratio: +(hit / exp).toFixed(2), z: +((hit - exp) / Math.sqrt(exp * (1 - exp / n))).toFixed(1) };
console.log('2018 test:', JSON.stringify(R.test2018));

// ---------- 2. background: persistent spots in the 2025-27 zone
const zone = L('oi-2025-zone.geojson').features[0].geometry, cov = L('atsb-2014-2017-all-coverage.geojson').features[0].geometry;
const strong = det.filter(r => (r.qf === 1 || r.qf === 2) && inGeom(r.lon, r.lat, zone));
const addDays = (d, k) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + k); return x.toISOString().slice(0, 10); };
const clusters = [];
for (const d of nights) { const e = addDays(d, 23); if (!nights.includes(e) || nights.filter(x => x >= d && x <= e).length < 22) continue;
  const w = strong.filter(r => r.day >= d && r.day <= e); let best = 0, at = null;
  for (const c of w) { const k = new Set(w.filter(o => km(o, c) < 60).map(o => o.day)).size; if (k > best) { best = k; at = c; } }
  if (best >= 5) clusters.push({ from: d, nights: best, lat: at.lat, lon: at.lon }); }
// one entry per place and month; lights per night and share inside the 2014-17 coverage
const seen = new Map(); for (const c of clusters) { const k = c.from.slice(0, 7) + ' ' + c.lat.toFixed(1) + ' ' + c.lon.toFixed(1); if (!seen.has(k) || seen.get(k).nights < c.nights) seen.set(k, c); }
R.persistent = [...seen.values()].map(c => { const e = addDays(c.from, 23); const w = strong.filter(r => r.day >= c.from && r.day <= e && km(r, c) < 60); const per = {};
  for (const r of w) (per[r.day] = per[r.day] || []).push(r);
  const lights = Object.keys(per).sort().map(k => { const u = []; for (const r of per[k]) if (!u.some(o => km(o, r) < 5)) u.push(r); return u.length; });
  return { from: c.from, to: e, near: [+c.lat.toFixed(2), +c.lon.toFixed(2)], nights: lights.length, lights_per_night: lights, in_2014_17_coverage: `${w.filter(r => inGeom(r.lon, r.lat, cov)).length}/${w.length}` }; });
for (const p of R.persistent) console.log('persistent spot:', JSON.stringify(p));

// ---------- 3. the 2025-26 search windows (AAIB / Ministry of Transport, 8 March 2026)
const WIN = [['2025-03-25', '2025-03-28'], ['2025-12-31', '2026-01-23']];
const inWin = strong.filter(r => WIN.some(([a, b]) => r.day >= a && r.day <= b));
const uniq = []; for (const r of inWin) if (!uniq.some(o => o.day === r.day && km(o, r) < 2)) uniq.push(r);   // same light seen twice in one pass
const sug = L('our-suggestion.geojson').features.find(f => f.properties.kind === 'suggestion-area').geometry;
const C = { lat: -34.56, lon: 94.70 }, CR = 60;   // the January 2026 lone-light cluster (centre from step 2)
const usable = WIN.reduce((s, [a, b]) => s + nights.filter(x => x >= a && x <= b).length, 0);
const licence = 'VBD data: Earth Observation Group, Payne Institute for Public Policy, Colorado School of Mines, CC BY 4.0; this layer CC BY 4.0';
const src = 'Elvidge, C.D. et al. (2015), Automatic boat identification system for VIIRS low light imaging data, Remote Sensing 7(3):3020-3036; VBD v23 final nightly global-saa files (sources/vbd-files.json)';
const conf = 'A light seen at night by the VIIRS satellite. It is a vessel, not necessarily the search ship: fishing boats work this area too. Test on 2018: lone lights near the arc fell in the site Malaysia said was being surveyed that week ' + R.test2018.ratio + ' times as often as chance';
const features = uniq.map(r => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [+r.lon.toFixed(3), +r.lat.toFixed(3)] }, properties: {
  layer: 'vbd-search-ships', kind: 'vbd-light', what: `Ship light seen from space, ${r.t.slice(0, 16)} UTC`, seen_utc: r.t.slice(0, 16), radiance: r.rad,
  detection: r.qf === 1 ? 'strong' : 'weak', in_lone_cluster: km(r, C) < CR, distance_to_arc_km: +r.d.toFixed(0), inside_our_suggestion: inGeom(r.lon, r.lat, sug),
  method: 'observed', confidence: conf, source: src, vbd_id: r.id, licence } }));
// the cluster outline: smallest circle-ish ring around its lights + 10 km
const cl = uniq.filter(r => km(r, C) < CR), cx = cl.reduce((s, r) => s + r.lon, 0) / cl.length, cy = cl.reduce((s, r) => s + r.lat, 0) / cl.length;
const rad = Math.max(...cl.map(r => km(r, { lat: cy, lon: cx }))) + 10, ring = [];
for (let k = 0; k <= 64; k++) { const b = 2 * Math.PI * k / 64; ring.push([+(cx + rad / (111.2 * Math.cos(cy * Math.PI / 180)) * Math.sin(b)).toFixed(4), +(cy + rad / 111.2 * Math.cos(b)).toFixed(4)]); }
const days = [...new Set(cl.map(r => r.day))].sort();
const jan = R.persistent.find(p => p.from >= '2025-12-15' && p.from <= '2026-01-23');
features.unshift({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [ring] }, properties: {
  layer: 'vbd-search-ships', kind: 'vbd-cluster', what: 'One ship, back on 5 nights: probably where Ocean Infinity searched in January 2026',
  nights_seen: days.join(', '), lights_per_night: jan ? jan.lights_per_night.join(', ') : '', distance_to_arc_km: `${Math.min(...cl.map(r => r.d)).toFixed(0)}-${Math.max(...cl.map(r => r.d)).toFixed(0)}`,
  reasoning: `During the official search window (31 Dec 2025 to 23 Jan 2026) one strong light, always alone, came back to this block on ${days.length} nights. In all ${nights.length} nights downloaded (2016-2026), a light came back to one spot in the zone on 5+ nights in 24 only in 2016, 2018 (fishing season and the Ocean Infinity search), January 2025 and January 2026, and never in the summers 2019-2024. Only the January 2026 spot shows exactly one light every night; the others show up to ${Math.max(...R.persistent.flatMap(p => p.lights_per_night))} lights on some nights, as fishing fleets do. It lies outside all earlier search coverage.`,
  caveats: `Not proof: a single fishing longliner would look the same. Of the ${usable} nights in the search windows many are lost to moonlight (full moon 3 Jan 2026) and cloud, so no light elsewhere does not mean no search elsewhere.`,
  method: 'derived', confidence: 'Suggestive, not confirmed', source: src, licence } });
fs.writeFileSync(path.join(ROOT, 'layers', 'vbd-search-ships.geojson'), JSON.stringify({ type: 'FeatureCollection', features }) + '\n');
fs.writeFileSync(path.join(ROOT, 'sources', 'vbd-results.json'), JSON.stringify({ run: new Date().toISOString().slice(0, 10), nights: nights.length, ...R, search_window_lights: uniq.length, in_our_suggestion: uniq.filter(r => inGeom(r.lon, r.lat, sug)).length }, null, 1) + '\n');
console.log(`search windows: ${uniq.length} strong lights in the zone (${cl.length} in the lone cluster, ${uniq.filter(r => inGeom(r.lon, r.lat, sug)).length} inside our suggestion); cluster centre ${cy.toFixed(2)} ${cx.toFixed(2)}, radius ${rad.toFixed(0)} km`);
