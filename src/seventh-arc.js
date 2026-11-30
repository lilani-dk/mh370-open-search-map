// The 7th arc: where MH370 was at 00:19:29 UTC on 8 March 2014, given the burst timing offset (BTO) of the last log-on request.
// Derived from published numbers only (see SOURCES.md):
//   BTO = 2 (|S - G| + |S - A|) / c + bias                     Ashton et al., J. Navigation 68 (2015) ("JON"), Eq. 1
//   bias = -495,679 us                                         JON Table 3 (ground calibration at Kuala Lumpur)
//   G (Perth ground station, ECEF km) = (-2368.8, 4881.1, -3342.0)   JON Table 2
//   S (Inmarsat-3F1, ECEF km): JON Table 4 rows 00:10:00 and 00:20:00, linearly interpolated to 00:19:29
// Arcs: the ATSB reference arc (BTO 18,400 us, JON section 3.3, at 40,000 ft: ATSB, First Principles Review 2016 p.17 fn 3);
// the same BTO at sea level; and Ulich, Godfrey, Iannello, Banks (2020) pp.51-52 (18,390 us at 20,000 ft). The search band is
// +-25 NM about the reference arc (ATSB First Principles Review p.23; 40,000 ft reference arc p.17 fn 3). Self-check: UGIB p.52 publishes 34.2342 S,
// 93.7875 E for their arc.   node src/seventh-arc.js
'use strict';
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..', 'layers');
const C = 299792.458;                         // km/s
const BIAS = -495679;                         // us
const G = [-2368.8, 4881.1, -3342.0];         // km
const S10 = [18177.5, 38051.7, 440.0], S20 = [18178.4, 38050.8, 390.5];   // 00:10:00, 00:20:00
const f = (9 * 60 + 29) / 600;                // 00:19:29 between them
const S = S10.map((v, i) => v + (S20[i] - v) * f);
const FT = 0.3048, NM = 1.852;

// WGS84 geodetic -> ECEF (km)
const A = 6378.137, E2 = 6.69437999014e-3, rad = Math.PI / 180;
function ecef(lat, lon, hKm) {
  const sl = Math.sin(lat * rad), N = A / Math.sqrt(1 - E2 * sl * sl);
  return [(N + hKm) * Math.cos(lat * rad) * Math.cos(lon * rad), (N + hKm) * Math.cos(lat * rad) * Math.sin(lon * rad), (N * (1 - E2) + hKm) * sl];
}
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const bto = (lat, lon, hKm) => 2 * (dist(S, G) + dist(S, ecef(lat, lon, hKm))) / C * 1e6 + BIAS;

// for a latitude, the longitude (80-115 E) where the predicted BTO equals the target; BTO grows to the south-east
function lonAt(lat, target, hKm) {
  let lo = 80, hi = 115;
  if ((bto(lat, lo, hKm) - target) * (bto(lat, hi, hKm) - target) > 0) return null;
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; ((bto(lat, m, hKm) - target) * (bto(lat, lo, hKm) - target) > 0) ? lo = m : hi = m; }
  return (lo + hi) / 2;
}
function latAt(lon, target, hKm) {   // for the self-check along a meridian
  let lo = -45, hi = -20;
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; ((bto(m, lon, hKm) - target) * (bto(lo, lon, hKm) - target) > 0) ? lo = m : hi = m; }
  return (lo + hi) / 2;
}
function arc(target, ft) {
  const pts = [];
  for (let lat = -45; lat <= -20.0001; lat += 0.05) { const lon = lonAt(lat, target, ft * FT / 1000); if (lon !== null) pts.push([+lon.toFixed(5), +lat.toFixed(5)]); }
  return pts;
}
// spherical destination point (for the band)
function dest([lon, lat], brg, km) {
  const d = km / 6371.0088, b = brg * rad, p1 = lat * rad, l1 = lon * rad;
  const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(b));
  const l2 = l1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2));
  return [+(l2 / rad).toFixed(5), +(p2 / rad).toFixed(5)];
}
const bearing = ([lo1, la1], [lo2, la2]) => { const p1 = la1 * rad, p2 = la2 * rad, dl = (lo2 - lo1) * rad; return Math.atan2(Math.sin(dl) * Math.cos(p2), Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl)) / rad; };

const ARCS = [
  { id: 'arc7-atsb-reference', bto: 18400, ft: 40000, what: 'The 7th arc, ATSB reference (search datum)', note: 'BTO 18,400 us (JON section 3.3), 40,000 ft (ATSB reference arc)' },
  { id: 'arc7-sea-level', bto: 18400, ft: 0, what: 'The 7th arc at sea level', note: 'BTO 18,400 us at 0 ft: where an aircraft at the surface would be at 00:19:29' },
  { id: 'arc7-ugib-2020', bto: 18390, ft: 20000, what: 'The 7th arc, Ulich, Godfrey, Iannello, Banks (2020)', note: 'BTO 18,390 us (two log-on messages combined, UGIB p.52), 20,000 ft' },
];
const common = { kind: 'arc', method: 'derived', time_utc: '2014-03-08T00:19:29Z',
  derived_from: ['JON Eq. 1 and Tables 2-4 (Ashton et al., J. Navigation 68, 2015, doi:10.1017/S037346331400068X)', 'bias -495,679 us', 'satellite position interpolated to 00:19:29'],
  confidence: 'BTO noise ~30-60 us (about 3-6 NM across the arc); altitude moves the arc ~1.3 NM per 10,000 ft (computed with this model; UGIB 2020 Table 1 also gives 1.3 NM)', licence: 'CC BY 4.0' };

const lines = ARCS.map(a => ({ type: 'Feature', geometry: { type: 'LineString', coordinates: arc(a.bto, a.ft) },
  properties: { layer: a.id, what: a.what, bto_us: a.bto, altitude_ft: a.ft, inputs: a.note, ...common } }));
// self-check against UGIB p.52
const chk = latAt(93.7875, 18390, 20000 * FT / 1000), off = (chk - -34.2342) * 111.2;
lines[2].properties.self_check = `UGIB p.52 publishes 34.2342 S at 93.7875 E; this computation gives ${(-chk).toFixed(4)} S (${Math.abs(off).toFixed(2)} km apart)`;

// +-25 NM band about the reference arc
const ref = lines[0].geometry.coordinates, w = 25 * NM, east = [], west = [];
for (let i = 0; i < ref.length; i++) {
  const b = bearing(ref[Math.max(0, i - 1)], ref[Math.min(ref.length - 1, i + 1)]);
  east.push(dest(ref[i], b + 90, w)); west.push(dest(ref[i], b - 90, w));
}
const ring = [...east, ...west.reverse(), east[0]];
const band = { type: 'Feature', geometry: { type: 'Polygon', coordinates: [ring.map(([a, b]) => [a, b])] }, properties: {
  layer: 'arc7-band-25nm', what: 'Band of 25 NM either side of the ATSB reference 7th arc', kind: 'band', method: 'derived', width_nm: 25,
  source: 'ATSB, MH370 First Principles Review (Dec 2016) p.23: "99% of the DST Group analysis results lie within 25 NM to the east and west of the arc"', licence: 'CC BY 4.0' } };
// ring orientation: GeoJSON wants counter-clockwise outer rings
const signed = r => r.reduce((s, p, i) => i ? s + (p[0] - r[i - 1][0]) * (p[1] + r[i - 1][1]) : 0, 0);
if (signed(band.geometry.coordinates[0]) > 0) band.geometry.coordinates[0].reverse();

fs.writeFileSync(path.join(OUT, 'arc7.geojson'), JSON.stringify({ type: 'FeatureCollection', features: lines }) + '\n');
fs.writeFileSync(path.join(OUT, 'arc7-band-25nm.geojson'), JSON.stringify({ type: 'FeatureCollection', features: [band] }) + '\n');
console.log('satellite at 00:19:29 (km):', S.map(v => v.toFixed(2)).join(', '));
for (const l of lines) console.log(l.properties.layer, l.geometry.coordinates.length, 'points', JSON.stringify(l.geometry.coordinates[0]), '...', JSON.stringify(l.geometry.coordinates.at(-1)));
console.log('self-check:', lines[2].properties.self_check);
