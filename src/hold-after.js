// What if it held (circled) somewhere after 19:41? (owner's question 2026-12-04). A follow-up to src/loiter-turn.js (a hold
// before the turn). Here the aircraft turns south as in the main fit (src/flight-paths.js: one turn between 18:25:30 and
// 18:39:53, every value used, the 18:40 phone-call frequency included), flies one steady autopilot mode, then circles over
// one spot for a HELD time (15, 30, 45, 60 or 90 minutes) starting at a fitted moment after 19:41, then flies on in the
// same mode (its track fitted again) until 00:19. A satellite timing (BTO) that falls inside the hold is taken at the hold
// point; a frequency (BFO) inside the hold is left out (a circling aircraft points every way). ERA5 wind and temperature,
// FL350, BFO bias 150 Hz, BFO sd 7 Hz, as in the main fit. The hold is a fixed point (a holding pattern is a few km across).
//   node src/hold-after.js   -> sources/hold-after.json, layers/hold-after.geojson (the "What if" layer, off by default)
'use strict';
const fs = require('fs'), path = require('path');
const F = require('./flight-paths.js');
const ROOT = path.join(__dirname, '..');
const { simulate, score, MEAS, hhmm, secs, bto, T_LO, T_HI } = F;
const OPT = { wind: true, ft: 35000, bias: 150, bfoSd: 7 }, hKm = 35000 * 0.3048 / 1000;
const MODES = ['LNAV', 'CTT', 'CMT', 'CMH'];
const HOLDS = [0, 15, 30, 45, 60, 90];   // minutes; 0 = no hold, the reference
const ARC2 = secs('19:41:03'), TEND = F.TEND;

function nm(f, x0, st, it = 400) {
  let s = [x0, ...st.map((d, i) => x0.map((v, j) => v + (i === j ? d : 0)))].map(x => ({ x, f: f(x) }));
  for (let k = 0; k < it; k++) {
    s.sort((a, b) => a.f - b.f); const n = x0.length, c = x0.map((_, j) => s.slice(0, n).reduce((a, q) => a + q.x[j], 0) / n), w = s[n];
    if (Math.abs(s[n].f - s[0].f) < 1e-4 && k > 60) break;
    const pt = a => c.map((v, j) => v + a * (w.x[j] - v)), r = pt(-1), fr = f(r);
    if (fr < s[0].f) { const e = pt(-2), fe = f(e); s[n] = fe < fr ? { x: e, f: fe } : { x: r, f: fr }; }
    else if (fr < s[n - 1].f) s[n] = { x: r, f: fr };
    else { const q = pt(0.5), fq = f(q); if (fq < w.f) s[n] = { x: q, f: fq }; else s = s.map((p, i) => i ? { x: p.x.map((v, j) => s[0].x[j] + 0.5 * (v - s[0].x[j])), f: 0 } : p).map((p, i) => i ? { ...p, f: f(p.x) } : p); }
  }
  s.sort((a, b) => a.f - b.f); return s[0];
}
// position on a simulated track at time t (linear between its steps)
const posAt = (track, t) => { for (let i = 1; i < track.length; i++) if (track[i][2] >= t) { const a = track[i - 1], b = track[i], f = (t - a[2]) / ((b[2] - a[2]) || 1); return { lon: a[0] + f * (b[0] - a[0]), lat: a[1] + f * (b[1] - a[1]) }; } const z = track[track.length - 1]; return { lon: z[0], lat: z[1] }; };

/** x = [v1, tTurn, theta1, Mach, tHold, theta2]; D = hold minutes. */
function evaluate(mode, x, D, keep = false) {
  const p1 = { mode, v1: x[0], tTurn: x[1], theta: x[2], speed: x[3] };
  const s1 = score(p1, OPT), sim1 = simulate(p1, OPT, true);
  if (!D) return { chi: s1.chi, chiBto: s1.chiBto, chiBfo: s1.chiBfo, n: s1.n, res: s1.res, end: s1.end, track: keep ? sim1.track : null };
  const tA = x[4], tB = tA + D * 60, h = posAt(sim1.track, tA);
  const p2 = { mode, theta: x[5], speed: x[3], start: { t: tB, lat: h.lat, lon: h.lon } }, s2 = score(p2, OPT);
  let chiBto = 0, chiBfo = 0; const res = [];
  for (const r of s1.res) if (MEAS.find(m => m.time_utc === r.time_utc || hhmm(m.t) === r.time_utc).t <= tA) { res.push(r); if (r.bto_used) chiBto += (r.bto_res / MEAS.find(m => hhmm(m.t) === r.time_utc).bto_sd_us) ** 2; if (r.bfo_used) chiBfo += (r.bfo_res / OPT.bfoSd) ** 2; }
  for (const m of MEAS) if (m.t > tA && m.t < tB && m.bto_us) {   // inside the hold: timing at the hold point, no frequency
    const b = bto(m.t, h.lat, h.lon, hKm) - m.bto_us; res.push({ time_utc: hhmm(m.t), lat: h.lat, lon: h.lon, bto_meas: m.bto_us, bto_res: b, bto_used: m.use_bto, in_hold: true }); if (m.use_bto) chiBto += (b / m.bto_sd_us) ** 2; }
  for (const r of s2.res) { res.push(r); if (r.bto_used) chiBto += (r.bto_res / MEAS.find(m => hhmm(m.t) === r.time_utc).bto_sd_us) ** 2; if (r.bfo_used) chiBfo += (r.bfo_res / OPT.bfoSd) ** 2; }
  const n = res.filter(r => r.bto_used).length + res.filter(r => r.bfo_used).length;
  let track = null;
  if (keep) { const sim2 = simulate(p2, OPT, true); track = [...sim1.track.filter(q => q[2] <= tA), [h.lon, h.lat, tA], ...sim2.track]; }
  return { chi: chiBto + chiBfo, chiBto, chiBfo, n, res: res.sort((a, b) => (a.time_utc < '12' ? 'z' : '') + a.time_utc < (b.time_utc < '12' ? 'z' : '') + b.time_utc ? -1 : 1), end: s2.end, track, hold: h };
}

(async () => {
  F.init();
  const E = await require('./era5.js').load(); F.setWind(E.wx);
  const fits = [];
  for (const D of HOLDS) {
    let best = null;
    for (const mode of MODES) {
      const lim = D ? [ARC2 + 60, TEND - D * 60 - 600] : null;
      const f = x => { if (x[0] < 380 || x[0] > 540 || x[1] < T_LO || x[1] > T_HI || x[3] < 0.6 || x[3] > 0.9) return 1e9;
        if (D && (x[4] < lim[0] || x[4] > lim[1])) return 1e9;
        try { return evaluate(mode, x, D).chi; } catch { return 1e9; } };
      const cand = [];
      for (let tt = T_LO; tt <= T_HI; tt += 240) for (let th = 170; th <= 200; th += 3) for (const M of [0.78, 0.82, 0.86]) {
        if (!D) { cand.push({ x: [480, tt, th, M, 0, 0], f: f([480, tt, th, M, 0, 0]) }); continue; }
        for (let tA = lim[0]; tA <= lim[1]; tA += 1800) cand.push({ x: [480, tt, th, M, tA, th], f: f([480, tt, th, M, tA, th]) });
      }
      cand.sort((a, b) => a.f - b.f);
      const st = D ? [20, 120, 2, 0.02, 900, 2] : [20, 120, 2, 0.02, 0, 0];
      for (const c of cand.slice(0, 4)) { const fx = D ? f : (y => f([...y, 0, 0])); const x0 = D ? c.x : c.x.slice(0, 4), s0 = D ? st : st.slice(0, 4);
        let r = nm(fx, nm(fx, x0, s0).x, s0.map(v => v / 4)); if (!D) r = { x: [...r.x, 0, 0], f: r.f };
        if (!best || r.f < best.f) best = { ...r, mode }; }
    }
    const e = evaluate(best.mode, best.x, D, true), x = best.x;
    const fit = { hold_min: D, mode: best.mode, turn_utc: hhmm(Math.round(x[1])), track_deg: +(((x[2] % 360) + 360) % 360).toFixed(1), mach: +x[3].toFixed(3),
      ...(D ? { hold_from_utc: hhmm(Math.round(x[4])), hold_to_utc: hhmm(Math.round(x[4] + D * 60)), hold_at: { lat: +e.hold.lat.toFixed(2), lon: +e.hold.lon.toFixed(2) }, track_after_deg: +(((x[5] % 360) + 360) % 360).toFixed(1) } : {}),
      chi2: +e.chi.toFixed(2), chi2_bto: +e.chiBto.toFixed(2), chi2_bfo: +e.chiBfo.toFixed(2), n: e.n, end_0019: { lat: +e.end.lat.toFixed(2), lon: +e.end.lon.toFixed(2) },
      at_arcs: e.res.map(r => ({ t: r.time_utc, lat: +r.lat.toFixed(2), lon: +r.lon.toFixed(2), bto_res_us: r.bto_res != null ? Math.round(r.bto_res) : undefined, bfo_res_hz: r.bfo_res != null && !r.in_hold ? Math.round(r.bfo_res) : undefined, in_hold: r.in_hold || undefined })),
      track: e.track.map(q => [+q[0].toFixed(3), +q[1].toFixed(3)]) };
    fits.push(fit);
    console.log(`hold ${String(D).padStart(2)} min  ${fit.mode.padEnd(4)} turn ${fit.turn_utc} ${fit.track_deg}  M${fit.mach}  ${D ? `hold ${fit.hold_from_utc}-${fit.hold_to_utc} at ${fit.hold_at.lat},${fit.hold_at.lon} then ${fit.track_after_deg}` : ''}  chi2 ${fit.chi2} (BTO ${fit.chi2_bto}, BFO ${fit.chi2_bfo}, n ${fit.n})  end ${fit.end_0019.lat}, ${fit.end_0019.lon}`);
  }
  const out = { about: 'What if the aircraft held (circled) for a while after 19:41? Turn south as in the main fit, steady mode, a hold of a held length at a fitted time, then the same mode again (track fitted). Same model and settings as src/flight-paths.js. hold_min 0 is the reference with no hold. A thought experiment for the owner (2026-12-04).', settings: OPT, fits: fits.map(f => ({ ...f, track: undefined })) };
  fs.writeFileSync(path.join(ROOT, 'sources', 'hold-after.json'), JSON.stringify(out, null, 1) + '\n');
  const COLS = ['#adb5bd', '#96f2d7', '#63e6be', '#38d9a9', '#20c997', '#0ca678'], ref = fits[0];
  const SRC = 'My fit (src/hold-after.js) on the same model as src/flight-paths.js; Inmarsat data as published by the ATSB / DSTG; ERA5 winds (Copernicus)';
  const feats = [];
  fits.forEach((f, i) => {
    const c = COLS[i], isRef = !f.hold_min, off = f.chi2_bto > 100;
    const fitTxt = isRef ? `Chi-square ${f.chi2} on ${f.n} values.` : `Chi-square ${f.chi2} on ${f.n} values (no hold, same settings: ${ref.chi2}).`;
    const base = { layer: 'hold-after', colour: c, hold_min: f.hold_min, method: 'derived', source: SRC, licence: 'CC BY 4.0' };
    feats.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: f.track }, properties: { ...base, kind: 'ha-path', ref: isRef,
      what: isRef ? 'No hold (the main fit, for comparison)' : `If it circled ${f.hold_min} minutes after 19:41`,
      note: `Turns south at ${f.turn_utc} UTC, ${f.mode} at ${f.track_deg}°, Mach ${f.mach}${isRef ? '' : `; circles ${f.hold_from_utc} to ${f.hold_to_utc} UTC at ${Math.abs(f.hold_at.lat)}°S, ${f.hold_at.lon}°E, then ${f.track_after_deg}°`}. At 00:19 UTC: ${Math.abs(f.end_0019.lat)}°S, ${f.end_0019.lon}°E${off ? ', off the 7th arc' : ''}. ${fitTxt}` } });
    if (!isRef) feats.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [f.hold_at.lon, f.hold_at.lat] }, properties: { ...base, kind: 'ha-hold',
      what: `The ${f.hold_min}-minute hold, ${f.hold_from_utc} to ${f.hold_to_utc} UTC`, note: `${Math.abs(f.hold_at.lat)}°S, ${f.hold_at.lon}°E (drawn as one spot; a holding pattern is a few km across). ${fitTxt}` } });
    feats.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [f.end_0019.lon, f.end_0019.lat] }, properties: { ...base, kind: 'ha-end', ref: isRef,
      what: isRef ? 'No hold: 00:19 UTC' : `${f.hold_min}-minute hold: 00:19 UTC`, note: `${Math.abs(f.end_0019.lat)}°S, ${f.end_0019.lon}°E. ${fitTxt}` } });
  });
  fs.writeFileSync(path.join(ROOT, 'layers', 'hold-after.geojson'), JSON.stringify({ type: 'FeatureCollection', features: feats }) + '\n');
  console.log(`hold-after: ${feats.length} features`);
})().catch(e => { console.error('hold-after:', e.stack); process.exit(1); });
