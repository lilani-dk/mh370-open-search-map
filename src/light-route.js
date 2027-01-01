// What if the satellite light was MH370? (owner 2027-01-01, from GitHub issue #2). Ulich & Bodin (Dec 2026) put forward a
// light in the Suomi NPP VIIRS Day/Night Band at 18:55:37 UTC on 7 March 2014 as the aircraft. This is a thought
// experiment, not our claim: from that light, fly one constant true track (a rhumb line, "CTT") with a ground speed that
// changes linearly in time, and fit the two speeds to our own handshake arcs 2-6 (layers/handshake-arcs.geojson, 35,000 ft)
// and the 7th arc (layers/arc7.geojson, ATSB reference, 40,000 ft). Timing rings (BTO) only: no frequencies (BFO), wind or
// fuel, as in the issue. The layer also shows the authors' ~90 km square (corners never published) and checks all of it
// against the 2014-17 sonar coverage and the SE-strip leads of sources/combined.md.
//   node src/light-route.js   -> sources/light-route.json, layers/light-route.geojson (the "What if" layer, off by default)
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const J = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const R = 6371.0088, NM = 1.852, KT = NM / 3600, rad = Math.PI / 180, deg = 180 / Math.PI;

const LIGHT = { lat: 5.35385, lon: 94.21238, t: '18:55:37' };        // altitude-corrected (FL380), Ulich & Bodin
const LIGHT_SEA = { lat: 5.36855, lon: 94.12915 };                   // as seen at sea level
const RADAR_1822 = { lat: 6.583, lon: 96.329 };                      // refined 18:22:12 point (Iannello, 15 Dec 2026)
const TRACKS = [184, 185, 186, 187, 188], DRAW = [186, 187];
const ISSUE2 = { 184: [17.9, -36.40, 91.10], 185: [12.1, -36.93, 90.26], 186: [8.2, -37.45, 89.40], 187: [10.2, -37.94, 88.51], 188: [16.8, -38.43, 87.60] };
const SQUARE = { lat: -37.4, lon: 89.5, km: 90 };
const LEADS = { 3: [-38.70, 88.94], 5: [-38.18, 89.82], 6: [-38.96, 88.46] };   // sources/combined.md, lead table

const secs = s => { const [h, m, x] = s.split(':').map(Number); return (h < 12 ? h + 24 : h) * 3600 + m * 60 + x; };
const t0 = secs(LIGHT.t);

// rhumb line on the sphere: start point, true course, distance in km -> [lon, lat]
function rhumb(lat, lon, crs, dKm) {
  const d = dKm / R, p1 = lat * rad, th = crs * rad, p2 = p1 + d * Math.cos(th);
  const dPsi = Math.log(Math.tan(Math.PI / 4 + p2 / 2) / Math.tan(Math.PI / 4 + p1 / 2));
  const q = Math.abs(dPsi) > 1e-12 ? (p2 - p1) / dPsi : Math.cos(p1);
  return [lon + d * Math.sin(th) / q * deg, p2 * deg];
}
const gc = (a, b) => { const [l1, p1] = a.map(v => v * rad), [l2, p2] = b.map(v => v * rad);
  return 2 * R * Math.asin(Math.sqrt(Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin((l2 - l1) / 2) ** 2)); };
const bearing = (a, b) => { const [l1, p1] = a.map(v => v * rad), [l2, p2] = b.map(v => v * rad);
  return (Math.atan2(Math.sin(l2 - l1) * Math.cos(p2), Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(l2 - l1)) * deg + 360) % 360; };

// distance from a point to a polyline, km (local flat projection around the point; fine at the few-km scale used here)
function toLine(pt, lines) {
  const k = Math.cos(pt[1] * rad), P = ([x, y]) => [(x - pt[0]) * k * rad * R, (y - pt[1]) * rad * R];
  let best = Infinity, sign = 0;
  for (const L of lines) for (let i = 1; i < L.length; i++) {
    const a = P(L[i - 1]), b = P(L[i]), dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
    const u = Math.max(0, Math.min(1, l2 ? -(a[0] * dx + a[1] * dy) / l2 : 0)), x = a[0] + u * dx, y = a[1] + u * dy, d = Math.hypot(x, y);
    if (d < best) { best = d; sign = Math.sign(dx * (-a[1]) - dy * (-a[0])); }
  }
  return { d: best, sign };
}

const HS = J('layers/handshake-arcs.geojson').features;
const A7 = J('layers/arc7.geojson').features.find(f => f.properties.layer === 'arc7-atsb-reference');
const ARCS = [2, 3, 4, 5, 6].map(n => { const f = HS.find(x => x.properties.arc === n); return { n, t: secs(f.properties.time_utc.slice(11, 19)), lines: f.geometry.coordinates }; })
  .concat([{ n: 7, t: secs('00:19:29'), lines: [A7.geometry.coordinates] }]);
const T7 = ARCS[5].t, DT = T7 - t0;

// position at time t for track crs, ground speed v0 (kt) at the light changing linearly to v1 at 00:19:29
const dist = (v0, v1, t) => { const s = t - t0; return (v0 * s + (v1 - v0) * s * s / (2 * DT)) * KT; };
const at = (crs, v0, v1, t) => rhumb(LIGHT.lat, LIGHT.lon, crs, dist(v0, v1, t));
const rms = (crs, v0, v1) => Math.sqrt(ARCS.reduce((a, A) => a + toLine(at(crs, v0, v1, A.t), A.lines).d ** 2, 0) / ARCS.length);

function nm(f, x0, st, it = 400) {   // Nelder-Mead, as in src/late-turn.js
  let s = [x0, ...st.map((d, i) => x0.map((v, j) => v + (i === j ? d : 0)))].map(x => ({ x, f: f(x) }));
  for (let k = 0; k < it; k++) {
    s.sort((a, b) => a.f - b.f); const n = x0.length, c = x0.map((_, j) => s.slice(0, n).reduce((a, q) => a + q.x[j], 0) / n), w = s[n];
    if (Math.abs(s[n].f - s[0].f) < 1e-7 && k > 40) break;
    const pt = a => c.map((v, j) => v + a * (w.x[j] - v)), r = pt(-1), fr = f(r);
    if (fr < s[0].f) { const e = pt(-2), fe = f(e); s[n] = fe < fr ? { x: e, f: fe } : { x: r, f: fr }; }
    else if (fr < s[n - 1].f) s[n] = { x: r, f: fr };
    else { const q = pt(0.5), fq = f(q); if (fq < w.f) s[n] = { x: q, f: fq }; else s = s.map((p, i) => i ? { x: p.x.map((v, j) => s[0].x[j] + 0.5 * (v - s[0].x[j])) } : p).map(p => ({ ...p, f: f(p.x) })); }
  }
  s.sort((a, b) => a.f - b.f); return s[0];
}

// where the route meets the 7th arc: walk along it and find where the signed distance to the arc changes sign
function crossing(crs, v0, v1) {
  const line = [A7.geometry.coordinates], f = d => { const p = rhumb(LIGHT.lat, LIGHT.lon, crs, d), q = toLine(p, line); return q.sign * q.d; };
  const dEnd = dist(v0, v1, T7); let a = dEnd - 300, b = dEnd + 300, fa = f(a);
  for (let d = a + 5; d <= b; d += 5) { const fd = f(d); if (Math.sign(fd) !== Math.sign(fa)) { b = d; break; } a = d; fa = fd; }
  for (let i = 0; i < 60; i++) { const m = (a + b) / 2, fm = f(m); if (Math.sign(fm) === Math.sign(fa)) { a = m; fa = fm; } else b = m; }
  return rhumb(LIGHT.lat, LIGHT.lon, crs, (a + b) / 2);
}

// 2014-17 sonar coverage (deep tow, AUV and SAS together)
const COV = J('layers/atsb-2014-2017-all-coverage.geojson').features[0].geometry.coordinates;
const inRing = (p, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j];
  if ((yi > p[1]) !== (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi) c = !c; } return c; };
const covered = p => COV.some(poly => inRing(p, poly[0]) && !poly.slice(1).some(h => inRing(p, h)));
const disc = (c, rKm, n = 24) => { const out = []; for (let i = 0; i < n; i++) for (let k = 1; k <= 6; k++) { const b = 360 * i / n, d = rKm * k / 6, p1 = c[1] * rad, dd = d / R, th = b * rad;
  const p2 = Math.asin(Math.sin(p1) * Math.cos(dd) + Math.cos(p1) * Math.sin(dd) * Math.cos(th)); out.push([c[0] + Math.atan2(Math.sin(th) * Math.sin(dd) * Math.cos(p1), Math.cos(dd) - Math.sin(p1) * Math.sin(p2)) * deg, p2 * deg]); } return out; };
const share = pts => pts.filter(covered).length / pts.length;
// how far past the crossing, straight on, the coverage runs without a break (0.5 NM steps)
const runOn = (c, crs) => { for (let d = 0; d <= 200 * NM; d += NM / 2) if (!covered(rhumb(c[1], c[0], crs, d))) return d / NM; return 200; };

// ---- fit every track ----
const fits = TRACKS.map(crs => {
  let best = null;
  for (const a of [420, 470, 520, 570]) for (const b of [400, 450, 500]) { const r = nm(x => rms(crs, x[0], x[1]), [a, b], [20, 20]); if (!best || r.f < best.f) best = r; }
  // the point drawn is where the fitted route is at 00:19:29 (as in issue #2); the strict arc crossing is kept for reference
  const [v0, v1] = best.x, cr = crossing(crs, v0, v1), end = at(crs, v0, v1, T7), ref = ISSUE2[crs];
  return { track_deg: crs, rms_km: +best.f.toFixed(1), kt_start: Math.round(v0), kt_end: Math.round(v1),
    end_0019: { lat: +end[1].toFixed(2), lon: +end[0].toFixed(2), from_arc7_km: +toLine(end, [A7.geometry.coordinates]).d.toFixed(1) },
    arc7_crossing: { lat: +cr[1].toFixed(2), lon: +cr[0].toFixed(2) },
    issue2: { rms_km: ref[0], lat: ref[1], lon: ref[2], apart_km: +gc(end, [ref[2], ref[1]]).toFixed(1) },
    arc_misses_km: ARCS.map(A => ({ arc: A.n, km: +toLine(at(crs, v0, v1, A.t), A.lines).d.toFixed(1) })),
    track: (() => { const pts = []; for (let t = t0; t <= T7; t += 120) pts.push(at(crs, v0, v1, t)); pts.push(end); return pts.map(p => [+p[0].toFixed(3), +p[1].toFixed(3)]); })(),
    c: end };
});
for (const f of fits) {
  const d = f.c, edges = []; for (let b = -20; b <= 20; b += 2) edges.push(runOn(d, f.track_deg + b));
  f.coverage = { at_end: covered(d), disc_15nm: +share(disc(d, 15 * NM)).toFixed(3), straight_on_nm: +runOn(d, f.track_deg).toFixed(1), edge_within_20deg_nm: [+Math.min(...edges).toFixed(0), +Math.max(...edges).toFixed(0)] };
  f.leads = Object.entries(LEADS).map(([n, [la, lo]]) => ({ lead: +n, nm: +(gc(d, [lo, la]) / NM).toFixed(0), bearing_deg: Math.round(bearing(d, [lo, la])), covered: covered([lo, la]) }));
  console.log(`${f.track_deg}°  RMS ${f.rms_km} km (issue #2 ${f.issue2.rms_km})  ${f.kt_start}->${f.kt_end} kt  at 00:19:29 ${-f.end_0019.lat}S ${f.end_0019.lon}E, ${f.end_0019.from_arc7_km} km off the arc (issue #2 ${-f.issue2.lat}S ${f.issue2.lon}E, ${f.issue2.apart_km} km apart; strict arc crossing ${-f.arc7_crossing.lat}S ${f.arc7_crossing.lon}E)  covered ${f.coverage.at_end}, 15 NM disc ${Math.round(f.coverage.disc_15nm * 100)}%, straight on ${f.coverage.straight_on_nm} NM, edge over ±20° ${f.coverage.edge_within_20deg_nm.join('-')} NM  leads ${f.leads.map(l => '#' + l.lead + ' ' + l.nm + ' NM ' + l.bearing_deg + '°' + (l.covered ? ' (covered!)' : '')).join(', ')}`);
}

// ---- the authors' square: centre and size only were published ----
const half = SQUARE.km / 2, dLat = half / (R * rad), dLon = half / (R * rad * Math.cos(SQUARE.lat * rad));
const sq = [[SQUARE.lon - dLon, SQUARE.lat - dLat], [SQUARE.lon + dLon, SQUARE.lat - dLat], [SQUARE.lon + dLon, SQUARE.lat + dLat], [SQUARE.lon - dLon, SQUARE.lat + dLat]];
const sqPts = []; for (let i = 0; i <= 60; i++) for (let j = 0; j <= 60; j++) sqPts.push([sq[0][0] + (sq[1][0] - sq[0][0]) * i / 60, sq[0][1] + (sq[2][1] - sq[0][1]) * j / 60]);
const sqCov = share(sqPts);
const radarToLight = gc([RADAR_1822.lon, RADAR_1822.lat], [LIGHT.lon, LIGHT.lat]) / NM, radarMin = (t0 - secs('18:22:12')) / 60;
console.log(`square ${SQUARE.km} km at ${-SQUARE.lat}S ${SQUARE.lon}E: ${(sqCov * 100).toFixed(1)}% inside the 2014-17 coverage (grid of ${sqPts.length} points)`);
console.log(`18:22:12 radar point to the light: ${radarToLight.toFixed(0)} NM in ${radarMin.toFixed(1)} min = ${(radarToLight / radarMin * 60).toFixed(0)} kt`);

const out = { about: 'What if the Ulich & Bodin satellite light (VIIRS DNB, 18:55:37 UTC) was MH370: constant true track from the light, ground speed linear in time, fitted to our handshake arcs 2-6 and the ATSB 7th arc (BTO only, as in GitHub issue #2). A thought experiment on an analyst claim, not our estimate.',
  light: { ...LIGHT, sea_level: LIGHT_SEA }, radar_1822_to_light: { nm: +radarToLight.toFixed(0), minutes: +radarMin.toFixed(1), kt: Math.round(radarToLight / radarMin * 60) },
  square: { ...SQUARE, corners: 'not published; drawn from the stated centre and size', share_in_2014_17_coverage: +sqCov.toFixed(3) },
  fits: fits.map(f => ({ ...f, track: undefined, c: undefined })) };
fs.writeFileSync(path.join(ROOT, 'sources', 'light-route.json'), JSON.stringify(out, null, 1) + '\n');

// ---- the layer ----
const C = { 186: '#fcc419', 187: '#ff922b' }, LIGHTC = '#fff3bf';
const CLAIM = 'Analyst claim, not official and not our estimate.';
const CAVEAT = 'Caveat (GitHub issue #6, a contributor\'s own test): a Boeing 777 seen side-on, as a southbound MH370 would have been, was detected by VIIRS about 1 time in 5 (34 of 168 passes), and 14% over sea (18 of 127). The authors\' "7 of 7" detections were all seen from behind or ahead. Pinho\'s audit puts the chance of a light this close to a compatible route by coincidence at 12.6%.';
const SRC = 'Light: B. Ulich & F. Bodin (hay.works/case/mh370, 17 Dec 2026), hosted by V. Iannello (Radiant Physics, 13 Dec 2026). Route method: GitHub issue #2 (Nekoo1107), recomputed with src/light-route.js from this map\'s arcs';
const base = { layer: 'light-route', licence: 'CC BY 4.0 (our computation); light position cited from the authors' };
const feats = [];
for (const f of fits.filter(x => DRAW.includes(x.track_deg))) {
  const covTxt = `At 00:19 it reaches ${-f.end_0019.lat}°S ${f.end_0019.lon}°E, ${f.end_0019.from_arc7_km} km from the 7th arc, on seabed the 2014-17 sonar search already covered (${Math.round(f.coverage.disc_15nm * 100)}% of a 15 NM circle around it). Straight on, the coverage runs on for about ${Math.round(f.coverage.straight_on_nm)} NM.`;
  feats.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: f.track }, properties: { ...base, kind: 'sl-path', colour: C[f.track_deg], method: 'derived',
    what: `If the light was MH370: ${f.track_deg}° true from the light`,
    note: `${CLAIM} One constant true track (${f.track_deg}°) from the light at 18:55:37 UTC, ground speed ${f.kt_start} kt at the light changing steadily to ${f.kt_end} kt at 00:19, fitted to the satellite timing rings 2 to 7 only (no frequencies, wind or fuel). It misses the rings by ${f.rms_km} km RMS (GitHub issue #2: ${f.issue2.rms_km} km). ${covTxt}`,
    caveats: CAVEAT, source: SRC } });
  feats.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [f.end_0019.lon, f.end_0019.lat] }, properties: { ...base, kind: 'sl-cross', colour: C[f.track_deg], method: 'derived',
    what: `${f.track_deg}° route from the light: at the 7th arc, 00:19 UTC`,
    position_at_0019: `${-f.end_0019.lat}°S ${f.end_0019.lon}°E, ${f.end_0019.from_arc7_km} km from the 7th arc (GitHub issue #2: ${-f.issue2.lat}°S ${f.issue2.lon}°E, ${f.issue2.apart_km} km apart)`,
    covered_by: `2014-17 sonar search: ${Math.round(f.coverage.disc_15nm * 100)}% of a 15 NM circle around this point. Straight on, coverage continues about ${Math.round(f.coverage.straight_on_nm)} NM; within 20° either side its edge is ${f.coverage.edge_within_20deg_nm.join(' to ')} NM away`,
    note: `${CLAIM} If the aircraft came down here the 2014-17 sonar should have seen it. Only a long glide past the searched edge leaves unsearched ground on this route, and that ground meets our own SE-strip leads (sources/combined.md): ${f.leads.map(l => `#${l.lead} ${l.nm} NM away, bearing ${l.bearing_deg}°`).join('; ')}, all outside the searched area (GitHub issue #2). Those leads come from our combined model for other reasons; the light adds no evidence for them by itself.`,
    caveats: CAVEAT, source: SRC } });
}
feats.push({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [[...sq, sq[0]]] }, properties: { ...base, kind: 'sl-square', colour: '#fab005', method: 'approximate',
  what: 'Ulich & Bodin\'s proposed search square (approximate)',
  size: `About ${SQUARE.km} x ${SQUARE.km} km, centred about ${-SQUARE.lat}°S ${SQUARE.lon}°E`,
  position_basis: 'Approximate, drawn from the stated centre and size: the authors have not published its corners',
  covered_by: `2014-17 sonar search: ${(sqCov * 100).toFixed(0)}% of this drawn square lies inside this map's coverage outline (deep tow, AUV and SAS together). MH370 Map estimates about 99% side-scan coverage for the authors' square; V. Iannello says the endpoint conflicts with that null result`,
  note: `${CLAIM} The authors recommend this square from their route through the light. On 28 Dec 2026 they dropped their glide circle, and Ulich ranked 34.2°S (his Zone 1) ahead of 37.4°S.`,
  caveats: CAVEAT, source: 'B. Ulich & F. Bodin, hay.works/case/mh370 (17 and 28 Dec 2026); V. Iannello, Radiant Physics (13 and 15 Dec 2026); MH370 Map (29 Dec 2026)',
  picture_link: 'https://hay.works/case/mh370', picture_label: 'Read the authors\' case' } });
feats.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [LIGHT.lon, LIGHT.lat] }, properties: { ...base, kind: 'sl-light', colour: LIGHTC, method: 'analyst estimate',
  what: 'Satellite light proposed as MH370 (Suomi NPP, 18:55:37 UTC)',
  time: '7 March 2014, 18:55:37 UTC',
  place: `${LIGHT.lat}°N ${LIGHT.lon}°E, corrected for an aircraft at FL380 (as seen at sea level: ${LIGHT_SEA.lat}°N ${LIGHT_SEA.lon}°E)`,
  detection: 'One bright pixel in the VIIRS Day/Night Band of the Suomi NPP weather satellite, about 11 sigma above the background (about 0.7 nW/cm²/sr), which the authors match to a 777\'s tail-logo lights',
  official: `No. ${CLAIM} The authors call it a hypothesis supported by circumstantial evidence and do not rule out a passing ship. No comment from Malaysia, the ATSB or Ocean Infinity`,
  note: `The 18:22:12 refined radar point is ${Math.round(radarToLight)} NM away, ${radarMin.toFixed(0)} minutes earlier (about ${Math.round(radarToLight / radarMin * 60)} kt in a straight line, far below cruise speed), so no line is drawn between them: the authors' route between the two is not a straight leg. The dashed lines are constant true tracks of 186° and 187° from the light, fitted to the satellite timing rings (method of GitHub issue #2, recomputed here).`,
  caveats: CAVEAT,
  source: 'B. Ulich & F. Bodin, hay.works/case/mh370; V. Iannello, Was MH370 detected by an Earth observation satellite?, Radiant Physics, 13 Dec 2026; R. Pinho, open audit (github.com/rpinho/mh370); GitHub issues #2 and #6 (Nekoo1107)',
  picture_link: 'https://mh370.radiantphysics.com/2026/12/13/was-mh370-detected-by-an-earth-observation-satellite/', picture_label: 'Read the analysis and see the satellite image' } });
fs.writeFileSync(path.join(ROOT, 'layers', 'light-route.geojson'), JSON.stringify({ type: 'FeatureCollection', features: feats }) + '\n');
console.log(`light-route: ${feats.length} features`);
