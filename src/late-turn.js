// What if the turn south came later? (owner's question 2026-12-04). The main fit (src/flight-paths.js) lets the aircraft
// turn south between 18:25:30 and 18:39:53, because the 18:40 phone-call frequency (BFO) already says "southbound". Here
// that one frequency is set aside and the turn is held at a later time (18:40 to 19:40, every 10 minutes): the aircraft
// keeps flying north-west along N571 at its fitted speed until then, turns once, and flies one steady autopilot mode
// (LNAV, CTT, CMT, CMH) to the end. Everything else is fitted as in the main fit: all other timings (BTO) and
// frequencies (BFO), ERA5 wind and temperature, FL350, BFO bias 150 Hz, BFO sd 7 Hz.
//   node src/late-turn.js   -> sources/late-turn.json, layers/late-turn.geojson (the "What if" layer, off by default)
'use strict';
const fs = require('fs'), path = require('path');
const F = require('./flight-paths.js');
const ROOT = path.join(__dirname, '..');
const { simulate, score, MEAS, hhmm, secs } = F;
const OPT = { wind: true, ft: 35000, bias: 150, bfoSd: 7 };
const MODES = ['LNAV', 'CTT', 'CMT', 'CMH'];
const TURNS = ['18:35', '18:40', '18:50', '19:00', '19:10', '19:20', '19:30', '19:40'];   // 18:35: the main fit's window, for reference
const CALL = MEAS.find(m => m.time_utc === '18:39:58');

function nm(f, x0, st, it = 300) {
  let s = [x0, ...st.map((d, i) => x0.map((v, j) => v + (i === j ? d : 0)))].map(x => ({ x, f: f(x) }));
  for (let k = 0; k < it; k++) {
    s.sort((a, b) => a.f - b.f); const n = x0.length, c = x0.map((_, j) => s.slice(0, n).reduce((a, q) => a + q.x[j], 0) / n), w = s[n];
    if (Math.abs(s[n].f - s[0].f) < 1e-4 && k > 40) break;
    const pt = a => c.map((v, j) => v + a * (w.x[j] - v)), r = pt(-1), fr = f(r);
    if (fr < s[0].f) { const e = pt(-2), fe = f(e); s[n] = fe < fr ? { x: e, f: fe } : { x: r, f: fr }; }
    else if (fr < s[n - 1].f) s[n] = { x: r, f: fr };
    else { const q = pt(0.5), fq = f(q); if (fq < w.f) s[n] = { x: q, f: fq }; else s = s.map((p, i) => i ? { x: p.x.map((v, j) => s[0].x[j] + 0.5 * (v - s[0].x[j])), f: 0 } : p).map((p, i) => i ? { ...p, f: f(p.x) } : p); }
  }
  s.sort((a, b) => a.f - b.f); return s[0];
}

(async () => {
  F.init();
  const E = await require('./era5.js').load(); F.setWind(E.wx);
  CALL.use_bfo = false;   // the what-if: the 18:40 frequency is not used
  const fits = [];
  for (const T of TURNS) {
    const tTurn = secs(T + ':00');
    let best = null;
    for (const mode of MODES) {
      const P = x => ({ mode, v1: x[0], tTurn, theta: x[1], speed: x[2] });
      const f = x => { if (x[0] < 380 || x[0] > 540 || x[2] < 0.6 || x[2] > 0.9) return 1e9; try { return score(P(x), OPT).chi; } catch { return 1e9; } };
      const cand = [];
      for (const v1 of [440, 480, 520]) for (let th = 140; th <= 240; th += 5) for (const M of [0.72, 0.78, 0.84]) cand.push({ x: [v1, th, M], f: f([v1, th, M]) });
      cand.sort((a, b) => a.f - b.f);
      for (const c of cand.slice(0, 3)) { const r = nm(f, nm(f, c.x, [20, 5, 0.03]).x, [5, 1, 0.01]); if (!best || r.f < best.f) best = { ...r, mode, P }; }
    }
    const p = best.P(best.x), sc = score(p, OPT), sim = simulate(p, OPT, true);
    const call = sc.res.find(r => r.time_utc === hhmm(CALL.t));
    const fit = { turn_utc: T, mode: best.mode, track_deg: +(((p.theta % 360) + 360) % 360).toFixed(1), mach: +p.speed.toFixed(3), pre_turn_kt: Math.round(p.v1),
      chi2: +sc.chi.toFixed(2), chi2_bto: +sc.chiBto.toFixed(2), chi2_bfo: +sc.chiBfo.toFixed(2), n: sc.n,
      bfo_1840_res_hz: call && call.bfo_res != null ? Math.round(call.bfo_res) : null,
      turn_at: { lat: +sim.track.find(q => q[2] >= tTurn)[1].toFixed(2), lon: +sim.track.find(q => q[2] >= tTurn)[0].toFixed(2) },
      end_0019: { lat: +sc.end.lat.toFixed(2), lon: +sc.end.lon.toFixed(2) },
      at_arcs: sc.res.filter(r => r.bto_meas || r.bfo_meas).map(r => ({ t: r.time_utc, lat: +r.lat.toFixed(2), lon: +r.lon.toFixed(2), bto_res_us: r.bto_res != null ? Math.round(r.bto_res) : undefined, bfo_res_hz: r.bfo_res != null ? Math.round(r.bfo_res) : undefined })),
      track: sim.track.map(q => [+q[0].toFixed(3), +q[1].toFixed(3)]) };
    fits.push(fit);
    console.log(`turn ${T}  ${fit.mode.padEnd(4)} track ${fit.track_deg}  M${fit.mach}  chi2 ${fit.chi2} (BTO ${fit.chi2_bto}, BFO ${fit.chi2_bfo}, n ${fit.n})  18:40 BFO off ${fit.bfo_1840_res_hz} Hz  turn at ${fit.turn_at.lat},${fit.turn_at.lon}  end ${fit.end_0019.lat}, ${fit.end_0019.lon}`);
  }
  const out = { about: 'What if the turn south came later than the 18:40 phone call? The turn is held at each time, the 18:40 frequency is not used, everything else is fitted as in src/flight-paths.js (BTO + BFO, ERA5, FL350). 18:35 is the main fit\'s window, for reference. A thought experiment for the owner (2026-12-04).', settings: OPT, fits: fits.map(f => ({ ...f, track: undefined })) };
  fs.writeFileSync(path.join(ROOT, 'sources', 'late-turn.json'), JSON.stringify(out, null, 1) + '\n');
  // the layer: one line per turn time (colour from early to late), the turn point, and where each one crosses the 7th arc
  const ref = fits[0], COLS = ['#adb5bd', '#ffd43b', '#fcc419', '#ff922b', '#fd7e14', '#f76707', '#e8590c', '#d9480f'];
  const SRC = 'My fit (src/late-turn.js) on the same model as src/flight-paths.js; Inmarsat data as published by the ATSB / DSTG; ERA5 winds (Copernicus)';
  const feats = [];
  fits.forEach((f, i) => {
    const isRef = i === 0, c = COLS[i], d = (f.chi2 - ref.chi2).toFixed(1);
    const base = { layer: 'late-turn', colour: c, turn_utc: f.turn_utc, method: 'derived', source: SRC, licence: 'CC BY 4.0' };
    const fitTxt = isRef ? `The main fit's turn window (before the 18:40 call), with the 18:40 frequency also left out, for comparison: chi-square ${f.chi2} on ${f.n} values.`
      : `Chi-square ${f.chi2} on ${f.n} values, ${d >= 0 ? d + ' worse' : -d + ' better'} than turning at 18:35 with the same settings. The 18:40 phone-call frequency, not used here, is off by ${f.bfo_1840_res_hz} Hz on this route.`;
    feats.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: f.track }, properties: { ...base, kind: 'lt-path', ref: isRef,
      what: isRef ? 'Turning south at 18:35 UTC (the main fit, for comparison)' : `If it turned south at ${f.turn_utc} UTC`,
      note: `Continues north-west along N571 at ${f.pre_turn_kt} kt to ${f.turn_at.lat}°N, ${f.turn_at.lon}°E, then ${f.mode} at ${f.track_deg}°, Mach ${f.mach}. At 00:19 UTC: ${Math.abs(f.end_0019.lat)}°S, ${f.end_0019.lon}°E${f.chi2_bto > 100 ? ', off the 7th arc: this route cannot meet the satellite timings' : ', on the 7th arc'}. ${fitTxt}` } });
    feats.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [f.end_0019.lon, f.end_0019.lat] }, properties: { ...base, kind: 'lt-end', ref: isRef,
      what: `${isRef ? 'Turn at 18:35' : 'Turn at ' + f.turn_utc}: end of flight, 00:19 UTC`, note: `${Math.abs(f.end_0019.lat)}°S, ${f.end_0019.lon}°E${f.chi2_bto > 100 ? ', off the 7th arc: this route cannot meet the satellite timings' : ', on the 7th arc'}. ${fitTxt}` } });
  });
  fs.writeFileSync(path.join(ROOT, 'layers', 'late-turn.geojson'), JSON.stringify({ type: 'FeatureCollection', features: feats }) + '\n');
  console.log(`late-turn: ${feats.length} features`);
})().catch(e => { console.error('late-turn:', e.stack); process.exit(1); });
