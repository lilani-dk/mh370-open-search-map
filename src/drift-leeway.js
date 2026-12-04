// Piece-specific drift: does the answer change if each piece drifts the way its own shape suggests?
// drift.js gives every piece the same windage mix (0.5, 1.5 and 2.5 % of the 10 m wind, no drift angle). Here each find is
// scored with the windage of its own kind, from one drift.js run per windage (src/drift-leeway-run.sh):
//   flaperon (item 1)  measured: 3.29 % of the wind, 18° to the left of downwind (DGA tank tests, Daniel 2016, Meteo-France;
//                      as used by Nesterov 2017, Ocean Sci. Discuss. os-2017-80); 2.76 % at 32° left (Nesterov's second
//                      case); 1.5 % at 20° left (CSIRO: the genuine flaperon 'goes about 20 degrees to the left', 2017;
//                      CSIRO's 2015 runs used 1.2-1.8 %)
//   other pieces       no measurements are published. Classes by kind (an assumption, stated in the write-up):
//                      flaps and aileron (large, buoyant: items 10, 19, 26) 2-3 %; interior panels (items 5, 11, 31)
//                      1-2 %; fairings, cowlings and skin panels (the rest) 0.5-1.5 %
//   variants           as before (mix for all) | buoy windage (1 % for all) | flaperon measured, rest as before |
//                      by kind | by kind with each flaperon case | thin random (Nesterov's random leeway: ln(Sa/Sw) ~ N(0,1),
//                      leeway sqrt(rho_a/rho_w k)/(1+sqrt(rho_a/rho_w k)), mapped to the nearest run)
//   node src/drift-leeway.js   -> sources/drift-leeway.json
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), S = f => path.join(ROOT, 'sources', f);
const WINDS = ['merra', 'ccmp'], W0 = ['0.005', '0.01', '0.015', '0.02', '0.025', '0.03', '0.0329'];
const FLAP = { dga: '0.0329-18L', nesterov32: '0.0276-32L', csiro20: '0.015-20L' };
const FLAP_LABEL = { dga: '3.29 % at 18° left (DGA)', nesterov32: '2.76 % at 32° left', csiro20: '1.5 % at 20° left (CSIRO-like)' };
const KIND = id => ['item-10', 'item-19', 'item-26'].includes(id) ? 'flap' : ['item-05', 'item-11', 'item-31'].includes(id) ? 'interior' : id === 'item-01' ? 'flaperon' : 'skin';
const CLASS = { flap: ['0.02', '0.025', '0.03'], interior: ['0.01', '0.015', '0.02'], skin: ['0.005', '0.01', '0.015'] };
// Nesterov random leeway, as weights on the runs' windages (nearest)
const thin = (() => { let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, g = () => Math.sqrt(-2 * Math.log(rnd() || 1e-9)) * Math.cos(2 * Math.PI * rnd());
  const w = Object.fromEntries(W0.map(k => [k, 0])), r = Math.sqrt(1.225 / 1025);
  for (let n = 0; n < 20000; n++) { const k = Math.exp(g()), i = r * Math.sqrt(k) / (1 + r * Math.sqrt(k)); const near = W0.reduce((a, b) => Math.abs(+b - i) < Math.abs(+a - i) ? b : a); w[near]++; }
  for (const k of W0) w[k] /= 20000; return w; })();
const BANDS = [[-20, -25.5], [-25.5, -30], [-30, -33], [-33, -36.5], [-36.5, -40.01]];
const summ = (lats, post) => { const rows = lats.map((lat, i) => ({ lat, posterior: post[i] })), best = rows.reduce((a, b) => b.posterior > a.posterior ? b : a);
  let c = 0; const cum = rows.map(r => [r.lat, c += r.posterior]), q = v => (cum.find(([, x]) => x >= v * c) || [null])[0];
  return { best_lat: best.lat, interval_68: [q(.16), q(.84)], bands: Object.fromEntries(BANDS.map(([a, b]) => [`${-a}-${Math.min(40, -b)} S`, +rows.filter(r => r.lat <= a && r.lat > b).reduce((s, r) => s + r.posterior, 0).toFixed(3)])) }; };

const out = { built: new Date().toISOString().slice(0, 10), script: 'src/drift-leeway.js', thin_random_weights: thin, kinds: {}, results: [] };
for (const wind of WINDS) {
  const runs = {}; for (const k of [...W0, ...Object.values(FLAP)]) { const f = S(`drift-lw-${wind}-${k}.json`); if (fs.existsSync(f)) runs[k] = JSON.parse(fs.readFileSync(f)); }
  if (!W0.every(k => runs[k])) { console.log('missing runs for', wind, W0.filter(k => !runs[k]).join(' ')); continue; }
  const ids = runs[W0[0]].finds, lats = runs[W0[0]].rows.map(r => r.lat), n = ids.length;
  ids.forEach(id => { out.kinds[id] = KIND(id); });
  // a variant: for each find, weights over runs -> p; the WA term from the same mixture over all finds
  const score = spec => { const L = lats.map((_, i) => { let lf = 0, fwa = 0, fany = 0;
      ids.forEach((id, f) => { const w = spec(id); let p = 0; for (const [k, a] of Object.entries(w)) { const r = runs[k].rows[i]; p += a * r.p[f]; fwa += a * r.share_to_WA / n; fany += a * r.share_to_finds / n; } lf += Math.log(p + 1e-3); });
      return lf - n * fwa / Math.max(fany, 1e-4); });
    const mx = Math.max(...L), e = L.map(v => Math.exp(v - mx)), Z = e.reduce((a, b) => a + b, 0); return summ(lats, e.map(v => v / Z)); };
  const eq = ks => Object.fromEntries(ks.map(k => [k, 1 / ks.length])), asBefore = eq(['0.005', '0.015', '0.025']);
  const byKind = flap => id => KIND(id) === 'flaperon' ? (runs[flap] ? { [flap]: 1 } : asBefore) : eq(CLASS[KIND(id)]);
  const V = [['As before: 0.5/1.5/2.5 % for every piece', () => asBefore], ['Buoy windage: 1 % for every piece', () => ({ '0.01': 1 })],
    ...Object.entries(FLAP).map(([nm, k]) => [`Flaperon ${FLAP_LABEL[nm]}, rest as before`, id => id === 'item-01' && runs[k] ? { [k]: 1 } : asBefore]),
    ...Object.entries(FLAP).map(([nm, k]) => [`By kind, flaperon ${FLAP_LABEL[nm]}`, byKind(k)]),
    ['Thin random (Nesterov), flaperon DGA', id => id === 'item-01' && runs[FLAP.dga] ? { [FLAP.dga]: 1 } : thin]];
  for (const [label, spec] of V) { const r = { wind, label, ...score(spec) }; out.results.push(r);
    console.log(`${wind.padEnd(5)} ${label.padEnd(58)} best ${r.best_lat} 68% ${r.interval_68.join('..')} 33-40 S ${((r.bands['33-36.5 S'] + r.bands['36.5-40 S']) * 100).toFixed(1)}%  ${JSON.stringify(r.bands)}`); }
  // the flaperon alone: where does each flaperon case put its start?
  for (const k of ['0.015', '0.025', ...Object.values(FLAP)]) { if (!runs[k]) continue; const p = runs[k].rows.map(r => r.p[0]), Z = p.reduce((a, b) => a + b, 0) || 1, s = summ(lats, p.map(v => v / Z));
    out.results.push({ wind, label: `Flaperon alone, ${k}`, ...s }); console.log(`${wind.padEnd(5)} flaperon alone ${k.padEnd(12)} best ${s.best_lat} 68% ${s.interval_68.join('..')} ${JSON.stringify(s.bands)}`); }
}
fs.writeFileSync(S('drift-leeway.json'), JSON.stringify(out, null, 1) + '\n');
console.log('-> sources/drift-leeway.json');
