// The satellite that relayed MH370's handshakes, Inmarsat-3 F1, drawn with the arc layers (layers/index.json "with").
// Its position is JON Table 4 (Ashton et al., J. Navigation 68, 2015), the same satellite positions src/flight.js and
// src/seventh-arc.js use for the arcs. From it: the sub-satellite point at the last transmission (00:19:29 UTC), its track
// over the night (16:30 to 00:20 UTC), its height and its distance to the Perth ground station. Spacecraft facts: Gunter's
// Space Page. Picture: NASA artwork, public domain (Wikimedia Commons, File:Inmarsat-3 crop.jpg).
//   node src/satellite.js   -> layers/inmarsat-3f1.geojson, images/sat/inmarsat-3.webp
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const T4 = [   // JON Table 4: time (UTC, 7-8 March 2014), ECEF position (km), velocity (km/s); as in src/flight.js
  ['16:30:00', 18122.9, 38080.0, 828.5, 0.00216, -0.00107, 0.06390], ['16:45:00', 18124.8, 38079.0, 884.2, 0.00212, -0.00114, 0.05980],
  ['16:55:00', 18126.1, 38078.3, 919.2, 0.00209, -0.00118, 0.05693], ['17:05:00', 18127.3, 38077.6, 952.5, 0.00206, -0.00120, 0.05395],
  ['18:25:00', 18136.7, 38071.8, 1148.5, 0.00188, -0.00117, 0.02690], ['19:40:00', 18145.1, 38067.0, 1206.3, 0.00189, -0.00092, -0.00148],
  ['20:40:00', 18152.1, 38064.0, 1159.7, 0.00200, -0.00077, -0.02422], ['21:40:00', 18159.5, 38061.3, 1033.8, 0.00212, -0.00076, -0.04531],
  ['22:40:00', 18167.2, 38058.3, 837.2, 0.00211, -0.00096, -0.06331], ['24:10:00', 18177.5, 38051.7, 440.0, 0.00160, -0.00151, -0.08188],
  ['24:20:00', 18178.4, 38050.8, 390.5, 0.00150, -0.00158, -0.08321]];
const G = [-2368.8, 4881.1, -3342.0];   // Perth ground station, ECEF km (JON Table 2)
const secs = t => { const [h, m, s] = t.split(':').map(Number); return h * 3600 + m * 60 + s; };
function satAt(t) { let row = T4[0]; for (const r of T4) if (secs(r[0]) <= t) row = r; const dt = t - secs(row[0]); return [row[1] + row[4] * dt, row[2] + row[5] * dt, row[3] + row[6] * dt]; }
const deg = 180 / Math.PI, A = 6378.137, B = 6356.752;
// geodetic latitude, longitude, height (Bowring, one step is plenty at this height)
function lla([x, y, z]) { const e2 = 1 - (B / A) ** 2, ep2 = (A / B) ** 2 - 1, p = Math.hypot(x, y), th = Math.atan2(z * A, p * B);
  const lat = Math.atan2(z + ep2 * B * Math.sin(th) ** 3, p - e2 * A * Math.cos(th) ** 3), N = A / Math.sqrt(1 - e2 * Math.sin(lat) ** 2);
  return [lat * deg, Math.atan2(y, x) * deg, p / Math.cos(lat) - N]; }
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const T_LAST = secs('24:19:29');
const S = satAt(T_LAST), [lat, lon, h] = lla(S);
const track = []; for (let t = secs('16:30:00'); t <= secs('24:20:00'); t += 600) { const [a, o] = lla(satAt(t)); track.push([+o.toFixed(4), +a.toFixed(4)]); }
const lats = track.map(p => p[1]), lons = track.map(p => p[0]);
const zs = T4.map(r => r[3]), r0 = Math.hypot(...T4[5].slice(1, 4)), incl = Math.asin(Math.max(...zs) / r0) * deg;
const f2 = x => x.toFixed(2);
const common = { layer: 'inmarsat-3f1', licence: 'CC BY 4.0' };
const sat = { type: 'Feature', geometry: { type: 'Point', coordinates: [+lon.toFixed(3), +lat.toFixed(3)] }, properties: { ...common, kind: 'satellite',
  name: 'Inmarsat-3 F1', what: 'Inmarsat-3 F1: the satellite that heard MH370', method: 'derived',
  image: 'images/sat/inmarsat-3.webp', image_credit: 'An Inmarsat-3 satellite. NASA artwork, public domain (Wikimedia Commons)',
  role: 'Relayed the aircraft\'s satellite messages to the ground station in Perth. Its hourly handshakes after the radar lost the aircraft gave the timing (BTO) behind the arcs and the frequency (BFO) behind the north or south answer',
  orbit: `Geostationary over the Indian Ocean, about ${f2(lon)}°E`,
  height_km: Math.round(h), position_at_0019: `${Math.abs(lat).toFixed(2)}°${lat < 0 ? 'S' : 'N'} ${f2(lon)}°E, ${Math.round(h).toLocaleString('en')} km up, at the last transmission (00:19:29 UTC)`,
  drift_overnight: `It was not quite still: its point on the Earth moved between ${f2(Math.min(...lats))}° and ${f2(Math.max(...lats))}°N (${f2(Math.min(...lons))}-${f2(Math.max(...lons))}°E) from 16:30 to 00:20 UTC, because its orbit was tilted about ${incl.toFixed(1)}°. That movement changes the frequency the messages arrive at, so the BFO analysis has to correct for it`,
  to_perth_km: Math.round(dist(S, G)),
  launched: '3 April 1996, Atlas IIA, Cape Canaveral (LC-36A)', built_by: 'Lockheed Martin Astro Space (spacecraft), Matra Marconi Space (payload)',
  launch_mass_kg: 2068, design_life: '13 years (launched 1996, so it was beyond its design life in 2014)',
  source: 'Position: JON Table 4 (Ashton et al., The Journal of Navigation 68, 2015), as used for the arcs; height and track computed from it. Spacecraft: Gunter\'s Space Page (space.skyrocket.de/doc_sdat/inmarsat-3.htm)' } };
const trk = { type: 'Feature', geometry: { type: 'LineString', coordinates: track }, properties: { ...common, kind: 'sat-track', method: 'derived',
  what: 'Inmarsat-3 F1: the point below it, 16:30 to 00:20 UTC', rule: 'JON Table 4 positions, every 10 minutes', source: 'JON Table 4 (Ashton et al. 2015)' } };
fs.writeFileSync(path.join(ROOT, 'layers', 'inmarsat-3f1.geojson'), JSON.stringify({ type: 'FeatureCollection', features: [trk, sat] }) + '\n');
console.log(sat.properties.position_at_0019, '| incl', incl.toFixed(2), '| Perth', sat.properties.to_perth_km, 'km |', sat.properties.drift_overnight.slice(0, 140));
(async () => { const src = path.join(ROOT, 'images', 'sat', 'inmarsat-3.jpg'); if (fs.existsSync(src)) { await require('sharp')(src).webp({ quality: 82 }).toFile(path.join(ROOT, 'images', 'sat', 'inmarsat-3.webp')); fs.rmSync(src); } })();
