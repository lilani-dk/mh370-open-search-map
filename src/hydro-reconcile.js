// Hydroacoustic reconciliation: every published candidate sound from 8 March 2014, put on one footing. For each arrival at
// HA01 (Cape Leeuwin) with a published bearing: where that bearing meets the 7th arc (sea level), how long sound takes from
// there to HA01, and so when the source must have happened. That source time is then compared with the end of the flight:
// the last transmission at 00:19:29-00:19:37 UTC and the end-of-flight physics (a steep descent ends within a few minutes; a
// glide carries the aircraft at most ~140 NM further in roughly 20-35 minutes). Uses published times and bearings only; no
// waveforms are needed or used.   node src/hydro-reconcile.js   -> sources/hydro-reconcile.json
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const rad = Math.PI / 180, R = 6371.0, NM = 1.852;

// --- 7th arc at sea level (same formula and published inputs as src/seventh-arc.js; extended north to 5 S here) ---
const C = 299792.458, BIAS = -495679, G = [-2368.8, 4881.1, -3342.0];
const S10 = [18177.5, 38051.7, 440.0], S20 = [18178.4, 38050.8, 390.5], fS = (9 * 60 + 29) / 600, SAT = S10.map((v, i) => v + (S20[i] - v) * fS);
const A = 6378.137, E2 = 6.69437999014e-3;
const ecef = (lat, lon, h) => { const sl = Math.sin(lat * rad), N = A / Math.sqrt(1 - E2 * sl * sl); return [(N + h) * Math.cos(lat * rad) * Math.cos(lon * rad), (N + h) * Math.cos(lat * rad) * Math.sin(lon * rad), (N * (1 - E2) + h) * sl]; };
const d3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const bto = (lat, lon, h = 0) => 2 * (d3(SAT, G) + d3(SAT, ecef(lat, lon, h))) / C * 1e6 + BIAS;
const BTO7 = 18400;

// --- spherical geometry ---
function dest(lat, lon, brg, km) { const d = km / R, b = brg * rad, p1 = lat * rad, l1 = lon * rad;
  const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(b));
  const l2 = l1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2)); return [p2 / rad, ((l2 / rad + 540) % 360) - 180]; }
function gc(a, b) { const p1 = a[0] * rad, p2 = b[0] * rad, dl = (b[1] - a[1]) * rad;
  return 2 * R * Math.asin(Math.sqrt(Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2)); }
function brgTo(a, b) { const p1 = a[0] * rad, p2 = b[0] * rad, dl = (b[1] - a[1]) * rad;
  return (Math.atan2(Math.sin(dl) * Math.cos(p2), Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl)) / rad + 360) % 360; }
// where a bearing from a station meets the 7th arc (first crossing within 6,000 km), or null
function crossArc(st, brg) { let prev = null;
  for (let km = 50; km <= 6000; km += 5) { const p = dest(st[0], st[1], brg, km), v = bto(p[0], p[1]) - BTO7;
    if (prev && Math.sign(v) !== Math.sign(prev.v)) { let lo = prev.km, hi = km; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2, q = dest(st[0], st[1], brg, m); if (Math.sign(bto(q[0], q[1]) - BTO7) === Math.sign(prev.v)) lo = m; else hi = m; }
      const q = dest(st[0], st[1], brg, lo); return { lat: +q[0].toFixed(2), lon: +q[1].toFixed(2), km: Math.round(lo) }; }
    prev = { km, v }; }
  return null; }

// --- stations (CTBTO IMS metadata via EarthScope FDSN; see sources/hydrophones.md) ---
const H01 = [-34.8929, 114.1539], H08S = [-7.6453, 72.4744];
const c = { lo: 1.475, mid: 1.485, hi: 1.495 };    // SOFAR group speed, km/s (Curtin 2014-30; as src/hydro-arc.js)
const T = s => { const [h, m, x] = s.split(':').map(Number); return h * 3600 + m * 60 + (x || 0); }, hms = s => { s = Math.round(s); const sg = s < 0 ? '-' : ''; s = Math.abs(s); return sg + [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(v => String(v).padStart(2, '0')).join(':'); };
const LAST = T('00:19:37');   // last BFO; the final descent was under way (ATSB 2017 p.101)
const EARLIEST = LAST + 30;   // earliest impact: at 00:19:37 the aircraft was still airborne, descending at 13,800-25,300 ft/min (ATSB 2017 p.101); 30 s is a generous minimum

// --- the catalogue (time = arrival at the station, UTC 8 March 2014) ---
const SRC = {
  stead: 'Stead, Los Alamos LA-UR-14-24972 (2014), H01 section: first arrivals ~00:51:57-00:52:00 (57.8-60 s after 00:51), DOA 246.9 deg with phase velocity fixed at 1.46 km/s; followed by an Antarctic ice arrival, DOA 190.5 deg',
  lanl: 'Fenimore, Kunkle, Stead, Los Alamos LA-UR-14-28179 (2014): back-projection onto the arc for an impact at 00:20:15; strongest cluster near 41 S 83 E (Stead\'s event), second near 40 S 85.5 E, third near 32 S 96 E; nothing in the then ATSB area until the 79th-80th ranked points',
  k17: 'Kadri et al., Sci. Rep. 7:13949 (2017): "only two remarkably weak signals": E1 301.4 +-0.4 deg, 01:34:40, 1900 +-200 km, source 01:11-01:16; E2 234.6 +-0.4 deg, 00:50:00, 1940 +-200 km, centred 43.487 S 94.469 E, source 00:25-00:31',
  k24: 'Kadri, Sci. Rep. 14:10102 (2024), Table 1: 22 arrivals at H01W from 00:36 UTC with bearings; text: "only a single signal of interest at a bearing of 306 deg", recorded "at 00:52 UTC" (text) / 00:54:30 (Table 1); R7 = 1586 km; extra time 17.02 +-0.65 min',
  curtin: 'Curtin (Duncan, Gavrilov, McCauley) report 2014-30 for ATSB (ATSB 2017 Appendix H): HA01 01:34:50, bearing 301.6 deg; Perth Canyon 01:33:44 (this map: 01:33:39); most probable source 5.93 S 77.22 E ~00:39; with Scott Reef (01:32:49) 2.11 N 69.31 E at 00:25:13, "likely ... of geological origin" (Appendix I)',
  anderson: 'E. Anderson via Iannello, 10 Mar 2026: event at 01:15:18 UTC, candidate 8.36 S 107.92 E, HA08 arrival 01:59:20',
};
const K24 = [['00:38:29', 261.24], ['00:39:02', 268.24], ['00:39:53', 256.77], ['00:40:34', 303.28], ['00:41:43', 309.96], ['00:42:02', 253.66], ['00:45:36', 311.98], ['00:47:04', 343.16],
  ['00:48:55', 291.13], ['00:49:41', 234.67], ['00:49:58', 260.41], ['00:51:50', 320.40], ['00:52:36', 329.51], ['00:52:36', 324.26], ['00:52:50', 274.84], ['00:53:31', 257.58],
  ['00:53:38', 315.46], ['00:54:30', 306.18], ['00:55:07', 314.15]];
const EV = [
  { id: 'stead-246.9', t: '00:51:58', brg: 246.9, sd: 2, src: 'stead', note: 'Weak; manual alignment; overlapped by an ice arrival. LANL back-projects it to ~41 S 83 E for an impact at 00:20:15.' },
  { id: 'k17-E2', t: '00:50:00', brg: 234.6, sd: 0.4, src: 'k17', note: 'Kadri 2017 places it at ~43.5 S 94.5 E, 1,940 km out, source 00:25-00:31: south of the arc\'s end.' },
  { id: 'k17-E1', t: '01:34:40', brg: 301.4, sd: 0.4, src: 'k17', note: 'Same arrival as Curtin\'s 01:34:50 (301.6 deg).' },
  { id: 'curtin-301.6', t: '01:34:50', brg: 301.6, sd: 0.5, src: 'curtin', note: 'Also at Perth Canyon 01:33:44 and Scott Reef 01:32:49; triangulated far NW, off every arc.' },
  ...K24.map(([t, b]) => ({ id: 'k24-' + t.replace(/:/g, '') + '-' + Math.round(b), t, brg: b, sd: 0.4, src: 'k24', note: b === 306.18 ? 'Kadri\'s "only signal of interest" (text says 00:52 UTC).' : '' })),
];

// glide geometry: a source r km beyond the arc along the bearing (r < 0 = towards HA01). Max reach 140 NM (ATSB 2015 outer
// bound; Ulich et al. 2020). Mean ground speed of an unpowered descent 150-420 kt from 00:19:37.
const REACH = 140 * NM, V = { lo: 150 * NM / 3600, hi: 420 * NM / 3600 };   // km/s
function judge(arr, d) {
  // Find any (r, v, c) with impact time ti = LAST + |r|/v (v in V, or ti in LAST..LAST+180 s for a dive within 15 NM)
  // and arrival = ti + (d + r)/c. Report the r range that works and the implied impact time.
  const ok = [];
  for (let r = -REACH; r <= REACH; r += 2) for (const cc of [c.lo, c.mid, c.hi]) {
    const ti = arr - (d + r) / cc; if (ti < EARLIEST) continue;   // before the earliest possible impact
    const dt = ti - LAST, a = Math.abs(r);
    const dive = a <= 15 * NM && dt <= 240, glide = dt >= a / V.hi && dt <= a / V.lo + 120 && dt <= 40 * 60;
    if (dive || glide) ok.push({ r, ti, dive });
  }
  if (!ok.length) return { fits: 'no' };
  const rs = ok.map(o => o.r), ts = ok.map(o => o.ti);
  return { fits: ok.some(o => o.dive) ? 'dive-or-glide' : 'glide only', r_nm: [Math.round(Math.min(...rs) / NM), Math.round(Math.max(...rs) / NM)], impact_utc: [hms(Math.min(...ts)), hms(Math.max(...ts))] };
}

const rows = [];
for (const e of EV) {
  const arr = T(e.t), x = crossArc(H01, e.brg), xs = [crossArc(H01, e.brg - e.sd), crossArc(H01, e.brg + e.sd)];
  const row = { id: e.id, source: e.src, station: 'HA01', arrival_utc: e.t, bearing: e.brg, note: e.note };
  if (!x) { row.arc = null; row.verdict = 'bearing never meets the 7th arc'; rows.push(row); continue; }
  const src = [arr - x.km / c.hi, arr - x.km / c.lo];
  const cNeed = [x.km / (arr - EARLIEST), x.km / (arr - (LAST + 240))].map(v => +v.toFixed(3));
  Object.assign(row, { c_needed_for_impact_on_arc_0020_0024_km_s: [cNeed[1], cNeed[0]], arc: { lat: x.lat, lon: x.lon, km_from_HA01: x.km, lat_range: xs.filter(Boolean).map(p => p.lat) },
    source_time_if_on_arc: [hms(src[0]), hms(src[1])], minutes_after_00_19_37: [+((src[0] - LAST) / 60).toFixed(1), +((src[1] - LAST) / 60).toFixed(1)] });
  const j = judge(arr, x.km); row.fit = j;
  row.verdict = j.fits === 'no' ? ((src[1] < EARLIEST) ? 'too early: the sound left the arc before the end of the flight' : 'too late: even a 140 NM glide cannot use up the extra time')
    : j.fits === 'dive-or-glide' ? 'fits an impact near the arc' : `fits only a glide ${j.r_nm[0]}..${j.r_nm[1]} NM from the arc`;
  rows.push(row);
}

// Anderson's HA08 arrival from his candidate site
const AND = [-8.36, 107.92], dA = gc(AND, H08S), tA = T('01:59:20');
const anderson = { id: 'anderson-java', site: AND, ha08_arrival: '01:59:20', km_to_HA08S: Math.round(dA), bearing_from_HA08S: +brgTo(H08S, AND).toFixed(1),
  source_time_from_HA08: [hms(tA - dA / c.lo), hms(tA - dA / c.hi)], claimed_event: '01:15:18',
  minutes_after_last_transmission: +((T('01:15:18') - LAST) / 60).toFixed(1),
  arc_check: { bto_us_at_site_sea_level: Math.round(bto(AND[0], AND[1])), bto_7th_arc: BTO7, note: 'BTO at the site vs the 7th arc: a difference of ~70 us is ~10 km' },
  verdict: 'The HA08 arrival time fits a source at the Java site at ~01:15, so the two numbers are consistent with each other. But 01:15:18 is 56 minutes after the last transmission, when the BFOs show the aircraft already in a steep descent; no impact can happen that late. Anderson links it to something other than the first impact, so it is not an impact time and cannot be tested against the arc in this way. See sources/arc-likelihood.md for the route-fit misfit of a Java end.' };

// chance check: how often would a random arrival (time uniform over Kadri's Table 1 window 00:36-00:56, bearing uniform over
// the bearings that meet the arc) pass the same test? If often, a "fit" says little.
const chance = (() => { let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  let n = 0, fitN = 0, glideN = 0, diveN = 0; const tab = new Map();
  for (let i = 0; i < 3000; i++) { const b = 236 + rnd() * (345 - 236), t = T('00:36:00') + rnd() * 1200, kb = Math.round(b * 2) / 2;
    let x = tab.get(kb); if (x === undefined) { x = crossArc(H01, kb); tab.set(kb, x); } if (!x) continue; n++;
    const j = judge(t, x.km); if (j.fits !== 'no') { fitN++; if (j.fits === 'dive-or-glide') diveN++; else glideN++; } }
  return { draws_meeting_arc: n, share_fit_any: +(fitN / n).toFixed(2), share_fit_dive: +(diveN / n).toFixed(2), share_fit_glide_only: +(glideN / n).toFixed(2) }; })();
console.log('chance', JSON.stringify(chance));
// summary: which candidates survive
const fit = rows.filter(r => r.fit && r.fit.fits !== 'no');
const out = { built: new Date().toISOString().slice(0, 10), script: 'src/hydro-reconcile.js', sources: SRC,
  assumptions: { HA01: H01, HA08S: H08S, sound_speed_km_s: c, last_bfo_utc: '00:19:37', earliest_impact_utc: '00:20:07', glide_reach_nm: 140, glide_ground_speed_kt: [150, 420], dive: 'within 15 NM of the arc and within 4 min of 00:19:37', arc: '7th arc at sea level, BTO 18,400 us' },
  lanl_backprojection: { impact_assumed: '00:20:15', clusters: [{ rank: 1, near: [-41, 83], note: 'Stead\'s event' }, { rank: 2, near: [-40, 85.5] }, { rank: 3, near: [-32, 96] }], caveat: 'The strongest cluster also back-projects more strongly to two places off the arc (LA-UR-14-28179 Fig. 6), "due to the lack of coherency at the hydrophones".' },
  chance_check: chance, events: rows, anderson, n_events: rows.length, n_fit: fit.length };
fs.writeFileSync(path.join(ROOT, 'sources', 'hydro-reconcile.json'), JSON.stringify(out, null, 1) + '\n');
for (const r of rows) console.log(r.id.padEnd(22), r.arrival_utc, String(r.bearing).padEnd(7), r.arc ? `c* ${r.c_needed_for_impact_on_arc_0020_0024_km_s} ${r.arc.lat},${r.arc.lon} ${r.arc.km_from_HA01}km src ${r.source_time_if_on_arc.join('-')} (+${r.minutes_after_00_19_37.join('..')} min)` : '-', '|', r.verdict);
console.log(JSON.stringify(anderson));
