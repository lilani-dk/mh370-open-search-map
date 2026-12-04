// What if the aircraft went north? (owner's question 2026-12-04). The satellite frequency data (BFO) is what says "south";
// here it is ignored on purpose and only the timing data (BTO, the arcs) is fitted. Same steady autopilot paths as
// src/flight-paths.js (one turn after 18:25, then constant speed and one of the DSTG modes), but the new track is allowed to
// point anywhere from west through north to east. No wind (ERA5 here covers the southern Indian Ocean only), FL350.
//   node src/north-paths.js           -> sources/north-paths.json, layers/north-paths.geojson (the "what if" layer, off by default)
//   node src/north-paths.js --south   -> adds the same fit pointing south to sources/north-paths.json, for comparison (run after)
'use strict';
const fs = require('fs'), path = require('path');
const F = require('./flight-paths.js');
const ROOT = path.join(__dirname, '..');
const { simulate, score, MEAS, TEND, hhmm, secs, bto } = F;
F.init();   // WMM declination for the magnetic modes (and R1 wind, unused here)
const OPT = { wind: false, ft: 35000, bias: 150, bfoSd: 1e9 };   // bfoSd huge = BFO carries no weight
const T_LO = secs('18:25:30'), T_HI = secs('19:30:00');           // the turn: any time before arc 2 (the 18:40 BFO is ignored)
const MODES = ['LNAV', 'CTT', 'CMT', 'CMH'];
// --south: the same timing-only fit with the track pointing south (150-215 deg), the fair comparison
const SOUTH = process.argv.includes('--south'), TH = SOUTH ? [150, 215] : [280, 430];

const chiOf = (mode, x) => { const p = { mode, v1: x[0], tTurn: x[1], theta: x[2], speed: x[3] };
  if (x[0] < 380 || x[0] > 540 || x[1] < T_LO || x[1] > T_HI || x[3] < 330 || x[3] > 540) return 1e9;
  try { return score(p, OPT).chiBto; } catch { return 1e9; } };
function nm(f, x0, st, it = 400) {
  let s = [x0, ...st.map((d, i) => x0.map((v, j) => v + (i === j ? d : 0)))].map(x => ({ x, f: f(x) }));
  for (let k = 0; k < it; k++) {
    s.sort((a, b) => a.f - b.f); const n = x0.length, c = x0.map((_, j) => s.slice(0, n).reduce((a, q) => a + q.x[j], 0) / n), w = s[n];
    const pt = a => c.map((v, j) => v + a * (w.x[j] - v)), r = pt(-1), fr = f(r);
    if (fr < s[0].f) { const e = pt(-2), fe = f(e); s[n] = fe < fr ? { x: e, f: fe } : { x: r, f: fr }; }
    else if (fr < s[n - 1].f) s[n] = { x: r, f: fr };
    else { const q = pt(0.5), fq = f(q); if (fq < w.f) s[n] = { x: q, f: fq }; else s = s.map((p, i) => i ? { x: p.x.map((v, j) => s[0].x[j] + 0.5 * (v - s[0].x[j])), f: 0 } : p).map((p, i) => i ? { ...p, f: f(p.x) } : p); }
  }
  s.sort((a, b) => a.f - b.f); return s[0];
}
const out = { about: 'Paths that fit only the satellite TIMING (BTO) if the aircraft turned north after 18:25. The frequency data (BFO), which rules these out, is ignored on purpose. No wind, FL350, one turn, then a steady autopilot mode. A thought experiment for the owner (2026-12-04), not a result.', fits: [] };
const geo = [];
for (const mode of MODES) {
  // coarse grid over the turn time, the new track (290..420 = WNW through N to ENE) and the speed, pre-turn speed 470 kt
  const cand = [];
  for (let tt = T_LO; tt <= T_HI; tt += 300) for (let th = TH[0]; th <= TH[1]; th += 5) for (let sp = 350; sp <= 520; sp += 20) cand.push({ x: [470, tt, th, sp], f: chiOf(mode, [470, tt, th, sp]) });
  cand.sort((a, b) => a.f - b.f);
  // refine the best few distinct starts
  const best = [];
  for (const c of cand.slice(0, 40)) { const r = nm(x => chiOf(mode, x), c.x, [20, 300, 5, 20]); if (!best.some(b => Math.abs(b.x[2] - r.x[2]) < 6 && Math.abs(b.x[1] - r.x[1]) < 600)) best.push(r); if (best.length >= 3) break; }
  for (const b of best) {
    const p = { mode, v1: b.x[0], tTurn: b.x[1], theta: ((b.x[2] % 360) + 360) % 360, speed: b.x[3] }, sc = score(p, OPT), sim = simulate(p, OPT, true);
    const rows = sc.res.filter(r => r.bto_meas).map(r => ({ t: r.time_utc, lat: +r.lat.toFixed(2), lon: +r.lon.toFixed(2), bto_res_us: Math.round(r.bto_res), ...(r.bfo_res != null ? { bfo_res_hz: Math.round(r.bfo_res) } : {}) }));   // BFO not fitted, shown to see how far off
    const fit = { mode, turn_utc: hhmm(p.tTurn), track_deg: +p.theta.toFixed(1), speed_kt: Math.round(p.speed), pre_turn_kt: Math.round(p.v1), chi_bto: +sc.chiBto.toFixed(2), n_bto: MEAS.filter(m => m.use_bto).length,
      end_0019: { lat: +sc.end.lat.toFixed(2), lon: +sc.end.lon.toFixed(2) }, at_arcs: rows };
    out.fits.push(fit);
    geo.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: sim.track.map(q => [+q[0].toFixed(3), +q[1].toFixed(3)]) }, properties: { ...fit, at_arcs: undefined } });
    console.log(`${mode.padEnd(4)} turn ${fit.turn_utc} track ${fit.track_deg} speed ${fit.speed_kt} kt  chi2(BTO) ${fit.chi_bto}  end ${fit.end_0019.lat}, ${fit.end_0019.lon}`);
  }
}
// the southern main result for comparison (same BTO-only chi-square)
out.fits.sort((a, b) => a.chi_bto - b.chi_bto);
if (SOUTH) { const j = JSON.parse(fs.readFileSync(path.join(ROOT, 'sources', 'north-paths.json'), 'utf8')); j.south_reference = out.fits.slice(0, 4); fs.writeFileSync(path.join(ROOT, 'sources', 'north-paths.json'), JSON.stringify(j, null, 1) + '\n'); return; }
const OUTF = path.join(ROOT, 'sources', 'north-paths.json');
if (fs.existsSync(OUTF)) { const old = JSON.parse(fs.readFileSync(OUTF, 'utf8')); if (old.south_reference) out.south_reference = old.south_reference; }   // keep the --south run
fs.writeFileSync(OUTF, JSON.stringify(out, null, 1) + '\n');
// the layer (off by default): every fit as a dashed line, the best one bolder; where the best one meets arcs 2-7
const COL = '#e64980', SRC = 'My fit (src/north-paths.js) of the satellite timing (BTO) only, to Inmarsat data as published by the ATSB / DSTG';
const WHY = 'A thought experiment, not a result: the frequency data (BFO), ignored here on purpose, is far off on this route; no radar on the way reported an aircraft; and the debris washed up around the western Indian Ocean.';
const south = out.south_reference && out.south_reference[0], feats = [], top = out.fits[0];
for (const g of geo.sort((a, b) => b.properties.chi_bto - a.properties.chi_bto)) {
  const p = g.properties, isBest = p.chi_bto === top.chi_bto && p.turn_utc === top.turn_utc;
  feats.push({ type: 'Feature', geometry: g.geometry, properties: { layer: 'north-paths', kind: 'np-path', best: isBest, colour: COL,
    what: `If it went north: ${p.mode}, turn at ${p.turn_utc} UTC, track ${p.track_deg}°, ${p.speed_kt} kt${isBest ? ' (best fit)' : ''}`,
    note: `Fits the arcs' timing with chi-square ${p.chi_bto} on ${p.n_bto} timings${south ? ` (the southern route, same method and settings: ${south.chi_bto})` : ''}. Ends at ${p.end_0019.lat}°N, ${p.end_0019.lon}°E at 00:19 UTC. ${WHY}`,
    method: 'derived', source: SRC, licence: 'CC BY 4.0' } });
}
for (const r of top.at_arcs.filter(r => r.t >= '19' || r.t < '18')) feats.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [r.lon, r.lat] }, properties: { layer: 'north-paths', kind: 'np-arc', colour: COL,
  what: `If it went north: the ${r.t} UTC handshake`, note: `${r.lat}°N, ${r.lon}°E on the best northern fit. Timing off by ${r.bto_res_us} µs (the data's own scatter is about 29 µs)${r.bfo_res_hz != null && r.t !== '00:19:29' ? `; frequency off by ${r.bfo_res_hz} Hz (the southern route: under 8 Hz)` : ''}.`,
  method: 'derived', source: SRC, licence: 'CC BY 4.0' } });
fs.writeFileSync(path.join(ROOT, 'layers', 'north-paths.geojson'), JSON.stringify({ type: 'FeatureCollection', features: feats }) + '\n');
console.log(`north-paths: ${feats.length} features`);
