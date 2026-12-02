// Fuel check of the route fits (owner 2026-12-02). Do our steady autopilot routes run dry at about 00:17:30 UTC, the time
// the ATSB puts the left engine's flame-out before the 00:19:29 log-on? Open inputs only:
//  - Boeing Performance Analysis, SIR Appendix 1.6E: fuel at Arc 1 (18:28:06) 73,908 lb = 33,524 kg (Table 3, p.5) and
//    endurance from Arc 1 per flight level and speed in a standard atmosphere (Table 4, p.6); Rolls-Royce's left/right
//    engine efficiency difference is included by Boeing.
//  - Temperature correction (Ulich, Godfrey, Banks & Iannello 2020, App. A eq. A-1..A-3): fuel flow x (1 + 0.03 dTAT/10 C),
//    dTAT = dSAT (1 + 0.2 M^2), dSAT = ERA5 temperature minus ISA along the route.
//  - The fitted routes (sources/flight-paths.json): positions and times at each handshake; Mach at 35,000 ft.
// The satellite fit fixes the true airspeed (TAS), not the flight level: the same TAS is checked at FL350 and FL400.
//   node src/fuel-check.js   -> sources/fuel-check.json (needs data/era5/era5-pl-2014-03-07-08.nc)
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const { load } = require('./era5');
const FP = JSON.parse(fs.readFileSync(path.join(ROOT, 'sources', 'flight-paths.json'), 'utf8'));

// Boeing Table 4 (from Arc 1, 18:28:06, ISA): [Mach, hours]. FL350 466 kt is printed "0.824" (a repeat): at ISA FL350 466 kt
// is Mach 0.808, used here and flagged in the write-up.
const T4 = { 350: [[0.694, 6.6], [0.769, 6.2], [0.808, 5.9], [0.824, 5.6], [0.867, 4.7]], 400: [[0.727, 6.1], [0.818, 6.0], [0.828, 5.9], [0.861, 5.0]] };
const P_HPA = { 350: 238.4, 400: 187.5 }, ISA_K = { 350: 218.8, 400: 216.65 };
const ARC1 = Date.UTC(2014, 2, 7, 18, 28, 6) / 1000, TARGET = Date.UTC(2014, 2, 8, 0, 17, 30) / 1000, T0 = Date.UTC(2014, 2, 7) / 1000;
const SIGMA_MIN = 10;   // 1-sigma of the method (fuel at 18:22 +-600 kg, table rounding, engine/packs, temperature): see the write-up
const interp = (tab, m) => { if (m <= tab[0][0]) return { h: tab[0][1], out: m < tab[0][0] };
  for (let i = 1; i < tab.length; i++) if (m <= tab[i][0]) { const [m0, h0] = tab[i - 1], [m1, h1] = tab[i]; return { h: h0 + (h1 - h0) * (m - m0) / (m1 - m0), out: false }; }
  const [m0, h0] = tab[tab.length - 2], [m1, h1] = tab[tab.length - 1]; return { h: h0 + (h1 - h0) * (m - m0) / (m1 - m0), out: true }; };
const sound = K => 38.967854 * Math.sqrt(K);   // speed of sound in knots
const hhmm = s => new Date(s * 1000).toISOString().slice(11, 16);

(async () => {
  const { wx } = await load();
  // mean temperature along a route after the turn: at its handshake positions (18:40 to 00:19)
  function meanT(msgs, fl) { const pts = msgs.filter(m => m.time_utc >= '18:39' || m.time_utc < '01:00');
    const ts = pts.map(m => { const [h, mi, s] = m.time_utc.split(':').map(Number), sec = (h < 12 ? 24 * 3600 : 0) + h * 3600 + mi * 60 + s; return wx(sec, m.lat, m.lon, P_HPA[fl]).T; });
    return ts.reduce((a, b) => a + b, 0) / ts.length; }
  function check(mach350, msgs) {
    const T350 = meanT(msgs, 350), tas = mach350 * sound(T350), out = { mach_35000ft: +mach350.toFixed(3), tas_kt: Math.round(tas) };
    for (const fl of [350, 400]) {
      const T = fl === 350 ? T350 : meanT(msgs, 400), M = tas / sound(T), dSAT = T - ISA_K[fl], dTAT = dSAT * (1 + 0.2 * M * M);
      const base = interp(T4[fl], M), hours = base.h / (1 + 0.003 * dTAT), end = ARC1 + hours * 3600, diff = (end - TARGET) / 60;
      out['FL' + fl] = { mach: +M.toFixed(3), isa_dev_C: +dSAT.toFixed(1), endurance_isa_h: +base.h.toFixed(2), endurance_h: +hours.toFixed(2), runs_dry_utc: hhmm(end),
        minutes_vs_00_17_30: Math.round(diff), verdict: Math.abs(diff) <= 2 * SIGMA_MIN ? 'fits (within 2 sigma)' : diff < 0 ? 'runs dry too early' : 'fuel left at 00:17', outside_table: base.out };
    }
    return out;
  }
  const res = { inputs: { fuel_at_arc1_kg: 33524, arc1_utc: '18:28:06', target_utc: '00:17:30', sigma_min: SIGMA_MIN }, best: {}, mach_profile: {} };
  for (const k of ['LNAV', 'CTT']) { const m = FP.main[k]; res.best[k] = { mode: m.mode_name, end_lat: m.end_00_19_29.lat, ...check(m.params.mach, m.at_messages) }; }
  // fixed-Mach profiles: which speeds does the fuel allow, and where do those routes end? (messages of the best path reused
  // for the temperature; temperature differences between nearby routes are small)
  for (const k of ['LNAV', 'CTT']) res.mach_profile[k] = FP.mach_profile[k].filter(p => p.mach >= 0.78).map(p => { const c = check(p.mach, FP.main[k].at_messages);
    return { mach: p.mach, chi2: +p.chi2.toFixed(1), end_lat: +p.lat.toFixed(2), tas_kt: c.tas_kt, FL350: `${c.FL350.runs_dry_utc} (${c.FL350.minutes_vs_00_17_30 > 0 ? '+' : ''}${c.FL350.minutes_vs_00_17_30} min)`, FL400: `${c.FL400.runs_dry_utc} (${c.FL400.minutes_vs_00_17_30 > 0 ? '+' : ''}${c.FL400.minutes_vs_00_17_30} min)` }; });
  fs.writeFileSync(path.join(ROOT, 'sources', 'fuel-check.json'), JSON.stringify(res, null, 1) + '\n');
  console.log(JSON.stringify(res.best, null, 1));
  for (const k of ['LNAV', 'CTT']) { console.log('\n' + k + ' fixed Mach:'); for (const r of res.mach_profile[k]) console.log(` M${r.mach} chi2 ${r.chi2} ${r.end_lat}S TAS ${r.tas_kt}: FL350 ${r.FL350} | FL400 ${r.FL400}`); }
})().catch(e => { console.error(e); process.exit(1); });
