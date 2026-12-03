// Eyewitness sightings of 7-8 March 2014 (data/research -> sources/witness-sightings.json), each tested against what is
// known of the flight. Two necessary conditions; a sighting fails if either fails:
//   1. Radar track (to 18:22:12 UTC): where the aircraft was at the witness's time, interpolated along the traced radar
//      path between timed events (sources/flight-events.json), and how far that is from the witness.
//   2. Satellite arcs (after the radar): the aircraft's distance from the satellite is known at each handshake (BTO, JON
//      method as in src/flight.js). Between handshakes it can change by at most the distance flown, so a witness whose own
//      distance from the satellite differs by more than V_MAX x (time to the nearest handshake, on both sides) cannot
//      have seen it. After 00:19:29 UTC the engines had run out of fuel (ATSB), so later sightings fail.
// Visibility/hearing distance is generous: 60 km for a jet at cruise height at night, 25 km for a low one.
//   node src/witness.js   -> layers/witness-sightings.geojson, sources/witness-test.json
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), J = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const S = J('sources/witness-sightings.json'), FE = J('sources/flight-events.json');
const C = 299792.458, BIAS = -495679, G = [-2368.8, 4881.1, -3342.0], FT = 0.3048, rad = Math.PI / 180;
const V_MAX = 1000;   // km/h over the ground: a Boeing 777 near its top speed with a strong tailwind (generous)
const T4 = [
  ['16:30:00', 18122.9, 38080.0, 828.5, 0.00216, -0.00107, 0.06390], ['16:45:00', 18124.8, 38079.0, 884.2, 0.00212, -0.00114, 0.05980],
  ['16:55:00', 18126.1, 38078.3, 919.2, 0.00209, -0.00118, 0.05693], ['17:05:00', 18127.3, 38077.6, 952.5, 0.00206, -0.00120, 0.05395],
  ['18:25:00', 18136.7, 38071.8, 1148.5, 0.00188, -0.00117, 0.02690], ['19:40:00', 18145.1, 38067.0, 1206.3, 0.00189, -0.00092, -0.00148],
  ['20:40:00', 18152.1, 38064.0, 1159.7, 0.00200, -0.00077, -0.02422], ['21:40:00', 18159.5, 38061.3, 1033.8, 0.00212, -0.00076, -0.04531],
  ['22:40:00', 18167.2, 38058.3, 837.2, 0.00211, -0.00096, -0.06331], ['24:10:00', 18177.5, 38051.7, 440.0, 0.00160, -0.00151, -0.08188],
  ['24:20:00', 18178.4, 38050.8, 390.5, 0.00150, -0.00158, -0.08321]];
const hms = t => { const [h, m, s] = t.split(':').map(Number); return h * 3600 + m * 60 + s; };
const T0 = Date.UTC(2014, 2, 7), secs = iso => (Date.parse(iso) - T0) / 1000;
function satAt(t) { let row = T4[0]; for (const r of T4) if (hms(r[0]) <= t) row = r; const dt = t - hms(row[0]); return [row[1] + row[4] * dt, row[2] + row[5] * dt, row[3] + row[6] * dt]; }
const A = 6378.137, E2 = 6.69437999014e-3;
const ecef = (lat, lon, h) => { const sl = Math.sin(lat * rad), N = A / Math.sqrt(1 - E2 * sl * sl); return [(N + h) * Math.cos(lat * rad) * Math.cos(lon * rad), (N + h) * Math.cos(lat * rad) * Math.sin(lon * rad), (N * (1 - E2) + h) * sl]; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const hav = ([x1, y1], [x2, y2]) => 2 * 6371.0088 * Math.asin(Math.sqrt(Math.sin((y2 - y1) * rad / 2) ** 2 + Math.cos(y1 * rad) * Math.cos(y2 * rad) * Math.sin((x2 - x1) * rad / 2) ** 2));
// aircraft-satellite range at each arc handshake (35,000 ft is assumed only to turn BTO into range; height barely matters)
const HS = FE.handshakes.filter(h => h.use_for_arc && h.bto_us != null).map(h => { const t = secs(h.time_utc), Sa = satAt(t);
  return { t, time: h.time_utc.slice(11, 19), arc: h.arc, range: (h.bto_us - BIAS) * 1e-6 * C / 2 - dist(Sa, G) }; }).sort((a, b) => a.t - b.t);
// radar-era track: the traced path with times at the timed events, interpolated by distance between them
const ev = id => FE.events.find(e => e.id === id);
const traced = J('layers/flight-path.geojson').features.find(f => f.properties.method === 'traced').geometry.coordinates;
const early = [ev('E02'), ev('E06'), ev('E11'), ev('E13')].map(e => ({ t: secs(e.time_utc), p: [e.lon, e.lat] }));
const anchors = ['E13', 'E24', 'E28', 'E32'].map(id => { const e = ev(id), q = [e.lon, e.lat]; let bi = 0; traced.forEach((p, i) => { if (hav(p, q) < hav(traced[bi], q)) bi = i; }); return { t: secs(e.time_utc), i: bi }; });
const cum = [0]; for (let i = 1; i < traced.length; i++) cum.push(cum[i - 1] + hav(traced[i - 1], traced[i]));
function radarPos(t) {
  if (t < early[0].t || t > anchors.at(-1).t) return null;
  for (let k = 1; k < early.length; k++) if (t <= early[k].t) { const a = early[k - 1], b = early[k], f = (t - a.t) / (b.t - a.t); return [a.p[0] + f * (b.p[0] - a.p[0]), a.p[1] + f * (b.p[1] - a.p[1])]; }
  for (let k = 1; k < anchors.length; k++) if (t <= anchors[k].t) { const a = anchors[k - 1], b = anchors[k], d = cum[a.i] + (t - a.t) / (b.t - a.t) * (cum[b.i] - cum[a.i]);
    let i = a.i; while (i < b.i && cum[i + 1] < d) i++; const f = (d - cum[i]) / Math.max(cum[i + 1] - cum[i], 1e-9); return [traced[i][0] + f * (traced[i + 1][0] - traced[i][0]), traced[i][1] + f * (traced[i + 1][1] - traced[i][1])]; }
  return null;
}
const END = secs('2014-03-08T00:19:29Z'), RADAR_END = anchors.at(-1).t;
const out = [], features = [];
for (const s of S.sightings) {
  const r = { id: s.id, witness: s.witness, place: s.place, time_tested: s.test_window_utc, checks: [] };
  if (s.lat == null || !s.test_window_utc) { r.verdict = 'cannot be tested'; r.why = s.lat == null ? 'No position was published.' : 'No usable time was published.'; out.push(r); continue; }
  const [ta, tb] = s.test_window_utc.map(secs), see = s.see_km;
  let ok = false, best = null;
  for (let t = ta; t <= tb; t += 60) {
    if (t > END) { r.checks.push('after 00:19:29 UTC, when the fuel had run out'); break; }
    if (t <= RADAR_END) { const p = radarPos(t); if (!p) continue; const d = hav(p, [s.lon, s.lat]); if (!best || d < best.d) best = { t, d, kind: 'radar' }; if (d <= see) ok = true; continue; }
    // after the radar: the satellite-range condition against the handshakes before and after t (the last radar point counts as one)
    const Sa = satAt(t), rw = dist(Sa, ecef(s.lat, s.lon, (s.low ? 2000 : 35000) * FT / 1000));
    const before = [...HS].reverse().find(h => h.t <= t), after = HS.find(h => h.t >= t);
    const lr = ev('E32'), dRadar = hav([lr.lon, lr.lat], [s.lon, s.lat]) - V_MAX * (t - RADAR_END) / 3600;
    const gap = h => h ? Math.abs(rw - h.range) - V_MAX * Math.abs(t - h.t) / 3600 : -Infinity;
    const worst = Math.max(gap(before), gap(after), dRadar);
    if (!best || worst < best.d) best = { t, d: worst, kind: 'arcs', before: before && before.time, after: after && after.time };
    if (worst <= see) ok = true;
  }
  const hm = t => new Date(T0 + t * 1000).toISOString().slice(11, 16);
  if (ok) { r.verdict = 'possible'; r.why = best.kind === 'radar' ? `At ${hm(best.t)} UTC the radar track passes ${Math.round(best.d)} km from the witness, within ${see} km.` : `The satellite data allow the aircraft to be within ${see} km of the witness at about ${hm(best.t)} UTC (a necessary condition only).`; }
  else if (!best) { r.verdict = 'ruled out'; r.why = r.checks[0] ? `The reported time is ${r.checks[0]}.` : 'No time inside the flight.'; }
  else { r.verdict = 'ruled out'; r.why = best.kind === 'radar' ? `At the reported time the radar track is ${Math.round(best.d)} km away at the closest (${hm(best.t)} UTC), beyond ${see} km.` : `The satellite data keep the aircraft at least ${Math.round(best.d)} km away, ${Math.round(best.d - see)} km beyond seeing distance, at the reported time (closest at ${hm(best.t)} UTC).`;
    if (r.checks[0]) r.why += ` Part of the window is ${r.checks[0]}.`; }
  r.closest_km = best && best.kind === 'radar' ? Math.round(best.d) : null; if (best && best.kind === 'arcs') r.km_beyond_reach = Math.max(0, Math.round(best.d - see)); out.push(r);
  features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [s.lon, s.lat] }, properties: { layer: 'witness-sightings', kind: 'witness', verdict: r.verdict,
    what: `${s.witness}: ${r.verdict}`, observed: s.observed, place: s.place, local_time: s.local_time, time_utc: s.utc, result: r.why,
    position_basis: s.position_basis, official_response: s.official_response, conflicts: s.conflicts, method: 'derived',
    source: s.sources.map(x => `${x.title}${x.date ? ' (' + x.date + ')' : ''}`).join('; '), licence: 'CC BY 4.0' } });
}
fs.writeFileSync(path.join(ROOT, 'sources', 'witness-test.json'), JSON.stringify({ built: new Date().toISOString().slice(0, 10), script: 'src/witness.js', v_max_kmh: V_MAX, results: out }, null, 1) + '\n');
fs.writeFileSync(path.join(ROOT, 'layers', 'witness-sightings.geojson'), JSON.stringify({ type: 'FeatureCollection', features }) + '\n');
for (const r of out) console.log(r.verdict.padEnd(17), r.id.padEnd(24), r.why);
