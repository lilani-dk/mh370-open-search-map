// The map layer of the flight path reconstruction: the two modes that fit (constant true track, LNAV great circle) from
// data/flight-paths-draft.geojson (written by src/flight-paths.js), with popup texts.
//   node src/flight-paths-layer.js   -> layers/flight-paths.geojson   (then node src/build-web.js)
'use strict';
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..') + '/';
const g = JSON.parse(fs.readFileSync(R + 'data/flight-paths-draft.geojson', 'utf8'));
const keep = new Set(['CTT', 'LNAV']);
const NAME = { CTT: 'constant true track', LNAV: 'LNAV great circle' };
const COLOUR = { CTT: '#d62728', LNAV: '#22d3ee' };   // cyan, not blue: blue disappears on the dark sea
const KIND = { 'best-path': 'fp-best', 'family-path': 'fp-family', 'arc-position': 'fp-arc', 'arc7-crossing': 'fp-cross' };
const ARCT = { 1: '18:25', 2: '19:41', 3: '20:41', 4: '21:41', 5: '22:41', 6: '00:11' };
const best = {}; for (const f of g.features) if (f.properties.kind === 'arc7-crossing') best[f.properties.mode] = f.properties;
const caveats = 'Holds only if the aircraft flew one steady autopilot mode at constant speed and height from the turn (18:34-18:35) to the end, with no other manoeuvre. Another manoeuvre or a slow-down before 19:41 allows paths ending near 33°S (the Independent Group\'s area). The 18:22 radar point is derived, wind is the coarse NCEP reanalysis, and no fuel check is made. 37.5-39°S was searched in 2014-17 (about a 5 % chance a wreck there was missed); only the south end, 39.5-40°S, was partly or not searched.';
const WHY = 'Why this differs from "Remaining probability" (the yellow contours, 3-4 degrees further north): the routes answer "where did a steady autopilot flight end?", the remaining probability answers "where could it still be, after the searches?". The routes end where the 2014-17 search already looked, so that probability was largely removed. Either the plane is there and the search missed it (95 % detection, lower on steep seabed), or it did not fly steadily: a late turn, slow-down or height change before 19:41 moves the end north, towards 33-35°S, where the drift studies, the French satellite objects and the 2025-26 search point.';
const fmt = (la, lo) => `${Math.abs(la).toFixed(2)}°S ${lo.toFixed(2)}°E`;
const out = [];
for (const f of g.features) {
  const p = f.properties; if (!keep.has(p.mode) || !KIND[p.kind]) continue;
  const b = best[p.mode], q = { layer: 'flight-paths', kind: KIND[p.kind], mode: NAME[p.mode], colour: COLOUR[p.mode], method: 'derived' };
  if (p.kind === 'best-path') { q.what = `Best-fitting path: ${NAME[p.mode]}`; q.note = `Mach ${(+(p.speed_mach ?? b.speed_mach ?? 0)).toFixed(3)}, turn south at ${p.turn_time_utc || ''} UTC, fit chi-square ${(+(p.chi2 ?? b.score_chi2)).toFixed(1)} for 15 measurements, weight ${Math.round(b.weight * 100)} % of the good fits. Crosses the 7th arc at ${fmt(b.lat, b.lon)} (95 % range ${Math.abs(b.lat_95[1]).toFixed(1)}-${Math.abs(b.lat_95[0]).toFixed(1)}°S).`; }
  if (p.kind === 'family-path') { q.what = `Another good-fitting path (${NAME[p.mode]})`; q.note = `Mach ${(+p.speed_mach).toFixed(3)}, turn at ${p.turn_time_utc} UTC, chi-square ${(+p.chi2).toFixed(1)}. One of the paths that fit the satellite data nearly as well as the best one.`; }
  if (p.kind === 'arc-position') { const a = p.arc; q.what = `Arc ${a}${ARCT[a] ? ' (' + ARCT[a] + ' UTC)' : ''}: where the ${NAME[p.mode]} path was`; const [lo, la] = f.geometry.coordinates; q.note = `${fmt(la, lo)}. Not a measured position: where the best ${NAME[p.mode]} path meets this arc.`; }
  if (p.kind === 'arc7-crossing') { q.what = `End of flight (00:19 UTC), ${NAME[p.mode]}`; q.note = `${fmt(b.lat, b.lon)}; 95 % range ${Math.abs(b.lat_95[1]).toFixed(1)}-${Math.abs(b.lat_95[0]).toFixed(1)}°S. Fit chi-square ${b.score_chi2.toFixed(1)}, weight ${Math.round(b.weight * 100)} %.`; }
  q.caveats = caveats;
  q.reasoning = WHY;
  q.source = 'src/flight-paths.js; sources/flight-paths.md. Inmarsat BTO/BFO (Ashton et al. 2015, J. Navigation 68), DSTG Bayesian Methods (2016), NCEP/NCAR Reanalysis 1 winds, WMM2010';
  q.licence = 'CC BY 4.0';
  out.push({ type: 'Feature', geometry: f.geometry, properties: q });
}
// family paths first so the best paths and dots draw on top
out.sort((a, b) => ['fp-family', 'fp-best', 'fp-arc', 'fp-cross'].indexOf(a.properties.kind) - ['fp-family', 'fp-best', 'fp-arc', 'fp-cross'].indexOf(b.properties.kind));
fs.writeFileSync(R + 'layers/flight-paths.geojson', JSON.stringify({ type: 'FeatureCollection', features: out }) + '\n');
console.log(out.length, out.filter(f => f.properties.kind === 'fp-arc').map(f => f.properties.what).slice(0, 7));
