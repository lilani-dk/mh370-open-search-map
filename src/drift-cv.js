// Blind check of the debris-drift evidence (sources/drift.md): can the finds predict each other?
// Uses the per-latitude arrival chances already stored by src/drift.js (rows[].p: for each start latitude on the 7th arc, the
// share of particles that reached each find in time). Nothing is re-simulated.
//   1. Leave one out: the start-latitude posterior from 17 finds (+ the "nothing found in Western Australia" term) predicts the
//      18th; compared with a flat prior over the arc (what you would predict knowing nothing). Gain > 0 means the other finds
//      really carry information about this one.
//   2. Hidden half: 1,000 seeded random splits into 9 + 9; the posterior from one half predicts the other half.
// A model whose pull towards 25-32 S came from noise would not predict held-out finds better than the flat prior.
//   node src/drift-cv.js [sources/drift-results.json ...]   -> sources/drift-cv.json
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const files = process.argv.slice(2).length ? process.argv.slice(2) : ['sources/drift-seed11.json', 'sources/drift-seed22.json', 'sources/drift-seed33.json', 'sources/drift-noWA.json', 'sources/drift-w1.json'];
const LIK = JSON.parse(fs.readFileSync(path.join(ROOT, 'sources', 'likely-estimates.json'), 'utf8'));
const lse = a => { const m = Math.max(...a); return m + Math.log(a.reduce((s, v) => s + Math.exp(v - m), 0)); };
let seed = 370; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const out = { run: new Date().toISOString().slice(0, 10), note: 'gain = log predictive probability (posterior from the other finds) minus log predictive probability (flat prior over the arc), natural log; > 0 = the other finds help predict this one', runs: {} };
for (const f of files) {
  const R = JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')), eps = R.config.eps ?? 1e-3, wa = R.config.wa_report ?? 1, ids = R.finds;
  const rows = R.rows, n = ids.length;
  // log-likelihood of a set of finds at each latitude: sum of log(p + eps) minus the expected WA finds scaled to the set's size
  const logL = set => rows.map(r => set.reduce((a, i) => a + Math.log(r.p[i] + eps), 0) - (r.share_to_WA == null ? 0 : set.length * wa * r.share_to_WA / Math.max(r.share_to_finds, 1e-4)));
  const predict = (train, test) => {   // log predictive probability of the test finds, from the train posterior and from a flat prior
    const lt = logL(train), z = lse(lt), lp = lt.map(v => v - z), lflat = rows.map(() => -Math.log(rows.length));
    const lTest = rows.map(r => test.reduce((a, i) => a + Math.log(r.p[i] + eps), 0));
    return { post: lse(lp.map((v, k) => v + lTest[k])), flat: lse(lflat.map((v, k) => v + lTest[k])) };
  };
  const all = [...Array(n).keys()];
  const loo = all.map(i => { const p = predict(all.filter(j => j !== i), [i]); return { find: ids[i], gain: +(p.post - p.flat).toFixed(3) }; });
  const best = set => { const l = logL(set); return rows[l.indexOf(Math.max(...l))].lat; };
  const splits = []; seed = 370;
  for (let s = 0; s < 1000; s++) { const sh = all.map(i => [rnd(), i]).sort((a, b) => a[0] - b[0]).map(x => x[1]), A = sh.slice(0, n >> 1), B = sh.slice(n >> 1);
    const p = predict(A, B); splits.push({ gain: p.post - p.flat, bestA: best(A), bestB: best(B) }); }
  const g = splits.map(s => s.gain).sort((a, b) => a - b), q = x => +g[Math.floor(x * (g.length - 1))].toFixed(2);
  const agree = splits.filter(s => Math.abs(s.bestA - s.bestB) <= 3).length / splits.length;
  out.runs[f] = { best_lat_all: R.best_lat, loo: { mean_gain: +(loo.reduce((a, x) => a + x.gain, 0) / n).toFixed(3), finds_with_gain_above_0: loo.filter(x => x.gain > 0).length, n, per_find: loo },
    half_splits: { n: splits.length, gain_median: q(0.5), gain_p5: q(0.05), gain_p95: q(0.95), share_gain_above_0: +(splits.filter(s => s.gain > 0).length / splits.length).toFixed(3),
      share_best_lat_within_3deg: +agree.toFixed(3), best_lat_half_median: +[...splits.map(s => s.bestA)].sort((a, b) => a - b)[500].toFixed(2),
      share_halves_best_south_of_33s: +(splits.filter(s => s.bestA < -33).length / splits.length).toFixed(3), share_halves_best_25_5_to_32_5s: +(splits.filter(s => s.bestA >= -32.5 && s.bestA <= -25.5).length / splits.length).toFixed(3) } };
  const o = out.runs[f];
  console.log(f.padEnd(28), 'LOO mean gain', o.loo.mean_gain, 'nats,', o.loo.finds_with_gain_above_0 + '/' + n, 'finds helped | halves: gain median', o.half_splits.gain_median, '(5-95%', o.half_splits.gain_p5, 'to', o.half_splits.gain_p95 + '),', (100 * o.half_splits.share_gain_above_0).toFixed(0) + '% > 0, best lat of the halves within 3 deg:', (100 * o.half_splits.share_best_lat_within_3deg).toFixed(0) + '%', '| halves best at 25.5-32.5S', (100 * o.half_splits.share_halves_best_25_5_to_32_5s).toFixed(0) + '%, south of 33S', (100 * o.half_splits.share_halves_best_south_of_33s).toFixed(1) + '%');
}
const main = out.runs[files[0]];
if (main) { const names = Object.fromEntries((LIK.debris || []).map(d => [d.id, d.item])); console.log('\nleave one out, main run:'); for (const x of main.loo.per_find) console.log('  ', String(x.gain).padStart(7), x.find, (names[x.find] || '').slice(0, 60)); }
fs.writeFileSync(path.join(ROOT, 'sources', 'drift-cv.json'), JSON.stringify(out, null, 1) + '\n');
