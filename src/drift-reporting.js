// Where would the debris have been found? A reporting-effort test for the drift.
// The drift test (src/drift.js) only penalises starts that send debris to Western Australia, where none was found. But a
// piece is found only if it washes up where people walk the beach, and most of the Indian Ocean coast is empty. This test
// uses every coast: for a start on the arc, the expected finds on each 1° stretch of coast are
//     arrivals there (share of particles that came within 50 km by the end of 2016, src/drift.js with DRIFT_COAST)
//   x reporting effort there (people living within 10 km of that coast, src/coast-effort.js; GHSL 2015)
// with effort = coast length x (people per km of coast)^gamma: gamma 0 = every km of coast equal; 1 = proportional to
// people; 0.5 between.
//   where only      the finds' stretches of coast against all expected finds (a multinomial; no dates)
//   where and when  the drift test's own by-date find terms, plus a "no finds here" term for every stretch of coast with
//                   no MH370 find (the Western Australian term of drift.js, extended to all coasts)
// Runs: sources/drift-lw-<wind>-<windage>.json (src/drift-leeway-run.sh); windage mix 0.5/1.5/2.5 % as drift.js.
//   node src/drift-reporting.js   -> sources/drift-reporting.json
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), S = f => path.join(ROOT, 'sources', f), rad = Math.PI / 180;
const CC = JSON.parse(fs.readFileSync(S('coast-cells.json'))).cells;
const LE = JSON.parse(fs.readFileSync(S('likely-estimates.json')));
const MIX = ['0.005', '0.015', '0.025'], GAMMA = [0, 0.5, 1], WINDS = ['merra', 'ccmp'];
const region = c => { const x = c.lon, y = c.lat;
  if (x >= 112 && x < 118.5 && y < -20 && y > -36) return 'Western Australia';
  if (x >= 118.5 && y < -30) return 'Southern Australia';
  if (x >= 118.5 && y >= -30 && y < -10.5) return 'North-west Australia';
  if (x >= 94 && y >= -11 && y < 7) return 'Indonesia';
  if (x >= 54 && x < 64.5 && y < -18.5 && y > -22) return 'Reunion, Mauritius, Rodrigues';
  if (x >= 42.5 && x < 51 && y < -11.5 && y > -26) return 'Madagascar';
  if (y < -26.5 && x < 33) return 'South Africa';
  if (x >= 30 && x < 41.5 && y >= -26.5 && y < -10.5) return 'Mozambique';
  if (x >= 38 && x < 42 && y >= -10.5 && y < -4.5) return 'Tanzania';
  if (x >= 39 && x < 52 && y >= -4.5 && y < 12) return 'Kenya, Somalia';
  if (x >= 72 && x < 93 && y >= 5 && y < 25) return 'India, Sri Lanka, Bay of Bengal';
  return 'other (Arabia, small islands, inland seas)'; };
const regionOf = CC.map(region);
// each find -> the coast cell with the nearest coast sample
const finds = LE.debris.filter(d => d.lat != null);
const cellOfFind = Object.fromEntries(finds.map(d => { let best = 1e9, id = -1; for (const c of CC) for (const [x, y] of c.pts) { const k = Math.hypot((x - d.lon) * Math.cos(d.lat * rad), y - d.lat); if (k < best) { best = k; id = c.id; } } return [d.id, id]; }));
const effort = g => CC.map(c => c.coast_km * Math.pow(Math.max(c.pop_10km, 1) / c.coast_km, g));
const BANDS = [[-20, -25.5], [-25.5, -30], [-30, -33], [-33, -36.5], [-36.5, -40.01]];
const summ = (lats, post) => { const rows = lats.map((lat, i) => ({ lat, posterior: post[i] })), best = rows.reduce((a, b) => b.posterior > a.posterior ? b : a);
  let c = 0; const cum = rows.map(r => [r.lat, c += r.posterior]), q = v => (cum.find(([, x]) => x >= v * c) || [null])[0];
  return { best_lat: best.lat, interval_68: [q(.16), q(.84)], bands: Object.fromEntries(BANDS.map(([a, b]) => [`${-a}-${Math.min(40, -b)} S`, +rows.filter(r => r.lat <= a && r.lat > b).reduce((s, r) => s + r.posterior, 0).toFixed(3)])) }; };
const norm = L => { const mx = Math.max(...L), e = L.map(v => Math.exp(v - mx)), Z = e.reduce((a, b) => a + b, 0); return e.map(v => v / Z); };

const out = { built: new Date().toISOString().slice(0, 10), script: 'src/drift-reporting.js', finds_to_cells: Object.fromEntries(Object.entries(cellOfFind).map(([k, v]) => [k, { cell: v, lon: CC[v].lon, lat: CC[v].lat, region: regionOf[v], pop_10km: CC[v].pop_10km }])), results: [] };
for (const wind of WINDS) {
  const runs = MIX.map(w => S(`drift-lw-${wind}-${w}.json`)); if (!runs.every(f => fs.existsSync(f))) { console.log('missing runs for', wind); continue; }
  const R = runs.map(f => JSON.parse(fs.readFileSync(f))), lats = R[0].rows.map(r => r.lat), ids = R[0].finds, n = ids.length;
  if (!R[0].coast || R[0].coast[0].length !== CC.length) throw new Error('runs do not have the coast cells of sources/coast-cells.json');
  const A = lats.map((_, i) => CC.map((__, c) => R.reduce((a, r) => a + r.coast[i][c], 0) / R.length));   // arrivals, windage mix
  const P = lats.map((_, i) => ids.map((__, f) => R.reduce((a, r) => a + r.rows[i].p[f], 0) / R.length));
  const findCells = new Set(ids.map(id => cellOfFind[id]));
  for (const g of GAMMA) { const E = effort(g);
    const where = lats.map((_, i) => { const tot = CC.reduce((a, c, k) => a + A[i][k] * E[k], 0); return ids.reduce((a, id) => a + Math.log((A[i][cellOfFind[id]] * E[cellOfFind[id]] + 1e-12) / (tot + 1e-12)), 0); });
    const whenWhere = lats.map((_, i) => { const atFinds = [...findCells].reduce((a, k) => a + A[i][k] * E[k], 0);
      const exp = CC.reduce((a, c, k) => findCells.has(k) ? a : a + A[i][k] * E[k], 0) * n / Math.max(atFinds, 1e-9 * n);
      return P[i].reduce((a, p) => a + Math.log(p + 1e-3), 0) - Math.min(exp, 1e4); });
    // where the expected finds would have been, for a start at 26 and at 37.5 S
    const expBy = lat => { const i = lats.findIndex(l => Math.abs(l - lat) < 1e-6), tot = CC.reduce((a, c, k) => a + A[i][k] * E[k], 0), o = {};
      CC.forEach((c, k) => { o[regionOf[k]] = (o[regionOf[k]] || 0) + A[i][k] * E[k] / tot; }); return Object.fromEntries(Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, +(v * 100).toFixed(1)])); };
    const r = { wind, gamma: g, where_only: summ(lats, norm(where)), where_and_when: summ(lats, norm(whenWhere)), expected_finds_percent: { start_26S: expBy(-26), start_37_5S: expBy(-37.5) } };
    out.results.push(r);
    const s = v => `best ${v.best_lat}, 33-40 S ${((v.bands['33-36.5 S'] + v.bands['36.5-40 S']) * 100).toFixed(1)}%`;
    console.log(`${wind} gamma ${g}: where only ${s(r.where_only)} | where and when ${s(r.where_and_when)}`);
    console.log('   expected finds from 37.5 S:', JSON.stringify(r.expected_finds_percent.start_37_5S));
    console.log('   expected finds from 26 S:  ', JSON.stringify(r.expected_finds_percent.start_26S)); }
}
fs.writeFileSync(S('drift-reporting.json'), JSON.stringify(out, null, 1) + '\n');
console.log('-> sources/drift-reporting.json');
