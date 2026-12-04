// Are the debris finds independent? The drift test (src/drift.js) multiplies the 19 finds' probabilities as if each piece were
// separate evidence. Pieces from one break-up travel together and some were found together (three on Riake beach on one day),
// so the product overstates the evidence. This re-scores every drift ensemble member from its stored per-find terms
// (rows[].p, rows[].expected_WA_finds), with no new drift runs:
//   grouping   finds are linked (single linkage) when within D km and T days of each other; a group enters the likelihood
//              once, as the mean of its members' log-probabilities (a geometric mean: one piece of evidence per group)
//   variants   independent (as before) | same beach, same day | 200 km and 60 days | 500 km, any date (one per coast)
//              | tempered: all 19 terms scaled by k = n_eff / 19 for n_eff 10, 5, 3, 2, 1
//   WA term    expected Western Australian finds scale with the number of independent groups (n_groups / 19)
//   ensemble   members weighted as in sources/drift-ensemble.json (real-buoy skill); also a model-free member from real
//              buoys (sources/drift-buoys.json, src/drift-buoys.js) when present, reported separately
//   node src/drift-clusters.js   -> sources/drift-clusters.json
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), S = f => path.join(ROOT, 'sources', f);
const ENS = JSON.parse(fs.readFileSync(S('drift-ensemble.json')));
const LE = JSON.parse(fs.readFileSync(S('likely-estimates.json')));
const FIND = Object.fromEntries(LE.debris.filter(d => d.lat != null).map(d => [d.id, { x: d.lon, y: d.lat, t: Date.parse(d.found + 'T12:00:00Z') / 864e5, place: d.place || d.location || '' }]));
const rad = Math.PI / 180, km = (a, b) => Math.hypot((a.x - b.x) * 111.32 * Math.cos((a.y + b.y) / 2 * rad), (a.y - b.y) * 110.57);
const BANDS = [[-20, -25.5], [-25.5, -30], [-30, -33], [-33, -36.5], [-36.5, -40.01]];
const bandName = ([a, b]) => `${-a}-${Math.min(40, -b)} S`;

function groups(ids, D, T) {   // single linkage: union-find over pairs within D km and T days
  const par = ids.map((_, i) => i), f = i => par[i] === i ? i : (par[i] = f(par[i]));
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) { const a = FIND[ids[i]], b = FIND[ids[j]];
    if (km(a, b) <= D && Math.abs(a.t - b.t) <= T) par[f(i)] = f(j); }
  const g = {}; ids.forEach((id, i) => (g[f(i)] ||= []).push(i)); return Object.values(g);
}
const VARIANTS = [
  { id: 'independent', label: 'Each find independent (as before)', D: 0, T: -1 },
  { id: 'same-beach-day', label: 'Same beach, same day counted once', D: 5, T: 0 },
  { id: 'linked-200km-60d', label: 'Finds within 200 km and 60 days linked', D: 200, T: 60 },
  { id: 'per-coast-500km', label: 'One per coast (within 500 km, any date)', D: 500, T: 1e9 },
];
const TEMPER = [10, 5, 3, 2, 1];

function score(R, grp, k, waScale, wa = 1) {   // returns rows with posterior
  const eps = (R.config && R.config.eps) || 1e-3;
  const L = R.rows.map(r => { let s = 0; for (const g of grp) s += g.reduce((a, i) => a + Math.log(r.p[i] + eps), 0) / g.length; return k * s - wa * waScale * r.expected_WA_finds; });
  const mx = Math.max(...L), e = L.map(v => Math.exp(v - mx)), Z = e.reduce((a, b) => a + b, 0);
  return { rows: R.rows.map((r, i) => ({ lat: r.lat, posterior: e[i] / Z })), L };
}
const summ = rows => { const best = rows.reduce((a, b) => b.posterior > a.posterior ? b : a);
  const bands = Object.fromEntries(BANDS.map(([a, b]) => [bandName([a, b]), +rows.filter(r => r.lat <= a && r.lat > b).reduce((s, r) => s + r.posterior, 0).toFixed(3)]));
  let c = 0; const cum = rows.map(r => [r.lat, c += r.posterior]), q = v => (cum.find(([, x]) => x >= v * c) || [null])[0];
  return { best_lat: best.lat, interval_68: [q(.16), q(.84)], bands }; };
const pull = (R, L) => { const i26 = R.rows.findIndex(r => Math.abs(r.lat + 26) < 1e-6), i375 = R.rows.findIndex(r => Math.abs(r.lat + 37.5) < 1e-6); return +(L[i26] - L[i375]).toFixed(2); };

const fileOf = id => id === 'oscar' ? 'drift-results-item31.json' : `drift-ens-${id}.json`;
const members = ENS.members.map(m => ({ id: m.id, weight: m.weight, R: JSON.parse(fs.readFileSync(S(fileOf(m.id)))) }));
const ids = members[0].R.finds;
for (const m of members) if (JSON.stringify(m.R.finds) !== JSON.stringify(ids)) throw new Error('members score different finds: ' + m.id);
const buoyFile = S('drift-buoys.json'), BUOY = fs.existsSync(buoyFile) ? JSON.parse(fs.readFileSync(buoyFile)) : null;
if (BUOY && JSON.stringify(BUOY.finds) !== JSON.stringify(ids)) throw new Error('drift-buoys.json scores different finds');

const out = { built: new Date().toISOString().slice(0, 10), script: 'src/drift-clusters.js', finds: ids, variants: [] };
const run = (label, id, grp, k, waScale, extra = {}) => {
  const per = members.map(m => { const s = score(m.R, grp, k, waScale); return { id: m.id, weight: m.weight, pull_26_vs_37_5: pull(m.R, s.L), ...summ(s.rows), rows: s.rows }; });
  const lats = per[0].rows.map(r => r.lat), ens = lats.map((lat, i) => ({ lat, posterior: per.reduce((a, m) => a + m.weight * m.rows[i].posterior, 0) }));
  const noWA = (() => { const P = members.map(m => score(m.R, grp, k, waScale, 0).rows); return summ(lats.map((lat, i) => ({ lat, posterior: members.reduce((a, m, j) => a + m.weight * P[j][i].posterior, 0) }))); })();
  const v = { id, label, n_groups: grp.length, k, ...extra, groups: grp.length < ids.length ? grp.filter(g => g.length > 1).map(g => g.map(i => ids[i])) : [],
    ensemble: summ(ens), ensemble_no_WA: noWA, members: per.map(({ rows, ...m }) => m) };
  if (BUOY) { const s = score(BUOY, grp, k, waScale); v.buoys_only = { pull_26_vs_37_5: pull(BUOY, s.L), ...summ(s.rows) }; }
  out.variants.push(v);
  console.log(`${label.padEnd(44)} groups ${String(grp.length).padStart(2)} | best ${v.ensemble.best_lat} | 33-40 S ${((v.ensemble.bands['33-36.5 S'] + v.ensemble.bands['36.5-40 S']) * 100).toFixed(1)}% (no WA ${((noWA.bands['33-36.5 S'] + noWA.bands['36.5-40 S']) * 100).toFixed(1)}%) | OSCAR pull ${per[0].pull_26_vs_37_5}` + (v.buoys_only ? ` | buoys-only best ${v.buoys_only.best_lat}, 33-40 S ${((v.buoys_only.bands['33-36.5 S'] + v.buoys_only.bands['36.5-40 S']) * 100).toFixed(1)}%` : ''));
};
for (const V of VARIANTS) { const grp = V.T < 0 ? ids.map((_, i) => [i]) : groups(ids, V.D, V.T); run(V.label, V.id, grp, 1, grp.length / ids.length, { link_km: V.D, link_days: V.T < 0 ? null : V.T }); }
for (const n of TEMPER) run(`Tempered: worth ${n} independent find${n > 1 ? 's' : ''}`, 'tempered-' + n, ids.map((_, i) => [i]), n / ids.length, n / ids.length, { n_eff: n });
fs.writeFileSync(S('drift-clusters.json'), JSON.stringify(out, null, 1) + '\n');
console.log('-> sources/drift-clusters.json');
