// Drift ensemble: the same debris-drift test (src/drift.js) run on several current products, each checked against real
// drifting buoys (src/drift-test.js), combined with weights from that check.
//   members: OSCAR (sources/drift-results.json, drift-test.json) and, when present, BRAN2020 and HYCOM, each with and without
//   ERA5 wave Stokes drift and/or ERA5 wind in place of MERRA-2 (sources/drift-ens-<member>.json, drift-test-<member>.json;
//   member = bran, bran+stokes, hycom, oscar+era5wind, ...).
//   Runs:  CURRENTS=bran [STOKES=1] [WIND=era5] DRIFT_OUT=drift-ens-bran[+stokes].json node src/drift.js
//          CURRENTS=bran [STOKES=1] DRIFT_OUT=drift-test-bran[+stokes].json node src/drift-test.js
//   weight: skill of undrogued buoys (they float like debris) at 90 and 180 days, best windage per member, clipped at 0;
//   w = mean(skill90, skill180)^2 (an error-variance-like weighting); members with no positive skill get no weight.
//   The OSCAR member is the 19-find run (sources/drift-results-item31.json), the same finds as the new members.
//   Reporting effort on the Western Australian coast (no MH370 debris was ever found there): each member's posterior is
//   recomputed from its stored terms, logL = logL_finds - wa_report x expected_WA_finds(wa_report = 1), for wa_report 1, 0.25, 0.
//   node src/drift-ensemble.js   -> sources/drift-ensemble.json
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), S = f => path.join(ROOT, 'sources', f);
// every sources/drift-ens-<id>.json that has a matching drift-test-<id>.json is a member (id e.g. bran, hycom+stokes, oscar+era5wind)
const MEMBERS = [['oscar', 'drift-results-item31.json', 'drift-test.json'], ...fs.readdirSync(path.join(ROOT, 'sources')).filter(n => /^drift-ens-.+.json$/.test(n)).map(n => n.slice(10, -5)).sort().map(id => [id, `drift-ens-${id}.json`, `drift-test-${id}.json`])];
const WA_VARIANTS = [1, 0.25, 0];
// Identification confidence (sources/likely-estimates.json classification, Malaysian debris summary 30 Dec 2018): each find's
// log-likelihood term weighted by tier (sources/debris-catalogue.md). Variant 'tiers' below.
const TIER = { confirmed: 1, 'almost certain': 0.95, 'highly likely': 0.8, likely: 0.5 };
const LE = JSON.parse(fs.readFileSync(S('likely-estimates.json'))), tierOf = id => { const c = (LE.debris.find(d => d.id === id) || {}).classification || ''; const k = Object.keys(TIER).find(t => c.toLowerCase().startsWith(t)); return k ? TIER[k] : 0.5; };
function postTier(R, wa) { const w = R.finds.map(tierOf), eps = (R.config && R.config.eps) || 1e-3;
  const L = R.rows.map(r => r.p.reduce((a, p, i) => a + w[i] * Math.log(p + eps), 0) - wa * r.expected_WA_finds), mx = Math.max(...L), e = L.map(v => Math.exp(v - mx)), Z = e.reduce((a, b) => a + b, 0);
  return R.rows.map((r, i) => ({ lat: r.lat, posterior: e[i] / Z })); }
function post(rows, wa) { const L = rows.map(r => r.logL_finds - wa * r.expected_WA_finds), mx = Math.max(...L), w = L.map(v => Math.exp(v - mx)), Z = w.reduce((a, b) => a + b, 0); return rows.map((r, i) => ({ lat: r.lat, posterior: w[i] / Z })); }
const BANDS = [[-20, -25.5], [-25.5, -30], [-30, -33], [-33, -36.5], [-36.5, -39.5], [-39.5, -40.01]];
const band = (rows, a, b) => rows.filter(r => r.lat <= a && r.lat > b).reduce((s, r) => s + r.posterior, 0);
const out = { built: new Date().toISOString().slice(0, 10), script: 'src/drift-ensemble.js', members: [] };
for (const [id, fr, ft] of MEMBERS) {
  if (!fs.existsSync(S(fr)) || !fs.existsSync(S(ft))) continue;
  const R = JSON.parse(fs.readFileSync(S(fr))), T = JSON.parse(fs.readFileSync(S(ft))).results;
  const und = Object.entries(T).filter(([k]) => k.startsWith('undrogued')).map(([k, v]) => ({ windage: +k.split(' ')[1], h: +k.split(' ')[2], ...v }));
  const wds = [...new Set(und.map(u => u.windage))];
  const byW = wds.map(w => { const a = und.find(u => u.windage === w && u.h === 90), b = und.find(u => u.windage === w && u.h === 180); return { w, s90: a ? a.skill : null, s180: b ? b.skill : null, err180: b ? b.median_error_km : null }; });
  const best = byW.reduce((a, b) => ((b.s90 + b.s180) > (a.s90 + a.s180) ? b : a));
  const dro = ['30', '90', '180'].map(h => T[`drogued 0 ${h}`]).filter(Boolean).map(v => v.skill);
  const sk = Math.max(0, (best.s90 + best.s180) / 2);
  const m = { id, currents: R.currents || 'oscar', skill: { undrogued_best_windage: best.w, undrogued_90d: best.s90, undrogued_180d: best.s180, undrogued_180d_error_km: best.err180, drogued_30_90_180d: dro },
    weight_raw: +(sk * sk).toFixed(4), best_lat: R.best_lat, interval_68: R.interval_68, interval_95: R.interval_95,
    bands: Object.fromEntries(BANDS.map(([a, b]) => [`${-a}-${-b > 40 ? 40 : -b} S`, +band(R.rows, a, b).toFixed(3)])), rows: R.rows.map(r => [r.lat, r.posterior]),
    tiers: (() => { const P = postTier(R, 1); return { rows: P.map(p => [p.lat, +p.posterior.toFixed(5)]), bands: Object.fromEntries(BANDS.map(([a, b]) => [`${-a}-${-b > 40 ? 40 : -b} S`, +band(P, a, b).toFixed(3)])) }; })(),
    wa_variants: Object.fromEntries(WA_VARIANTS.map(wa => { const P = post(R.rows, wa); return [wa, { rows: P.map(p => [p.lat, +p.posterior.toFixed(5)]), bands: Object.fromEntries(BANDS.map(([a, b]) => [`${-a}-${-b > 40 ? 40 : -b} S`, +band(P, a, b).toFixed(3)])) }]; })) };
  out.members.push(m);
}
const W = out.members.reduce((s, m) => s + m.weight_raw, 0);
for (const m of out.members) m.weight = W ? +(m.weight_raw / W).toFixed(3) : 0;
const lats = out.members.length ? out.members[0].rows.map(r => r[0]) : [];
out.ensemble = { lat: lats, posterior: lats.map((l, i) => +out.members.reduce((s, m) => s + m.weight * (m.rows[i] ? m.rows[i][1] : 0), 0).toFixed(5)) };
const er = out.ensemble.lat.map((lat, i) => ({ lat, posterior: out.ensemble.posterior[i] }));
out.ensemble.bands = Object.fromEntries(BANDS.map(([a, b]) => [`${-a}-${-b > 40 ? 40 : -b} S`, +band(er, a, b).toFixed(3)]));
let c = 0; const cum = er.map(r => [r.lat, c += r.posterior]); const q = v => (cum.find(([, x]) => x >= v * c) || [null])[0];
out.ensemble.best_lat = er.reduce((a, b) => b.posterior > a.posterior ? b : a, er[0] || {}).lat; out.ensemble.interval_68 = [q(0.16), q(0.84)]; out.ensemble.interval_95 = [q(0.025), q(0.975)];
out.ensemble_wa_variants = Object.fromEntries(WA_VARIANTS.map(wa => { const P = lats.map((l, i) => ({ lat: l, posterior: out.members.reduce((s2, m) => s2 + m.weight * m.wa_variants[wa].rows[i][1], 0) }));
  return [wa, { bands: Object.fromEntries(BANDS.map(([a, b]) => [`${-a}-${-b > 40 ? 40 : -b} S`, +band(P, a, b).toFixed(3)])), best_lat: P.reduce((a, b) => b.posterior > a.posterior ? b : a).lat }]; }));
{ const P = lats.map((l, i) => ({ lat: l, posterior: out.members.reduce((s2, m) => s2 + m.weight * m.tiers.rows[i][1], 0) })); out.ensemble_tiers = { bands: Object.fromEntries(BANDS.map(([a, b]) => [`${-a}-${-b > 40 ? 40 : -b} S`, +band(P, a, b).toFixed(3)])), best_lat: P.reduce((a, b) => b.posterior > a.posterior ? b : a).lat }; console.log('ensemble tier-weighted', JSON.stringify(out.ensemble_tiers)); }
for (const [wa, v] of Object.entries(out.ensemble_wa_variants)) console.log('ensemble wa_report', wa, 'best', v.best_lat, JSON.stringify(v.bands));
for (const m of out.members) for (const wa of WA_VARIANTS) console.log('  ', m.id, 'wa', wa, JSON.stringify(m.wa_variants[wa].bands));
fs.writeFileSync(S('drift-ensemble.json'), JSON.stringify(out, null, 1) + '\n');
for (const m of out.members) console.log(m.id.padEnd(13), 'skill u90/u180', m.skill.undrogued_90d, m.skill.undrogued_180d, '@' + m.skill.undrogued_best_windage, 'weight', m.weight, 'best', m.best_lat, '68%', m.interval_68.join('..'), JSON.stringify(m.bands));
console.log('ENSEMBLE best', out.ensemble.best_lat, '68%', out.ensemble.interval_68.join('..'), '95%', out.ensemble.interval_95.join('..'), JSON.stringify(out.ensemble.bands));
