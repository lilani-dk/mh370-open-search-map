// What if it circled (held) before turning south? (owner's question 2026-12-04). A follow-up to src/late-turn.js, where a
// late turn stops fitting because the aircraft is too far from the satellite by 19:41. Here the aircraft flies north-west
// along N571 at a fitted speed until a fitted time, then holds (circles) over one spot, and turns south when the hold ends,
// held at 18:50 to 19:40. After the turn: one steady autopilot mode (LNAV, CTT, CMT, CMH) to the end, as in the main fit.
// No satellite timing falls inside the hold (the 18:28 values are not used by the main fit either, and arc 2 is 19:41).
// The 18:40 phone-call frequency is left out: a circling aircraft points every way, so it says nothing about the route.
// The hold is modelled as a fixed point (a holding pattern is a few km across). Everything else as in src/flight-paths.js:
// BTO + BFO, ERA5 wind and temperature, FL350, BFO bias 150 Hz, BFO sd 7 Hz.
//   node src/loiter-turn.js   -> sources/loiter-turn.json, layers/loiter-turn.geojson (the "What if" layer, off by default)
'use strict';
const fs = require('fs'), path = require('path');
const F = require('./flight-paths.js');
const ROOT = path.join(__dirname, '..');
const { simulate, score, MEAS, hhmm, secs, bto, bfoParts, preTurn } = F;
const OPT = { wind: true, ft: 35000, bias: 150, bfoSd: 7 }, hKm = 35000 * 0.3048 / 1000, KT = 0.514444;
const MODES = ['LNAV', 'CTT', 'CMT', 'CMH'];
const TURNS = ['18:50', '19:00', '19:10', '19:20', '19:30', '19:40'];
const T_A0 = secs('18:25:30');
const M0 = MEAS.find(m => m.time_utc === '18:25:27'), CALL = MEAS.find(m => m.time_utc === '18:39:58');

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
/** The 18:25:27 values (still on N571, before any hold) for pre-turn speed v1. */
function first(v1) {
  const q = preTurn(M0.t, v1), bt = bto(M0.t, q.lat, q.lon, hKm) - M0.bto_us, bf = bfoParts(M0.t, q.lat, q.lon, hKm, q.trk, v1 * KT).sum + OPT.bias - M0.bfo_hz;
  return { chi: (bt / M0.bto_sd_us) ** 2 + (bf / OPT.bfoSd) ** 2, bto_res_us: Math.round(bt), bfo_res_hz: Math.round(bf), lat: q.lat, lon: q.lon };
}

(async () => {
  F.init();
  const E = await require('./era5.js').load(); F.setWind(E.wx);
  CALL.use_bfo = false;
  const fits = [];
  for (const T of TURNS) {
    const tB = secs(T + ':00');
    let best = null;
    for (const mode of MODES) {
      // x = [v1 kt, hold start (s), track deg, Mach]
      const P = x => { const q = preTurn(x[1], x[0]); return { mode, theta: x[2], speed: x[3], start: { t: tB, lat: q.lat, lon: q.lon } }; };
      const f = x => { if (x[0] < 380 || x[0] > 540 || x[1] < T_A0 || x[1] > tB || x[3] < 0.6 || x[3] > 0.9) return 1e9;
        try { return first(x[0]).chi + score(P(x), OPT).chi; } catch { return 1e9; } };
      const cand = [];
      for (const v1 of [440, 500]) for (let tA = T_A0; tA <= tB; tA += 300) for (let th = 150; th <= 230; th += 5) for (const M of [0.74, 0.82]) cand.push({ x: [v1, tA, th, M], f: f([v1, tA, th, M]) });
      cand.sort((a, b) => a.f - b.f);
      for (const c of cand.slice(0, 3)) { const r = nm(f, nm(f, c.x, [20, 300, 5, 0.03]).x, [5, 60, 1, 0.01]); if (!best || r.f < best.f) best = { ...r, mode, P }; }
    }
    const x = best.x, p = best.P(x), sc = score(p, OPT), f0 = first(x[0]), sim = simulate(p, OPT, true);
    // the line: N571 to the hold point, then the route south
    const pre = []; for (let t = secs('18:22:12'); t < x[1]; t += 60) { const q = preTurn(t, x[0]); pre.push([+q.lon.toFixed(3), +q.lat.toFixed(3)]); }
    const hold = { lat: +p.start.lat.toFixed(2), lon: +p.start.lon.toFixed(2) };
    const fit = { turn_utc: T, hold_from_utc: hhmm(Math.round(x[1])), hold_min: Math.round((tB - x[1]) / 60), hold_at: hold, pre_turn_kt: Math.round(x[0]), mode: best.mode,
      track_deg: +(((x[2] % 360) + 360) % 360).toFixed(1), mach: +x[3].toFixed(3),
      chi2: +(f0.chi + sc.chi).toFixed(2), chi2_bto: +(sc.chiBto + (f0.bto_res_us / M0.bto_sd_us) ** 2).toFixed(2), chi2_bfo: +(sc.chiBfo + (f0.bfo_res_hz / OPT.bfoSd) ** 2).toFixed(2), n: sc.n + 2,
      end_0019: { lat: +sc.end.lat.toFixed(2), lon: +sc.end.lon.toFixed(2) },
      at_arcs: [{ t: '18:25:27', lat: +f0.lat.toFixed(2), lon: +f0.lon.toFixed(2), bto_res_us: f0.bto_res_us, bfo_res_hz: f0.bfo_res_hz },
        ...sc.res.filter(r => r.bto_meas || r.bfo_meas).map(r => ({ t: r.time_utc, lat: +r.lat.toFixed(2), lon: +r.lon.toFixed(2), bto_res_us: r.bto_res != null ? Math.round(r.bto_res) : undefined, bfo_res_hz: r.bfo_res != null ? Math.round(r.bfo_res) : undefined }))],
      track: [...pre, ...sim.track.map(q => [+q[0].toFixed(3), +q[1].toFixed(3)])] };
    fits.push(fit);
    console.log(`turn ${T}  hold ${fit.hold_from_utc}+${fit.hold_min} min at ${hold.lat},${hold.lon}  v1 ${fit.pre_turn_kt}  ${fit.mode.padEnd(4)} ${fit.track_deg}  M${fit.mach}  chi2 ${fit.chi2} (BTO ${fit.chi2_bto}, BFO ${fit.chi2_bfo}, n ${fit.n})  end ${fit.end_0019.lat}, ${fit.end_0019.lon}`);
  }
  const lt = JSON.parse(fs.readFileSync(path.join(ROOT, 'sources', 'late-turn.json'), 'utf8')).fits, ref = lt.find(f => f.turn_utc === '18:35');
  const out = { about: 'What if the aircraft circled (held) before turning south? Hold start, pre-turn speed and the route after the turn fitted; the turn (end of the hold) held at each time; the 18:40 frequency not used. Same model and settings as src/flight-paths.js. Reference: src/late-turn.js, turn at 18:35 with the same settings. A thought experiment for the owner (2026-12-04).',
    settings: OPT, reference_turn_1835: ref ? { chi2: ref.chi2, n: ref.n, end_0019: ref.end_0019 } : null, fits: fits.map(f => ({ ...f, track: undefined })) };
  fs.writeFileSync(path.join(ROOT, 'sources', 'loiter-turn.json'), JSON.stringify(out, null, 1) + '\n');
  const COLS = ['#d0bfff', '#b197fc', '#9775fa', '#845ef7', '#7048e8', '#5f3dc4'];
  const SRC = 'My fit (src/loiter-turn.js) on the same model as src/flight-paths.js; Inmarsat data as published by the ATSB / DSTG; ERA5 winds (Copernicus)';
  const feats = [];
  fits.forEach((f, i) => {
    const c = COLS[i], fitTxt = `Chi-square ${f.chi2} on ${f.n} values${ref ? ` (turning at 18:35 with no hold, same settings: ${ref.chi2})` : ''}.`, off = f.chi2_bto > 100;
    const base = { layer: 'loiter-turn', colour: c, turn_utc: f.turn_utc, method: 'derived', source: SRC, licence: 'CC BY 4.0' };
    feats.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: f.track }, properties: { ...base, kind: 'lo-path',
      what: `If it circled, then turned south at ${f.turn_utc} UTC`,
      note: `Along N571 at ${f.pre_turn_kt} kt until ${f.hold_from_utc} UTC, circles ${f.hold_min} minutes at ${f.hold_at.lat}°N, ${f.hold_at.lon}°E, then ${f.mode} at ${f.track_deg}°, Mach ${f.mach}. At 00:19 UTC: ${Math.abs(f.end_0019.lat)}°S, ${f.end_0019.lon}°E${off ? ', off the 7th arc' : ', on the 7th arc'}. ${fitTxt}` } });
    feats.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [f.hold_at.lon, f.hold_at.lat] }, properties: { ...base, kind: 'lo-hold',
      what: `Turn at ${f.turn_utc}: the hold, ${f.hold_from_utc} to ${f.turn_utc} UTC`, note: `${f.hold_min} minutes circling at ${f.hold_at.lat}°N, ${f.hold_at.lon}°E (drawn as one spot; a holding pattern is a few km across). ${fitTxt}` } });
    feats.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [f.end_0019.lon, f.end_0019.lat] }, properties: { ...base, kind: 'lo-end',
      what: `Turn at ${f.turn_utc} after circling: 00:19 UTC`, note: `${Math.abs(f.end_0019.lat)}°S, ${f.end_0019.lon}°E${off ? ', off the 7th arc' : ', on the 7th arc'}. ${fitTxt}` } });
  });
  fs.writeFileSync(path.join(ROOT, 'layers', 'loiter-turn.geojson'), JSON.stringify({ type: 'FeatureCollection', features: feats }) + '\n');
  console.log(`loiter-turn: ${feats.length} features`);
})().catch(e => { console.error('loiter-turn:', e.stack); process.exit(1); });
