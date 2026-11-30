// Ocean Infinity 2025-2027: the zone as described, not a traced outline. No map or coordinates of the 2025-26 target or of
// the areas searched have been published. Ocean Infinity's proposal (slide, March 2024) describes the target as about
// 15,000 km2 "between 33 and 36 S, extending out ~45 NM from the 7th arc, filling larger data gaps". This script draws that
// description: +-45 NM about the ATSB reference arc between 33 and 36 S, as a boundary (kind "extent"), and reports how much
// of it lies outside the earlier search boxes (2014-17 coverage and the OI 2018 sites).
//   node src/oi-2025.js   -> layers/oi-2025-zone.geojson
'use strict';
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..', 'layers');
(async () => {
  const { union } = await import('@turf/union'), { difference } = await import('@turf/difference'), { area } = await import('@turf/area');
  const rad = Math.PI / 180, NM = 1.852, W = 45;
  const ref = JSON.parse(fs.readFileSync(path.join(OUT, 'arc7.geojson'))).features.find(f => f.properties.layer === 'arc7-atsb-reference')
    .geometry.coordinates.filter(([, la]) => la >= -36.001 && la <= -32.999);
  const dest = ([lon, lat], brg, km) => { const d = km / 6371.0088, b = brg * rad, p1 = lat * rad, l1 = lon * rad;
    const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(b));
    return [+((l1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2))) / rad).toFixed(4), +(p2 / rad).toFixed(4)]; };
  const bearing = ([lo1, la1], [lo2, la2]) => { const p1 = la1 * rad, p2 = la2 * rad, dl = (lo2 - lo1) * rad; return Math.atan2(Math.sin(dl) * Math.cos(p2), Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl)) / rad; };
  const e = [], w = [];
  for (let i = 0; i < ref.length; i++) { const b = bearing(ref[Math.max(0, i - 1)], ref[Math.min(ref.length - 1, i + 1)]); e.push(dest(ref[i], b + 90, W * NM)); w.push(dest(ref[i], b - 90, W * NM)); }
  let ring = [...e, ...w.reverse(), e[0]];
  if (ring.reduce((s, p, i) => i ? s + (p[0] - ring[i - 1][0]) * (p[1] + ring[i - 1][1]) : 0, 0) > 0) ring = ring.reverse();
  const zone = { type: 'Feature', geometry: { type: 'Polygon', coordinates: [ring] }, properties: {} };
  let done = JSON.parse(fs.readFileSync(path.join(OUT, 'atsb-2014-2017-all-coverage.geojson'))).features[0];
  for (const f of JSON.parse(fs.readFileSync(path.join(OUT, 'oi-2018-sites.geojson'))).features) done = union({ type: 'FeatureCollection', features: [done, f] });
  const outside = difference({ type: 'FeatureCollection', features: [zone, done] });
  const zKm = Math.round(area(zone) / 1e6), oKm = outside ? Math.round(area(outside) / 1e6) : 0;
  zone.properties = {
    layer: 'oi-2025-zone', what: 'Ocean Infinity 2025-2027: the target zone as described (boundary only)', search: 'Ocean Infinity, Armada 78 06 and Armada 86 05; phase 1 25-28 March 2025, phase 2 31 December 2025 to 23 January 2026; contract extended to 30 June 2027',
    kind: 'extent', method: 'approximate', area_km2: zKm,
    confidence: `Drawn from a one-line description, not from a map: +-${W} NM about the ATSB reference 7th arc between 33 and 36 S. The real ~15,000 km2 target lies within or near this zone, but its boundaries are not published. ${oKm.toLocaleString('en')} km2 of the zone lies outside the earlier search boxes (2014-17 coverage, OI 2018 sites), so the target is a selection of it, possibly including gaps inside earlier boxes`,
    status: 'About 7,571 km2 searched in 28 operational days, nothing found (Malaysia AAIB / Ministry of Transport, 8 March 2026). Remaining 7,428.54 km2 under the contract to 30 June 2027; deployment window November 2026 to April 2027 (Minister of Transport, 29 June 2026). No map of either area published',
    source: 'Ocean Infinity search proposal slide, MH370 remembrance event, March 2024 (as published on mh370search.com, 5 May 2024); The Star, 8 March 2026 (AAIB statement); Malay Mail, 29 June 2026 (Cabinet approval)',
    licence: 'CC BY 4.0' };
  fs.writeFileSync(path.join(OUT, 'oi-2025-zone.geojson'), JSON.stringify({ type: 'FeatureCollection', features: [zone] }) + '\n');
  console.log(`zone +-${W} NM, 33-36 S: ${zKm.toLocaleString('en')} km2; outside earlier search boxes: ${oKm.toLocaleString('en')} km2`);
})().catch(e => { console.error(e); process.exit(1); });
