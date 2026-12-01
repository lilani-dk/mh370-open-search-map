// Idea 1 (sources/aerial-2014.md): the 2014 aerial surface search as evidence. AMSA's daily search areas, traced from the
// archived AMSA charts (sources/amsa-2014-traced.geojson; ~5 km accuracy; 17 of 42 days), against forward drift from the
// 7th arc (data/surface-paths.bin, src/surface-drift.js). For each start latitude and day: the share of floating debris
// inside that day's area at about 06 UTC (mid-search). The field counts as found that day with probability POD x share;
// the chance it was missed on every traced day is the product. AMSA's own detection probabilities were never published, so
// POD is an assumption: 0.5, with 0.25 and 0.75 as checks.
//   node src/aerial-2014.js   -> sources/aerial-2014.json, layers/aerial-2014-traced.geojson
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), DAY0 = Date.UTC(2014, 2, 8);
const IDX = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'surface-paths.json'))), BUF = new Float32Array(fs.readFileSync(path.join(ROOT, 'data', 'surface-paths.bin')).buffer.slice(0));
const ND = IDX.days, NP = IDX.particles, PODS = [0.25, 0.5, 0.75];
const T = JSON.parse(fs.readFileSync(path.join(ROOT, 'sources', 'amsa-2014-traced.geojson'), 'utf8'));
// one area per day: the searched area where traced (18-21 Mar), else the planned area (it matches the ATSB daily figure);
// 22 Mar: the larger "sighted objects" chart box; 23 Mar: the larger of the two; 27 Mar left out (no aircraft flew);
// 31 Mar-5 Apr: only the combined new ground, counted once on 2 April
const pick = {};
for (const f of T.features) { const p = f.properties, d = String(p.date);
  if (d === '2014-03-27') continue;
  if (p.kind === 'searched' || (p.kind === 'planned' && !['2014-03-18', '2014-03-19', '2014-03-20', '2014-03-21'].includes(d)))
    if (!pick[d] || (p.kind === 'planned' && pick[d].properties.kind === 'planned' && p.traced_area_km2 > pick[d].properties.traced_area_km2)) pick[d] = f;
  if (p.kind === 'newly searched (difference)') pick['2014-04-02'] = { ...f, properties: { ...p, date: '2014-04-02', note: 'new ground 31 Mar-5 Apr, counted once' } }; }
const days = Object.keys(pick).sort();
// point in (Multi)Polygon with holes
const inRing = (x, y, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
const inPoly = (x, y, g) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).some(p => inRing(x, y, p[0]) && !p.slice(1).some(h => inRing(x, y, h)));
const bbox = g => { let a = [180, 90, -180, -90]; for (const p of g.type === 'Polygon' ? [g.coordinates] : g.coordinates) for (const [x, y] of p[0]) { a = [Math.min(a[0], x), Math.min(a[1], y), Math.max(a[2], x), Math.max(a[3], y)]; } return a; };
const at = (p, td) => { const k = Math.floor(td), a = td - k; if (k < 0 || k + 1 >= ND) return null; const i = (p * ND + k) * 2, j = (p * ND + k + 1) * 2; const x0 = BUF[i], x1 = BUF[j];
  if (isNaN(x0) || isNaN(x1)) return null; return [x0 + a * (x1 - x0), BUF[i + 1] + a * (BUF[j + 1] - BUF[i + 1])]; };
const lats = [...new Set(IDX.index.map(r => r[0]))], perLat = IDX.per_start * 3;   // particles per latitude (3 offsets)
const share = {};   // share[lat][day]
for (const d of days) {
  const g = pick[d].geometry, bb = bbox(g), td = (Date.parse(d + 'T06:00:00Z') - DAY0) / 864e5, hit = {};
  for (let p = 0; p < NP; p++) { const q = at(p, td); if (!q || q[0] < bb[0] || q[0] > bb[2] || q[1] < bb[1] || q[1] > bb[3]) continue; if (inPoly(q[0], q[1], g)) { const l = IDX.index[p][0]; hit[l] = (hit[l] || 0) + 1; } }
  for (const l of lats) (share[l] ||= {})[d] = (hit[l] || 0) / perLat;
}
const rows = lats.map(l => { const r = { lat: l, max_share: +Math.max(...days.map(d => share[l][d])).toFixed(3), best_day: days.reduce((m, d) => share[l][d] > share[l][m] ? d : m, days[0]) };
  for (const pod of PODS) r['missed_pod_' + pod] = +days.reduce((m, d) => m * (1 - pod * share[l][d]), 1).toFixed(4); return r; });
fs.writeFileSync(path.join(ROOT, 'sources', 'aerial-2014.json'), JSON.stringify({ built: new Date().toISOString().slice(0, 10), days, pods: PODS,
  rule: 'missed = product over traced days of (1 - POD x share of the debris inside that day\'s area at 06 UTC)', rows }, null, 1) + '\n');
for (const r of rows.filter((_, i) => i % 4 === 0)) console.log(`${String(r.lat).padStart(6)}  max share ${(r.max_share * 100).toFixed(0).padStart(3)} % (${r.best_day})  missed: POD .25 ${r['missed_pod_0.25']}  .5 ${r['missed_pod_0.5']}  .75 ${r['missed_pod_0.75']}`);
// map layer: the traced daily areas
const features = days.map(d => { const f = pick[d], p = f.properties; return { type: 'Feature', geometry: f.geometry, properties: {
  layer: 'aerial-2014-traced', kind: 'extent', what: `2014 aerial search, ${d}${p.note ? ' (' + p.note + ')' : ''}: ${p.kind === 'searched' ? 'area searched' : 'area planned (matches the ATSB daily figure)'}`,
  date: d, area_km2: p.traced_area_km2, atsb_area_km2: p.atsb_area_km2, uncertainty_km: 5, method: 'traced',
  source: `AMSA daily search chart, archived: ${p.source_image || ''}; traced by georeferencing the chart graticule (fit ~1-2 km, chart pixel ~4 km)`, licence: 'Traced from AMSA charts; layer CC BY 4.0' } }; });
fs.writeFileSync(path.join(ROOT, 'layers', 'aerial-2014-traced.geojson'), JSON.stringify({ type: 'FeatureCollection', features }) + '\n');
console.log(days.length, 'days:', days.join(' '));
