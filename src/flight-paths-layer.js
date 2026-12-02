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
const turns = g.features.filter(f => f.properties.kind === 'best-path' && keep.has(f.properties.mode)).map(f => f.properties.turn_time_utc.slice(0, 5)).sort();
const turnTxt = turns[0] === turns.at(-1) ? turns[0] : `${turns[0]}-${turns.at(-1)}`;
const caveats = `Holds only if the aircraft flew one steady autopilot mode at constant speed and height from the turn (${turnTxt} UTC) to the end, with no other manoeuvre. Another manoeuvre or a slow-down before 19:41 allows paths ending near 33-34.5°S (the Independent Group\'s area). The 18:22 radar point is derived. Fuel check (sources/fuel-check.md, Boeing endurance data): the best LNAV route runs dry about 34 min before 00:17:30 and the best constant-track route about 15-20 min before; speeds that last until 00:17 (about 465-475 kt true airspeed) end near 35.8-36.8°S, also mostly inside the 2014-17 search. Wind and temperature are from the ERA5 reanalysis (hourly, 0.25°); with the coarser NCEP reanalysis the same fit ends 0.6-0.9° further south, so treat about ±1° as part of the uncertainty. 37.5-39°S was searched in 2014-17 (about a 5 % chance a wreck there was missed); only the south end, 39.5-40°S, was partly or not searched.`;
const WHY = 'Why this differs from "Remaining probability" (the yellow contours, further north): the routes answer "where did a steady autopilot flight end?", the remaining probability answers "where could it still be, after the searches?". The routes end where the 2014-17 search already looked, so that probability was largely removed. Either the plane is there and the search missed it (95 % detection, lower on steep seabed), or it did not fly steadily: a late turn, slow-down or height change before 19:41 moves the end north, towards 33-35°S, where the drift studies, the French satellite objects and the 2025-26 search point.';
const fmt = (la, lo) => `${Math.abs(la).toFixed(2)}°${la < 0 ? 'S' : 'N'} ${lo.toFixed(2)}°E`;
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
  q.source = 'src/flight-paths.js; sources/flight-paths.md. Inmarsat BTO/BFO (Ashton et al. 2015, J. Navigation 68), DSTG Bayesian Methods (2016), ERA5 reanalysis winds (Copernicus Climate Change Service; NCEP/NCAR Reanalysis 1 as a check), WMM2010';
  q.licence = 'CC BY 4.0';
  out.push({ type: 'Feature', geometry: f.geometry, properties: q });
}
// The northern alternative (src/flight-manoeuvre.js, owner 2026-12-01): the best route with one late second turn that
// ends north of 35°S. It fits worse (ERA5 winds: chi-square 9.1 vs 7.0; BIC +7.5 with the extra freedom counted), so it is dashed.
{ const M = path.join(R, 'data', 'flight-manoeuvre-draft.geojson');
  if (fs.existsSync(M)) {
    const all = JSON.parse(fs.readFileSync(M, 'utf8')).features, m = all.filter(f => f.properties.family === 'turn' && f.properties.mode === 'CMT');
    const steady = all.find(f => f.properties.kind === 'best-path' && f.properties.family === 'none');
    const line = m.find(f => f.properties.kind === 'best-north-path'), cross = m.find(f => f.properties.kind === 'arc7-crossing'), ev = m.find(f => f.properties.kind === 'event-point');
    if (!line || !cross || !ev) throw new Error('northern route missing in ' + M);
    const [lo, la] = cross.geometry.coordinates, chi = (+line.properties.chi2).toFixed(1), dbic = (+line.properties.delta_bic).toFixed(1), chi0 = (+steady.properties.chi2).toFixed(1);
    const P = JSON.parse(line.properties.params), dTurn = P.angle_after_deg - P.angle_deg, evT = P.event_utc.slice(0, 5);
    if (cross.properties.path !== 'best-north-path' || Math.abs(la) > 35) throw new Error('northern crossing not as expected');
    const base = { layer: 'flight-paths', mode: 'magnetic track with a late second turn', colour: '#a3e635', method: 'derived', caveats,
      reasoning: 'Tested because the drift evidence and the French satellite objects point north of the searched stretch. With one extra event, only a second turn late in the flight (about 20:41) reaches 30-33°S; any event before 19:41 cannot. Combined with our drift fit, most of the probability lands at 30-33°S, but satellite data and drift only meet in the tails of both.',
      source: 'src/flight-manoeuvre.js; sources/flight-manoeuvre.md (same data and model as the other routes, one extra event, BIC penalty)', licence: 'CC BY 4.0' };
    out.push({ type: 'Feature', geometry: line.geometry, properties: { ...base, kind: 'fp-north', what: 'Northern alternative: a late second turn',
      note: `Fits the satellite data worse than the steady routes (chi-square ${chi} for 15 measurements against ${chi0}; ${dbic} worse once the extra turn is counted). Ends at ${fmt(la, lo)}.` } });
    out.push({ type: 'Feature', geometry: ev.geometry, properties: { ...base, kind: 'fp-north-turn', what: 'Northern alternative: where the second turn happens', note: `A turn of about ${Math.round(Math.abs(dTurn))} degrees to the ${dTurn < 0 ? 'left' : 'right'}, at ${evT} UTC${evT === '20:41' ? ' (handshake 3)' : ''}. Not observed: the fit needs it to end north.` } });
    out.push({ type: 'Feature', geometry: cross.geometry, properties: { ...base, kind: 'fp-cross-north', what: 'Northern alternative: end of flight (00:19 UTC)', note: `${fmt(la, lo)}. Fits worse than the red and cyan routes.` } });
  }
}
// family paths first so the best paths and dots draw on top
out.sort((a, b) => ['fp-family', 'fp-north', 'fp-best', 'fp-arc', 'fp-north-turn', 'fp-cross', 'fp-cross-north'].indexOf(a.properties.kind) - ['fp-family', 'fp-north', 'fp-best', 'fp-arc', 'fp-north-turn', 'fp-cross', 'fp-cross-north'].indexOf(b.properties.kind));
fs.writeFileSync(R + 'layers/flight-paths.geojson', JSON.stringify({ type: 'FeatureCollection', features: out }) + '\n');
console.log(out.length, out.filter(f => f.properties.kind === 'fp-arc').map(f => f.properties.what).slice(0, 7));
