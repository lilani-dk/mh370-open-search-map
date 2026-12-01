// ERA5 vs NCEP wind check, part 2: adds two blocks to sources/flight-paths.json (ERA5, the main run) -> comparison_vs_ncep
//   fixed_path_check: each best path (R1 fit and ERA5 fit, parameters held fixed) flown through both wind fields
//   manoeuvre_and_combined_prior: the along-arc route prior as src/combined.js builds it, from the R1 and ERA5 manoeuvre fits
//   node src/era5-compare.js   (after node src/flight-paths.js [--ncep] and node src/flight-manoeuvre.js [--ncep])
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), J = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const FP = require('./flight-paths.js'), MODES = ['CTT', 'CMT', 'CTH', 'CMH', 'LNAV'], lnN = Math.log(15);

async function fixedPathCheck() {
  FP.init(); const E = await require('./era5.js').load(), out = { note: 'Each best path (parameters held fixed) flown through both wind fields: how far the wind change alone moves the 00:19:29 position, without refitting' };
  for (const [src, file] of [['ncep_params', 'sources/flight-paths-ncep.json'], ['era5_params', 'sources/flight-paths.json']]) { const j = J(file); out[src] = {};
    for (const m of MODES) { const q = j.main[m].params, ang = q[Object.keys(q).find(k => /angle|course/.test(k))], o = { wind: true, ft: 35000, bias: 150, bfoSd: 7 };
      const p = { mode: m, v1: q.pre_turn_ground_speed_kt, tTurn: FP.secs(q.turn_time_utc), theta: ang, speed: q.mach };
      FP.setWind(null); const a = FP.score(p, o); FP.setWind(E.wx); const b = FP.score(p, o); FP.setWind(null);
      out[src][m] = { ncep_wind: { chi2: +a.chi.toFixed(3), lat: +a.end.lat.toFixed(4), lon: +a.end.lon.toFixed(4) }, era5_wind: { chi2: +b.chi.toFixed(3), lat: +b.end.lat.toFixed(4), lon: +b.end.lon.toFixed(4) },
        shift_km: +FP.gcKm(a.end.lon, a.end.lat, b.end.lon, b.end.lat).toFixed(1) }; } }
  return out;
}

const interpDesc = (pts, x) => { if (x >= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (x >= pts[i][0]) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; return y0 + (y1 - y0) * (x - x0) / (x1 - x0); } return pts[pts.length - 1][1]; };
const Ls = []; for (let l = -20; l >= -41.0001; l -= 0.05) Ls.push(+l.toFixed(2));
const BANDS = [[-20, -30], [-30, -33], [-33, -36.5], [-36.5, -39.5], [-39.5, -41.01]];
function prior(FM, fams) {   // as src/combined.js famP / alongArcWeights ('manoeuvre_bic', 'route_only'), 0.05 deg, 20-41 S
  let bicMin = Infinity; for (const f of Object.keys(FM.families)) for (const m of FM.families[f].by_mode) bicMin = Math.min(bicMin, m.bic);
  const famP = (fam, L) => Object.values(FM.profiles[fam]).reduce((s, P) => { if (L > P[0].L + 1e-9 || L < P.at(-1).L - 1e-9) return s;
    return s + Math.exp(-(interpDesc(P.map(p => [p.L, p.chi2]), L) + FM.families[fam].k * lnN - bicMin) / 2); }, 0);
  const w = Ls.map(L => fams.reduce((s, f) => s + famP(f, L), 0)), tot = w.reduce((a, b) => a + b, 0);
  let c = 0, med = null; for (let i = 0; i < Ls.length; i++) { c += w[i]; if (med == null && c >= tot / 2) med = Ls[i]; }
  return { median_lat: med, peak_lat: Ls[w.indexOf(Math.max(...w))],
    shares: Object.fromEntries(BANDS.map(([a, b]) => [`${-a}-${+(-b).toFixed(1)}S`, +(Ls.reduce((s, l, i) => s + (l <= a && l > b ? w[i] : 0), 0) / tot).toFixed(4)])) };
}
function combinedPrior() {
  const N = J('sources/flight-manoeuvre-ncep.json'), E = J('sources/flight-manoeuvre.json');
  const best = FM => Object.fromEntries(Object.keys(FM.families).map(f => { const b = FM.families[f].by_mode.reduce((a, x) => x.bic < a.bic ? x : a);
    return [f, { mode: b.mode, chi2: b.chi2, bic: b.bic, delta_bic: b.delta_bic, crossing: b.crossing, params: b.params }]; }));
  return { note: 'Along-arc route prior as src/combined.js builds it (P(L) = sum over families and modes of exp(-(profile chi2(L) + k ln 15 - BICmin)/2), 0.05 deg steps 20-41 S), from sources/flight-manoeuvre-ncep.json (R1) and sources/flight-manoeuvre.json (ERA5). Prior only: no evidence factors, no searches (src/combined.js uses the ERA5 file since 2026-12-01; sources/combined.md has the full before/after).',
    manoeuvre_bic: { ncep: prior(N, Object.keys(N.families)), era5: prior(E, Object.keys(E.families)) }, route_only: { ncep: prior(N, ['none']), era5: prior(E, ['none']) },
    best_by_family: { ncep: best(N), era5: best(E) } };
}

(async () => {
  const f = path.join(ROOT, 'sources', 'flight-paths.json'), r = JSON.parse(fs.readFileSync(f, 'utf8'));
  r.comparison_vs_ncep.fixed_path_check = await fixedPathCheck();
  r.comparison_vs_ncep.manoeuvre_and_combined_prior = combinedPrior();
  fs.writeFileSync(f, JSON.stringify(r, null, 1) + '\n');
  console.log(JSON.stringify(r.comparison_vs_ncep.manoeuvre_and_combined_prior.manoeuvre_bic));
})().catch(e => { console.error(e); process.exit(1); });
