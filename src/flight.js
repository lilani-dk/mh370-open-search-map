// The flight: path, tracking callouts and the satellite handshake arcs, from sources/flight-events.json (48 sourced events,
// published positions and the BTO values; see sources/flight-events-notes.md). IGARI to 18:22 follows the radar track traced
// from DSTG Fig. 4.1 (sources/radar-traced.geojson, sources/radar-traced.md).
//   node src/flight.js   -> layers/flight-path.geojson, layers/flight-events.geojson, layers/handshake-arcs.geojson
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'layers');
const SRC = JSON.parse(fs.readFileSync(path.join(ROOT, 'sources', 'flight-events.json'), 'utf8'));
const ev = id => { const e = SRC.events.find(x => x.id === id); if (!e) throw new Error('no event ' + id); return e; };
const licence = 'CC BY 4.0';

// ---- satellite arcs (same model as src/seventh-arc.js) ----
const C = 299792.458, BIAS = -495679, G = [-2368.8, 4881.1, -3342.0], FT = 0.3048, rad = Math.PI / 180;
// JON Table 4: satellite ECEF position (km) and velocity (km/s) at key times (UTC, seconds after 7 Mar 00:00)
const T4 = [
  ['16:30:00', 18122.9, 38080.0, 828.5, 0.00216, -0.00107, 0.06390], ['16:45:00', 18124.8, 38079.0, 884.2, 0.00212, -0.00114, 0.05980],
  ['16:55:00', 18126.1, 38078.3, 919.2, 0.00209, -0.00118, 0.05693], ['17:05:00', 18127.3, 38077.6, 952.5, 0.00206, -0.00120, 0.05395],
  ['18:25:00', 18136.7, 38071.8, 1148.5, 0.00188, -0.00117, 0.02690], ['19:40:00', 18145.1, 38067.0, 1206.3, 0.00189, -0.00092, -0.00148],
  ['20:40:00', 18152.1, 38064.0, 1159.7, 0.00200, -0.00077, -0.02422], ['21:40:00', 18159.5, 38061.3, 1033.8, 0.00212, -0.00076, -0.04531],
  ['22:40:00', 18167.2, 38058.3, 837.2, 0.00211, -0.00096, -0.06331], ['24:10:00', 18177.5, 38051.7, 440.0, 0.00160, -0.00151, -0.08188],
  ['24:20:00', 18178.4, 38050.8, 390.5, 0.00150, -0.00158, -0.08321]];
const secs = t => { const [h, m, s] = t.split(':').map(Number); return h * 3600 + m * 60 + s; };
const utcSecs = iso => { const d = new Date(iso); return (d - Date.UTC(2014, 2, 7)) / 1000; };
function satAt(t) {   // propagate from the latest table row at or before t with its velocity
  let row = T4[0]; for (const r of T4) if (secs(r[0]) <= t) row = r;
  const dt = t - secs(row[0]); return [row[1] + row[4] * dt, row[2] + row[5] * dt, row[3] + row[6] * dt];
}
const A = 6378.137, E2 = 6.69437999014e-3;
const ecef = (lat, lon, h) => { const sl = Math.sin(lat * rad), N = A / Math.sqrt(1 - E2 * sl * sl); return [(N + h) * Math.cos(lat * rad) * Math.cos(lon * rad), (N + h) * Math.cos(lat * rad) * Math.sin(lon * rad), (N * (1 - E2) + h) * sl]; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const dest = ([lon, lat], brg, km) => { const d = km / 6371.0088, b = brg * rad, p1 = lat * rad, l1 = lon * rad;
  const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(b));
  return [(l1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2))) / rad, p2 / rad]; };
function arc(bto, t, ft) {
  const S = satAt(t), h = ft * FT / 1000, sub = [Math.atan2(S[1], S[0]) / rad, Math.atan2(S[2], Math.hypot(S[0], S[1])) / rad];
  const f = ([lon, lat]) => 2 * (dist(S, G) + dist(S, ecef(lat, lon, h))) / C * 1e6 + BIAS;
  const pts = [];
  for (let b = 0; b < 360; b += 0.1) {      // around the sub-satellite point, find the ground distance with the measured BTO
    let lo = 0, hi = 9500; if (f(dest(sub, b, hi)) < bto) continue;
    for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; f(dest(sub, b, m)) < bto ? lo = m : hi = m; }
    pts.push(dest(sub, b, (lo + hi) / 2).map(v => +v.toFixed(4)));
  }
  // keep the part inside the map region (0-190 E, 70 S-45 N), as continuous runs
  const inR = ([lo, la]) => lo >= 0 && lo <= 190 && la >= -70 && la <= 45, runs = []; let cur = [];
  for (const p of [...pts, pts[0]]) { if (inR(p)) cur.push(p); else if (cur.length) { runs.push(cur); cur = []; } }
  if (cur.length) runs.push(cur);
  return runs.filter(r => r.length > 1);
}
const HS = SRC.handshakes.filter(h => h.use_for_arc).sort((a, b) => a.arc - b.arc);
const arcs = HS.filter(h => h.arc <= 6).map(h => {
  const ft = 35000, runs = arc(h.bto_us, utcSecs(h.time_utc), ft);
  return { type: 'Feature', geometry: { type: 'MultiLineString', coordinates: runs }, properties: {
    layer: 'handshake-arcs', kind: 'handshake-arc', arc: h.arc, what: `Arc ${h.arc}: satellite handshake at ${h.time_utc.slice(11, 19)} UTC`,
    method: 'derived', bto_us: h.bto_us, altitude_ft: ft, time_utc: h.time_utc,
    inputs: `BTO ${h.bto_us.toLocaleString('en')} us (${h.table}), satellite position from JON Table 4 propagated to ${h.time_utc.slice(11, 19)}, aircraft assumed at 35,000 ft`,
    confidence: 'The aircraft was somewhere on this ring at this time; the ring itself is good to a few NM (BTO noise ~30-60 us). It says nothing about where on the ring',
    derived_from: ['JON Eq. 1, Tables 1, 3, 4, 6 (Ashton et al., J. Navigation 68, 2015, doi:10.1017/S037346331400068X)', 'bias -495,679 us'], licence } };
});

// ---- the path: published and derived points in time order, as segments by basis ----
// KLIA runway 32R (OurAirports runways.csv, public domain, fetched 1 Dec 2026): threshold 32R at the south-east end, the
// take-off runs north-west to the 14L end. MH370 was cleared for and departed runway 32R (SIR p.1-2).
const RWY32R = { thr: [101.722, 2.74739], end: [101.702003, 2.77828], source: 'OurAirports runways.csv (WMKK 14L/32R end coordinates, public domain)' };
// The first ACARS sample (16:41:43: 103 ft, 168 kt, i.e. just after lift-off) is printed as 2.667 N 101.715 E in SIR Table
// 1.9A, about 9 km south of runway 32R. sources/flight-events.json carries it corrected to 2.767 N (2026-12-03: a one-digit
// misprint, like "01.988" for 101.988 in the same table; 2.767 lies over the runway, 0.6 km from its centreline, and the
// raw ACARS downlink reads 2.767). It is not drawn: the runway line already passes it. Samples 5 and 6 are corrected the
// same way (102.434 -> 102.534, 102.713 -> 102.813: the printed points were 10 km off the straight track).
// IGARI to the last radar point (17:20:31-18:22:12): the military/civil radar track traced from DSTG (2016) Fig. 4.1
// (sources/radar-traced.geojson, sources/radar-traced.md). It starts at IGARI itself (the traced line passes 1.3 km from it)
// and ends at the 18:22:12 point E32 (the traced line ends 1.2 km from it), so both published/derived anchors stay.
const RADAR = JSON.parse(fs.readFileSync(path.join(ROOT, 'sources', 'radar-traced.geojson'), 'utf8')).features.find(f => f.properties.kind === 'radar-track');
const tIGARI = ev('E13').time_utc, E32 = ev('E32');
const traced = RADAR.geometry.coordinates.map(([lon, lat], i) => ({ lat, lon, time_utc: RADAR.properties.times_utc[i], label: 'radar track traced from DSTG Fig. 4.1' + (RADAR.properties.times_utc[i] ? ' (~' + RADAR.properties.times_utc[i].slice(11, 16) + ')' : ''), basis: 'traced: published figure' }));
traced.shift();   // the first traced vertex is the sample nearest IGARI: IGARI itself is used
traced[traced.length - 1] = { lat: E32.lat, lon: E32.lon, time_utc: E32.time_utc, label: 'Last military radar point, 10 nm after MEKAR (end of the traced line, 1.2 km away)', basis: 'traced: published figure' };
const P = [{ lat: RWY32R.thr[1], lon: RWY32R.thr[0], label: 'KLIA runway 32R, start of the take-off run', basis: 'derived: runway coordinates' },
  { lat: RWY32R.end[1], lon: RWY32R.end[0], label: 'KLIA runway 32R, end (lift-off before here)', basis: 'derived: runway coordinates' },
  ...SRC.path.filter(p => p.lat != null && p.time_utc !== '2014-03-07T16:41:43Z' && p.time_utc && p.time_utc <= tIGARI), ...traced];
const basisOf = p => /^official/.test(p.basis) ? 'published' : /^traced/.test(p.basis) ? 'traced' : 'approximate';
const segs = [];
for (let i = 1; i < P.length; i++) {
  const a = P[i - 1], b = P[i], official = basisOf(a) === 'published' && basisOf(b) === 'published';
  const last = segs[segs.length - 1], method = official ? 'published' : basisOf(b) === 'traced' && basisOf(a) !== 'approximate' ? 'traced' : 'approximate';
  if (last && last.properties.method === method) { last.geometry.coordinates.push([b.lon, b.lat]); last.properties.points.push(b.label); continue; }
  segs.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: [[a.lon, a.lat], [b.lon, b.lat]] }, properties: {
    layer: 'flight-path', kind: 'path', method, points: [a.label, b.label] } });
}
for (const s of segs) {
  const p = s.properties;
  if (p.kind === 'turn-window') continue;
  if (p.method === 'traced') {
    p.what = 'Flight path: radar track after IGARI (17:21 to 18:22 UTC), traced from a published figure';
    p.confidence = 'Traced from a published figure, not the radar data: the military/civil radar track as drawn in DSTG (2016) Fig. 4.1, georeferenced on 8 towns (1.2 km rms) and traced to about 2-3 km. Checks: it passes 1.3 km from IGARI, 0.2-0.3 km from two independent Butterworth radar readings near Penang (UGIB), 2 km from Pulau Perak and ends 1.2 km from the 18:22 point. Times along it are estimated from the DSTG speed curve (+-1-2 min); after 18:01:49 radar had a gap, so the last stretch to 18:22 is a straight line';
    p.source = 'sources/radar-traced.geojson (DSTG, Bayesian Methods in the Search for MH370, 2016, Fig. 4.1 and 4.2, CC BY-NC 4.0); 18:22 point: SIR MH370/01/2018 p.6';
    p.points = `IGARI 17:20:31; ${p.points.length - 2} traced vertices; last radar point 18:22:12`; p.licence = licence; continue;
  }
  p.what = p.method === 'published' ? 'Flight path: ACARS position reports every 5 minutes (16:46 to 17:06 UTC)' : 'Flight path: approximate, through published waypoints and described radar points';
  p.confidence = p.method === 'published' ? 'The positions are official (SIR Table 1.9A, p.113); lines between them are straight. The first sample (16:41:43) is left out: as printed it lies about 9 km south of the runway the aircraft had just left' :
    'From the runway to the 16:46 ACARS position, and from 17:06 to IGARI: radar tracked the aircraft, but Malaysia did not publish the positions. This line joins derived points (KLIA runway 32R, the 8.6 NM before IGARI point) and the AIP waypoint IGARI; the lines between them are straight';
  p.source = 'sources/flight-events.json: Safety Investigation Report MH370/01/2018 (2 July 2018), ATSB Operational Search (3 Oct 2017), AIP Malaysia ENR 3.3';
  p.points = p.points.join('; '); p.licence = licence;
}

// ---- callouts: events grouped by place, each with its leader-line offset (dx, dy in screen px) and priority ----
const arcRuns = n => arcs.find(a => a.properties.arc === n).geometry.coordinates.flat();
const nearestOn = (pts, [lon, lat]) => pts.reduce((b, p) => Math.hypot(p[0] - lon, p[1] - lat) < Math.hypot(b[0] - lon, b[1] - lat) ? p : b);
const arc7 = JSON.parse(fs.readFileSync(path.join(OUT, 'arc7.geojson'))).features.find(f => f.properties.layer === 'arc7-atsb-reference').geometry.coordinates;
const lastRadar = [ev('E32').lon, ev('E32').lat];
// The turn south (ATSB Flight Path Analysis Update, 8 Oct 2014, pp.4-5): still north-west at 18:25, approximately south by
// the 18:40 phone call. Where exactly is not known; drawn is the north-west track continued from the last radar point
// (heading 289.5 deg as on the traced last radar leg, DSTG Fig. 4.1-4.2; owner 2026-12-01: no kink at 18:22; ~500 kt) from 18:25 to 18:40, the stretch where it turned if heading and speed were kept until then.
const NM = 1.852, TURN_HDG = 289.5, KT = 500, minAfter = t => (secs(t) - secs('18:22:12')) / 60;
const turnStretch = [dest(lastRadar, TURN_HDG, KT * minAfter('18:25:27') / 60 * NM), dest(lastRadar, TURN_HDG, KT * minAfter('18:39:52') / 60 * NM)];
const turnMid = dest(lastRadar, TURN_HDG, KT * (minAfter('18:25:27') + minAfter('18:39:52')) / 2 / 60 * NM);
const abtok = SRC.path.find(p => /ABTOK/.test(p.label));
// markers between IGARI and 18:22 sit on the traced radar line: the point of the line nearest the old marker, with the
// time the line gives there (sources/radar-traced.geojson)
const radarLine = [{ lon: ev('E13').lon, lat: ev('E13').lat, time_utc: tIGARI }, ...traced];
function onTrack([lon, lat]) { const k = Math.cos(lat * rad); let best = null;
  for (let i = 1; i < radarLine.length; i++) { const a = radarLine[i - 1], b = radarLine[i], ax = (a.lon - lon) * k, ay = a.lat - lat, dx = (b.lon - a.lon) * k, dy = b.lat - a.lat;
    const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(ax + t * dx, ay + t * dy) * 111.2;
    if (!best || d < best.km) { const ta = utcSecs(a.time_utc), tb = utcSecs(b.time_utc), ts = ta + t * (tb - ta);
      best = { km: d, at: [a.lon + t * (b.lon - a.lon), a.lat + t * (b.lat - a.lat)], time: new Date(Date.UTC(2014, 2, 7) + ts * 1000).toISOString().slice(11, 16) }; } }
  return best; }
const moved = {};
for (const [id, p] of [['turnback', [abtok.lon, abtok.lat]], ['penang', [ev('E24').lon, ev('E24').lat]], ['perak', [ev('E28').lon, ev('E28').lat]]]) moved[id] = onTrack(p);
// The 18:25 log-on marker: where the drawn north-west line crosses arc 1 (the aircraft was on arc 1 then; the line is the
// continued last radar track), so the dot sits on both instead of on the arc point nearest the last radar contact
const logonAt = (() => { const ring = arcRuns(1); let best = null;
  for (let km = 0; km <= 250; km += 0.25) { const p = dest(lastRadar, TURN_HDG, km), q = nearestOn(ring, p), d = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (!best || d < best.d) best = { d, p }; }
  return best.p; })();
const CALL = [
  { id: 'takeoff', at: RWY32R.end, time: '16:42', title: 'Take-off from Kuala Lumpur', by: 'Air traffic control radar, ACARS', type: 'atc', ids: ['R01', 'R02', 'R03', 'R04', 'E01', 'E02', 'E03', 'R05', 'E04', 'R06', 'R07'], dx: -150, dy: 30, prio: 2 },
  { id: 'acars', at: [ev('E06').lon, ev('E06').lat], time: '17:07', title: 'Last ACARS report', by: 'ACARS via satellite', type: 'acars', ids: ['E05', 'E06', 'E07', 'E08', 'E09'], dx: 150, dy: 40, prio: 2 },
  { id: 'goodnight', at: [ev('E12').lon, ev('E12').lat], time: '17:19', title: '"Good night, Malaysian three seven zero"', by: 'Radio, Kuala Lumpur control', type: 'atc', ids: ['E10', 'E11', 'E12'], dx: 150, dy: -40, prio: 2 },
  { id: 'igari', at: [ev('E13').lon, ev('E13').lat], time: '17:21', title: 'Transponder lost near IGARI', by: 'Secondary radar stops; only primary radar sees it now', type: 'off', ids: ['E13', 'E14', 'E15', 'E16'], dx: 130, dy: -120, prio: 1 },
  { id: 'turnback', at: moved.turnback.at, time: '17:21-17:37', title: 'Turns back across the peninsula', by: 'Military and Kota Bharu primary radar', type: 'radar', ids: ['E17', 'E18', 'X01', 'E19', 'E20', 'E21'], dx: -90, dy: -120, prio: 2 },
  { id: 'penang', at: moved.penang.at, time: '17:52', title: 'Passes Penang; co-pilot\'s phone registers', by: 'Military radar, mobile network', type: 'phone', ids: ['E22', 'E23', 'E24', 'E25', 'X02', 'E26'], dx: -70, dy: 120, prio: 2 },
  { id: 'perak', at: moved.perak.at, time: '18:02', title: 'Near Pulau Perak; satellite link down', by: 'Military radar; ACARS messages go unanswered', type: 'off', ids: ['E27', 'E28', 'E29', 'E30', 'E31'], dx: -150, dy: 90, prio: 2 },
  { id: 'lastradar', at: lastRadar, time: '18:22', title: 'Last radar contact', by: 'Military primary radar', type: 'radar', ids: ['E32', 'E32A'], dx: -110, dy: -110, prio: 1 },
  { id: 'logon', at: logonAt, time: '18:25', title: 'Satellite unit logs on again (arc 1)', by: 'Inmarsat satellite', type: 'satcom', ids: ['E33', 'E34', 'E35'], dx: -170, dy: 50, prio: 2 },
  { id: 'turn', at: turnMid, time: '18:25-18:40', title: 'Turns south (somewhere here)', by: 'Satellite frequency: north-west at 18:25, south by the 18:40 phone call', type: 'satcom', ids: ['E36', 'E36T', 'E37', 'X03'], dx: -160, dy: -40, prio: 1 },
  { id: 'hourly', at: nearestOn(arcRuns(5), [93, -12]), time: '19:41-22:41', title: 'Hourly handshakes (arcs 2 to 5)', by: 'Inmarsat satellite: distance only, not position', type: 'satcom', ids: ['E38', 'E39', 'E40', 'E41', 'E42', 'E43'], dx: -170, dy: 0, prio: 2 },
  { id: 'final', at: nearestOn(arc7, [95.5, -31.5]), time: '00:19', title: 'Last transmission (arcs 6 and 7)', by: 'Inmarsat satellite: final log-on, probably fuel exhaustion', type: 'satcom', ids: ['E44', 'E45', 'E46', 'E47', 'E48'], dx: 150, dy: -60, prio: 1 },
];
segs.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: [lastRadar, ...turnStretch].map(c => c.map(v => +v.toFixed(4))) }, properties: {
  layer: 'flight-path', kind: 'turn-window', method: 'approximate', what: 'Where it turned south: between 18:25 and 18:40 UTC (approximate)',
  confidence: 'Satellite frequency analysis (ATSB, 8 Oct 2014): the aircraft had approximately kept its north-west track at 18:25 and was travelling approximately south at 18:40, assuming roughly constant altitude. The exact time and place of the turn are not known; this line continues the last traced radar heading (289.5 deg) at about 500 kt from 18:22 to 18:40, so the turn lies on or near its far part.',
  source: 'ATSB, MH370 - Flight Path Analysis Update, AE-2014-054, 8 October 2014, pp.4-5', points: '18:22 last radar; 18:25 log-on (still north-west); 18:40 phone call (south)', licence } });

// 18:22:12 refined by an independent analyst from Malaysian radar released to him in Dec 2026 (owner 2027-01-01: marker beside
// the official point, worded "released to an analyst", not "leaked"; only these published coordinates, never digitised figures)
segs.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [96.329, 6.583] }, properties: {
  layer: 'flight-path', kind: 'radar-fix-2026', method: 'analyst estimate', what: 'Last radar contact 18:22:12 UTC, refined (analyst estimate, 2026)',
  time: '18:22:12 UTC', place: '6.583 N 96.329 E (measured on the military radar screenshot: 6.572 N 96.324 E, then shifted onto airway N571)',
  official: 'No. Malaysian civil and military radar material released to an independent analyst in December 2026; he published a composite image with Malaysia\'s permission, not the data. About 1.1 NM from the official point (10 NM beyond MEKAR, the orange box). No comment from Malaysia, the ATSB or Ocean Infinity (checked 1 Jan 2027)',
  detail: 'The same analysis finds real radar detections between 18:02 and 18:22, a track rather than one blip, supporting the 2014 "Lido hotel" slide. It does not move the satellite arcs or the search area. Jeff Wise (podcast, 31 Dec 2026) calls the material leaked and argues for a route north from here; that is his own unverified claim',
  source: 'V. Iannello, MH370: New Evidence Validates the Lido Hotel Radar Image, 15 Dec 2026, Table 1; J. Wise, Deep Dive MH370 S2Ep69, 31 Dec 2026 (deepdivemh370.com)',
  picture_link: 'https://mh370.radiantphysics.com/2026/12/15/mh370-new-evidence-validates-the-lido-hotel-radar-image/', picture_label: 'Read the analysis and see the radar image',
  licence: 'Coordinates cited from the analyst\'s post' } });

// leader-line directions chosen so the boxes do not overlap at zoom 6: eastern events to the right (Gulf of Thailand),
// western ones up-left (Andaman Sea), Penang down (Strait of Malacca)
const AIM = { takeoff: [130, 70], acars: [150, 30], goodnight: [140, -20], igari: [110, -120], turnback: [-20, -150],
  penang: [-30, 168], perak: [-40, 76], lastradar: [70, -150], logon: [-140, 120], turn: [-150, -120] };
for (const c of CALL) if (AIM[c.id]) [c.dx, c.dy] = AIM[c.id];
const callouts = CALL.map(c => {
  const events = c.ids.map(ev).map(e => ({ time_utc: e.time_utc.slice(11, 19), time_myt: e.time_myt ? e.time_myt.slice(11, 16) : null, title: e.title, tracked_by: e.tracked_by, detail: e.detail, confidence: e.confidence, position_basis: e.position_basis, page: e.page, ...(e.audio ? { audio: e.audio, audio_s: e.audio_s } : {}) }));
  const anchorEvent = c.ids.map(ev).find(e => e.lat != null);
  return { type: 'Feature', geometry: { type: 'Point', coordinates: c.at.map(v => +v.toFixed(4)) }, properties: {
    layer: 'flight-events', kind: 'event', id: c.id, time: c.time, title: c.title, tracked_by: c.by, type: c.type, dx: c.dx, dy: c.dy, prio: c.prio,
    method: c.id === 'takeoff' ? 'approximate' : anchorEvent && !/^derived|approximate|NOT official/i.test(anchorEvent.position_basis) ? 'published' : 'approximate',
    position: c.id === 'takeoff' ? 'The end of KLIA runway 32R (' + RWY32R.source + '); the exact lift-off point is not published. The first ACARS sample (16:41:43, 103 ft) lies over the runway at 2.767 N 101.715 E (the report prints 2.667, a misprint 9 km south of the runway)'
      : anchorEvent ? anchorEvent.position_basis + (moved[c.id] ? `. The marker is moved ${moved[c.id].km.toFixed(1)} km onto the radar line traced from DSTG Fig. 4.1 (line time there ~${moved[c.id].time} UTC)` : '') : moved[c.id] ? `No position published: the marker is on the radar line traced from DSTG Fig. 4.1, nearest the ABTOK/KADAX/GOLUD waypoints the ATSB names (line time there ~${moved[c.id].time} UTC)` : c.id === 'logon' ? 'No position published: the marker is where the continued last radar track (heading 289.5, about 500 kt) crosses arc 1, about 47 km past the last radar contact. Approximate' : ['hourly', 'final'].includes(c.id) ? 'No position published: the marker is placed on the arc only to carry the label' : 'No position published: the marker is placed on the drawn path only to carry the label',
    events, sources: [...new Set(c.ids.map(ev).flatMap(e => e.source.split('; ')))], licence } };
});

const write = (f, features) => fs.writeFileSync(path.join(OUT, f), JSON.stringify({ type: 'FeatureCollection', features }) + '\n');
write('handshake-arcs.geojson', arcs); write('flight-path.geojson', segs); write('flight-events.geojson', callouts);
for (const a of arcs) console.log('arc', a.properties.arc, a.properties.time_utc.slice(11, 19), a.geometry.coordinates.map(r => r.length).join('+'), 'points; sat', satAt(utcSecs(a.properties.time_utc)).map(v => v.toFixed(1)).join(','));
console.log('path segments', segs.map(s => `${s.properties.method}:${s.geometry.coordinates.length}`).join(' '));
console.log('moved onto the traced radar line', Object.entries(moved).map(([k, m]) => `${k} ${m.km.toFixed(2)} km (~${m.time})`).join(', '));
console.log('callouts', callouts.map(c => `${c.properties.id}@${c.geometry.coordinates.join(',')}`).join(' '));
// check: arc 7 from this model at 00:19:29 vs layers/arc7 (same inputs except propagation instead of interpolation)
const a7 = arc(18400, utcSecs('2014-03-08T00:19:29Z'), 40000).flat(), p = nearestOn(a7, [93.7875, -34.2]);
const r = nearestOn(arc7, p); console.log('arc 7 check: this model vs layers/arc7.geojson', (Math.hypot(p[0] - r[0], (p[1] - r[1])) * 111.2 * 0.83).toFixed(2), 'km apart near 34 S');
// check: arc 1 should pass near the last radar point (the aircraft was 3 min past it at 18:25)
{ const t = utcSecs('2014-03-07T18:25:27Z'), S = satAt(t), b = 2 * (dist(S, G) + dist(S, ecef(lastRadar[1], lastRadar[0], 29500 * FT / 1000))) / C * 1e6 + BIAS;
  console.log('arc 1: the last radar point would give BTO', b.toFixed(0), 'us vs measured 12,520 (', (b - 12520).toFixed(0), 'us; the aircraft flew ~3 min = ~25 NM after it)'); }
