// Idea 2 (sources/sightings.md): the 2014 satellite "possible debris" sightings tested against forward drift from the 7th
// arc (data/surface-paths.bin, src/surface-drift.js). For each sighting: the share of particles from each arc latitude that
// were near it at its image time. A sighting no arc latitude can reach was almost certainly not MH370 debris; sightings that
// can be reached say which latitudes they would fit.
//   input   sources/satellite-sightings-2014.json (positions with sources; Geoscience Australia 2017 object tables)
//   node src/sightings.js   -> sources/sightings.json
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), rad = Math.PI / 180, DAY0 = Date.UTC(2014, 2, 8);
const IDX = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'surface-paths.json'))), BUF = new Float32Array(fs.readFileSync(path.join(ROOT, 'data', 'surface-paths.bin')).buffer.slice(0));
const ND = IDX.days, NP = IDX.particles;
const S = JSON.parse(fs.readFileSync(path.join(ROOT, 'sources', 'satellite-sightings-2014.json')));
const at = (p, td) => { const k = Math.floor(td), a = td - k; if (k < 0 || k + 1 >= ND) return null; const i = (p * ND + k) * 2, j = (p * ND + k + 1) * 2;
  const x0 = BUF[i], y0 = BUF[i + 1], x1 = BUF[j], y1 = BUF[j + 1]; if (isNaN(x0) || isNaN(x1)) return null; return [x0 + a * (x1 - x0), y0 + a * (y1 - y0)]; };
const km = (a, b) => Math.hypot((a[0] - b[0]) * 111.32 * Math.cos((a[1] + b[1]) / 2 * rad), (a[1] - b[1]) * 110.57);
const lats = [...new Set(IDX.index.map(r => r[0]))];
// a test: td (days since 8 Mar 00:00 UTC), near(pos) -> bool; returns share per arc latitude
function test(td, near) {
  const hit = {}, tot = {};
  for (let p = 0; p < NP; p++) { const lat = IDX.index[p][0]; tot[lat] = (tot[lat] || 0) + 1; const q = at(p, td); if (q && near(q)) hit[lat] = (hit[lat] || 0) + 1; }
  return lats.map(l => ({ lat: l, share: +((hit[l] || 0) / tot[l]).toFixed(4) })).filter(r => r.share > 0);
}
const td = (iso, hourUtc) => (Date.parse(iso + 'T00:00:00Z') - DAY0) / 864e5 + hourUtc / 24;
const get = id => S.find(s => s.id === id);
const PHR = S.filter(s => s.id.startsWith('FR-PHR')).flatMap(s => s.objects_detail.map(o => ({ ...o, scene: s.id })));
const tests = [
  // positions printed on the AGO/Defence sheets (corrected 2026-12-01; before: one derived point, 100 km radius)
  { id: 'AU-DG-2014-03-16', what: 'Australia (DigitalGlobe), 16 Mar 0416Z: two objects, ~24 m at 43°58\'34"S 90°57\'37"E and ~5 m at 44°03\'02"S 91°13\'27"E', t: td('2014-03-16', 4 + 16 / 60), R: 50, pts: get('AU-DG-2014-03-16').objects_detail.map(o => [o.lon, o.lat]) },
  { id: 'CN-GF1-2014-03-18', what: 'China (Gaofen-1), 18 Mar ~04Z: one object ~22 x 13 m at 44°57\'S 90°13\'E', t: td('2014-03-18', 4), R: 50, pts: [[get('CN-GF1-2014-03-18').lon, get('CN-GF1-2014-03-18').lat]] },
  { id: 'FR-RADAR-2014-03-21', what: 'France (radar), ~21 Mar: detections in 34-35.5°S, 90-92°E (area only)', t: td('2014-03-21', 4), box: [90, -35.5, 92, -34] },
  { id: 'FR-PHR-probable', what: 'France (Pléiades), 23 Mar ~04Z: the 12 objects Geoscience Australia rated "probably man-made"', t: td('2014-03-23', 4), R: 50, pts: PHR.filter(o => o.origin_rating === 5).map(o => [o.lon, o.lat]) },
  { id: 'FR-PHR-all', what: 'France (Pléiades), 23 Mar ~04Z: all 70 objects (sensitivity)', t: td('2014-03-23', 4), R: 50, pts: PHR.map(o => [o.lon, o.lat]) },
];
const out = [];
for (const T of tests) {
  const near = T.box ? q => q[0] >= T.box[0] && q[0] <= T.box[2] && q[1] >= T.box[1] && q[1] <= T.box[3] : q => T.pts.some(p => km(q, p) < T.R);
  const by = test(T.t, near), best = by.reduce((m, r) => r.share > m.share ? r : m, { lat: null, share: 0 });
  const w = by.reduce((s, r) => s + r.share, 0), mean = w ? by.reduce((s, r) => s + r.lat * r.share, 0) / w : null;
  out.push({ id: T.id, what: T.what, day: +T.t.toFixed(2), radius_km: T.R || null, reachable: by.length > 0, best_lat: best.lat, best_share: best.share, weighted_mean_lat: mean == null ? null : +mean.toFixed(2),
    lat_range: by.length ? [Math.max(...by.map(r => r.lat)), Math.min(...by.map(r => r.lat))] : null, by_lat: by });
  console.log(`${T.id.padEnd(22)} day ${T.t.toFixed(1)}  ${by.length ? `reachable from ${Math.abs(Math.max(...by.map(r => r.lat)))}-${Math.abs(Math.min(...by.map(r => r.lat)))}°S, best ${Math.abs(best.lat)}°S (${(best.share * 100).toFixed(1)} %), weighted mean ${Math.abs(mean).toFixed(2)}°S` : 'NOT reachable from any arc latitude 20-40°S'}`);
}
fs.writeFileSync(path.join(ROOT, 'sources', 'sightings.json'), JSON.stringify({ built: new Date().toISOString().slice(0, 10), drift: IDX.cfg, sources: 'sources/satellite-sightings-2014.json (Geoscience Australia 2017 object tables; SASTIND via Huanqiu; AGO/Defence sheets via AMSA; ATSB Operational Search 2017)', tests: out }, null, 1) + '\n');
