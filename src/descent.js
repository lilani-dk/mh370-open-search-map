// What if: the descent after 00:19 (owner's question 2026-12-04). The last two satellite frequencies (BFO 182 Hz at 00:19:29,
// -2 Hz at 00:19:37) say the aircraft was descending fast and faster. Here: the vertical speed each one implies on the main
// routes (src/flight-paths.js, red CTT and cyan LNAV), the downward acceleration between them, and where a dive that goes on
// like that would hit the sea, for a range of heights at 00:19:29 and speeds over the ground. Also the First Principles
// Review's 15 NM (ATSB, December 2016: Boeing's no-pilot simulations ended within 15 NM of the 7th arc). A glide after a
// recovered dive is the separate layer "If it was glided" (src/glide-band.js).
//   node src/descent.js   -> sources/descent.json, layers/descent.geojson (the "What if" layer, off by default)
'use strict';
const fs = require('fs'), path = require('path');
const F = require('./flight-paths.js');
const ROOT = path.join(__dirname, '..');
F.init();
const FT = 0.3048, KT = 0.514444, NM = 1.852, G = 9.80665;
const T1 = F.secs('24:19:29'), T2 = T1 + 8, BFO1 = 182, BFO2 = -2, BIAS = 150;   // SIR / JON Table 1
const H0 = [20000, 35000], GS = [300, 500];   // height at 00:19:29 (ft) and ground speed in the dive (kt): ranges, not known
const ROUTES = [['CTT', '#d62728', 'red route (constant true track)'], ['LNAV', '#22b8cf', 'cyan route (great circle)']];
const fp = JSON.parse(fs.readFileSync(path.join(ROOT, 'sources', 'flight-paths.json'), 'utf8'));

// vertical speed (m/s, negative down) that makes the predicted BFO match, at a given height and ground speed
function vsFor(t, meas, e, ft, gsKt) { let lo = -200, hi = 50; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; (F.bfoParts(t, e.lat, e.lon, ft * FT / 1000, e.track_deg, gsKt * KT, m).sum + BIAS > meas) ? (hi = m) : (lo = m); } return (lo + hi) / 2; }
// seconds from 00:19:29 to the sea: v0 for 8 s with acceleration a, then either a kept (fast) or vertical speed held (slow)
// (the fast dive is capped at 30,000 ft/min, about 300 knots straight down: an airliner does not go on speeding up for ever)
const VMAX = -30000 * FT / 60;
function toSea(h0ft, v1, a, keepAccel) {
  let h = h0ft * FT, t = 0;
  while (h > 0 && t < 900) { const v = Math.max(VMAX, t <= 8 || keepAccel ? v1 + a * (t + 0.05) : v1 + a * 8); h += v * 0.1; t += 0.1; }
  return t;
}
const circle = (lon, lat, km, n = 72) => { const ring = []; for (let i = 0; i <= n; i++) { const [x, y] = F.step(lon, lat, i * 360 / n, km); ring.push([+x.toFixed(4), +y.toFixed(4)]); } return ring; };

const out = { about: 'The descent after 00:19 from the last two BFOs, on the main routes. A thought experiment for the owner (2026-12-04), not a search area.', bfo: { '00:19:29': BFO1, '00:19:37': BFO2, bias_hz: BIAS },
  assumptions: { height_at_001929_ft: H0, dive_ground_speed_kt: GS, fast: 'the downward acceleration goes on to the sea, capped at 30,000 ft/min', slow: 'the vertical speed of 00:19:37 is held to the sea' }, routes: [] };
const feats = [];
for (const [mode, col, name] of ROUTES) {
  const e = fp.main[mode].end_00_19_29, mid = { ft: 30000, gs: e.ground_speed_kt };
  const v1 = vsFor(T1, BFO1, e, mid.ft, mid.gs), v2 = vsFor(T2, BFO2, e, mid.ft, mid.gs), a = (v2 - v1) / 8;
  // the range over heights and speeds (the BFO answer barely moves with them; recomputed per case anyway)
  let dMin = Infinity, dMax = 0, tMin = Infinity, tMax = 0;
  for (const h of [H0[0], 25000, 30000, H0[1]]) for (const gs of [GS[0], 400, GS[1]]) for (const keep of [true, false]) {
    const w1 = vsFor(T1, BFO1, e, h, gs), w2 = vsFor(T2, BFO2, e, h, gs), t = toSea(h, w1, (w2 - w1) / 8, keep), d = gs * KT * t / 1000;
    dMin = Math.min(dMin, d); dMax = Math.max(dMax, d); tMin = Math.min(tMin, t); tMax = Math.max(tMax, t);
  }
  const r = { mode, route: name, at_001929: { lat: e.lat, lon: e.lon, track_deg: e.track_deg }, vs_001929_ftmin: Math.round(v1 / FT * 60), vs_001937_ftmin: Math.round(v2 / FT * 60), accel_g: +(a / G).toFixed(2),
    to_sea_s: [Math.round(tMin), Math.round(tMax)], to_sea_km: [+dMin.toFixed(1), +dMax.toFixed(1)], to_sea_nm: [+(dMin / NM).toFixed(1), +(dMax / NM).toFixed(1)] };
  out.routes.push(r);
  console.log(`${mode}: ${r.vs_001929_ftmin} -> ${r.vs_001937_ftmin} ft/min (${r.accel_g} g); sea after ${r.to_sea_s.join('-')} s, ${r.to_sea_nm.join('-')} NM on`);
  const SRC = 'My calculation (src/descent.js) from the last two BFOs (Inmarsat, as published in the SIR and by Ashton et al. 2015) on my main routes; the 15 NM: ATSB First Principles Review, December 2016';
  const base = { layer: 'descent', colour: col, route: name, method: 'derived', source: SRC, licence: 'CC BY 4.0', dive_vs_ms: +v1.toFixed(2), dive_accel_ms2: +a.toFixed(3) };   // for the side view in the popup
  const p0 = [e.lon, e.lat], pA = F.step(e.lon, e.lat, e.track_deg, dMin), pB = F.step(e.lon, e.lat, e.track_deg, dMax);
  const rate = `The last two frequencies say it was going down at about ${Math.abs(r.vs_001929_ftmin).toLocaleString('en')} ft/min at 00:19:29 and ${Math.abs(r.vs_001937_ftmin).toLocaleString('en')} ft/min 8 seconds later, speeding up downwards at about ${Math.abs(r.accel_g)} g (ATSB: 2,900-15,200, then 13,800-25,300 ft/min).`;
  feats.push({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [circle(e.lon, e.lat, 15 * NM)] }, properties: { ...base, kind: 'ds-15',
    what: `Within 15 NM of the last log-on (${name})`, note: `Boeing's simulations with nobody flying, as the ATSB's First Principles Review (December 2016) reports them, ended within 15 NM of the 7th arc. The ring is 15 NM around where this route meets the 7th arc at 00:19:29. If someone pulled out of the dive and glided, it could be much further: see "If it was glided".` } });
  feats.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: [p0, pB].map(q => [+q[0].toFixed(4), +q[1].toFixed(4)]) }, properties: { ...base, kind: 'ds-line',
    what: `The dive, straight on (${name})`, note: `${rate} A dive that goes on like that reaches the sea ${r.to_sea_s[0]}-${r.to_sea_s[1]} seconds after 00:19:29, ${r.to_sea_nm[0]}-${r.to_sea_nm[1]} NM further on if it kept its heading (from 20,000-35,000 ft, 300-500 knots over the ground). In a spiral it would end closer.` } });
  feats.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: [pA, pB].map(q => [+q[0].toFixed(4), +q[1].toFixed(4)]) }, properties: { ...base, kind: 'ds-sea',
    what: `Where the dive would reach the sea (${name})`, note: `${r.to_sea_nm[0]}-${r.to_sea_nm[1]} NM on from the 7th arc, ${r.to_sea_s[0]}-${r.to_sea_s[1]} seconds after 00:19:29, if it kept its heading. ${rate}` } });
  feats.push({ type: 'Feature', geometry: { type: 'Point', coordinates: p0 }, properties: { ...base, kind: 'ds-arc',
    what: `00:19:29 UTC: last log-on (${name})`, note: `${Math.abs(e.lat)}°S, ${e.lon}°E, heading ${e.track_deg}°. ${rate}` } });
}
fs.writeFileSync(path.join(ROOT, 'sources', 'descent.json'), JSON.stringify(out, null, 1) + '\n');
fs.writeFileSync(path.join(ROOT, 'layers', 'descent.geojson'), JSON.stringify({ type: 'FeatureCollection', features: feats }) + '\n');
console.log(`descent: ${feats.length} features`);
