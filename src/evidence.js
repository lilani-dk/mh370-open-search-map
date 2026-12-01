// The Evidence tab (idea 3, sources/evidence.md): every line of evidence as one factor along the 7th arc, 20-40°S every
// 0.25°, so the map can multiply the ones a viewer switches on. Each factor is relative (its largest value = 1), comes from a
// result in this repository, and states its assumption. Nothing here is new data; it puts the existing results side by side.
//   needs: sources/residual-config.json, sources/drift-results.json, data/survive-grid.json (SURVIVE_OUT=... node src/residual.js),
//          sources/sightings.json, sources/hydro-arc.json, sources/barnacle-match.json
//   node src/evidence.js   -> web/evidence.json
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), J = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')), rad = Math.PI / 180;
const LAT = []; for (let l = -20; l >= -40.0001; l -= 0.25) LAT.push(+l.toFixed(2));
const norm = a => { const m = Math.max(...a); return a.map(v => +(m > 0 ? v / m : 0).toFixed(4)); };
const gauss = (x, m, s) => Math.exp(-0.5 * ((x - m) / s) ** 2);
const interp = (pts, x) => { if (x >= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (x >= pts[i][0]) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; return y0 + (y1 - y0) * (x - x0) / (x1 - x0); } return pts[pts.length - 1][1]; };
const F = [];

// 1. satellite-data analyses (BTO/BFO): DSTG (one estimate, two parts), Independent Group 2020, Blelly & Marchand 2023
{ const C = J('sources/residual-config.json').components, sat = ['dstg-satellite-south', 'dstg-satellite-north', 'ulich-2020', 'blelly-marchand-2023'];
  const v = LAT.map(l => C.filter(c => sat.includes(c.id)).reduce((s, c) => { if (c.type === 'arc_band') { const [a, b] = c.lat_range, w = b - a, sm = 0.15;
      return s + c.weight / w * (1 / (1 + Math.exp(-(l - a) / sm))) * (1 / (1 + Math.exp((l - b) / sm))); }
    return s + c.weight * gauss(l, c.lat, c.sigma_km / 111) / (c.sigma_km / 111 * Math.sqrt(2 * Math.PI)); }, 0));
  F.push({ id: 'satellite', title: 'Satellite data (BTO/BFO analyses)', sub: 'DSTG, Independent Group 2020, Blelly & Marchand 2023; one vote each', on: true,
    doc: 'sources/residual-config.json', assumption: 'Same components and weights as the "What\'s left" model; DSTG counts once (87.5 % south of 36.1°S, 12.5 % to 32.5°S).', v: norm(v) }); }
// 2. our debris drift fit (includes "no debris found in Western Australia")
{ const R = J('sources/drift-results.json').rows.map(r => [r.lat, r.posterior]).sort((a, b) => b[0] - a[0]);
  F.push({ id: 'drift', title: 'Debris drift fit (our open model)', sub: 'Where and when the 17 finds washed up; includes no finds in Western Australia', on: true,
    doc: 'sources/drift.md', assumption: 'Our open drift model, tested against 335 drifters (modest skill). Favours 25.5-32°S.', v: norm(LAT.map(l => Math.max(0, interp(R, l)))) }); }
// 3. what the searches covered: mean chance a wreck within 25 NM of the arc was missed by every search
{ const S = J('data/survive-grid.json'), [W0, , , N0] = S.box, arc = J('layers/arc7.geojson').features.find(f => f.properties.layer === 'arc7-atsb-reference').geometry.coordinates;
  const onArc = lat => { for (let i = 1; i < arc.length; i++) { const [x0, y0] = arc[i - 1], [x1, y1] = arc[i]; if ((y0 - lat) * (y1 - lat) <= 0 && y0 !== y1) return x0 + (lat - y0) / (y1 - y0) * (x1 - x0); } return null; };
  const v = LAT.map(l => { let s = 0, n = 0; for (let dl = -0.125; dl <= 0.125; dl += 0.02) { const la = l + dl, lo = onArc(la); if (lo == null) continue;
      for (let dk = -46; dk <= 46; dk += 4) { const x = lo + dk / (111.32 * Math.cos(la * rad)), c = Math.floor((x - W0) / S.cell), r = Math.floor((N0 - la) / S.cell);
        if (c < 0 || r < 0 || c >= S.W || r >= S.H) continue; s += S.survive[r * S.W + c]; n++; } } return n ? s / n : 1; });
  F.push({ id: 'searched', title: 'What the searches covered', sub: '2014-17, 2018 and 2025-26, with their detection rates', on: true, doc: 'sources/residual-config.json',
    assumption: 'Chance a wreck within 25 NM of the arc was missed by every search: 95 % detection in 2014-17 (lower on steep ground), 80 % assumed for 2018 and 2025-26.', v: v.map(x => +x.toFixed(4)) }); }
// 4. the 2014 aerial search, as CSIRO read it with AMSA's own polygons
F.push({ id: 'aerial-csiro', title: '2014 aerial search (CSIRO\'s reading)', sub: '"effectively ruled out crash sites north of (about) 33°S"', on: false, doc: 'sources/evidence.md',
  assumption: 'Our translation of CSIRO (Griffin et al., Parts III-IV, 2017): factor 0.2 north of 33°S, rising to 1 at 34°S, 1 further south ("ineffectively searched").',
  v: LAT.map(l => +(l > -33 ? 0.2 : l > -34 ? 0.2 + 0.8 * (-33 - l) : 1).toFixed(4)) });
// 4b. the 2014 aerial search, from AMSA's own charts (traced) and our drift
{ const A = J('sources/aerial-2014.json').rows;
  F.push({ id: 'aerial-traced', title: '2014 aerial search (traced charts)', sub: '14 traced days, 18 Mar-6 Apr: was the floating debris flown over?', on: false, doc: 'sources/aerial-2014.md',
    assumption: 'Chance the debris field was missed on every traced day, with an assumed 50 % chance of spotting debris that lay inside a day\'s area. 7-28 April are not traced, so northern latitudes are less ruled out here than in reality.',
    v: LAT.map(l => { const r = A.find(x => Math.abs(x.lat - l) < 1e-6); return r ? r['missed_pod_0.5'] : 1; }) }); }
// 5. the French satellite objects (if they were debris)
{ const T = J('sources/sightings.json').tests.find(t => t.id === 'FR-PHR-probable'), m = Math.max(...T.by_lat.map(b => b.share));
  F.push({ id: 'french', title: 'French satellite objects (if debris)', sub: 'Pléiades 23 Mar 2014: only reachable from 34.5-36.5°S', on: false, doc: 'sources/sightings.md',
    assumption: 'An even chance (50 %) that some of the 12 probably man-made objects were MH370 debris: factor 0.5 + 0.5 x (share of particles from that latitude near them / best share).',
    v: LAT.map(l => { const b = T.by_lat.find(x => Math.abs(x.lat - l) < 1e-6); return +(0.5 + 0.5 * (b ? b.share / m : 0)).toFixed(4); }) }); }
// 6. underwater sound (Perth Canyon silence)
{ const A = J('sources/hydro-arc.json').rows;
  F.push({ id: 'sound', title: 'Underwater sound (weak)', sub: 'Perth Canyon heard nothing where it should have', on: false, doc: 'sources/hydro.md',
    assumption: 'Where an impact would have coupled into the sound channel and a logger recorded the arrival time (fast end), and nothing was heard: factor 0.5 (an assumed 50 % chance it would have been noticed).',
    v: LAT.map(l => { const r = A.reduce((m, x) => Math.abs(x.lat - l) < Math.abs(m.lat - l) ? x : m); return r.couples_well && r.fast.recorded >= 0.99 && !r.fast.heard.length ? 0.5 : 1; }) }); }
// 7. the flaperon barnacle
{ const P = J('sources/barnacle-match.json').paths_scored.filter(r => r.scores['5 Apr']), band = l => Math.floor(-l / 2.5);
  const tot = {}, good = {}; for (const r of P) { const b = band(r.lat); tot[b] = (tot[b] || 0) + 1; if (r.scores['5 Apr'].rmse < 1) good[b] = (good[b] || 0) + 1; }
  const share = b => (good[b] || 0) / (tot[b] || 1), m = Math.max(...Object.keys(tot).map(share));
  F.push({ id: 'barnacle', title: 'Flaperon barnacle (weak)', sub: 'Few matching routes from 35-40°S', on: false, doc: 'sources/barnacles.md',
    assumption: 'Share of drift routes to Réunion whose sea temperatures match the barnacle within 1 °C (5 April age), per 2.5° band: factor 0.5 + 0.5 x share / best share.',
    v: LAT.map(l => +(0.5 + 0.5 * share(band(l)) / m).toFixed(4)) }); }

fs.writeFileSync(path.join(ROOT, 'web', 'evidence.json'), JSON.stringify({ built: new Date().toISOString().slice(0, 10), lat: LAT, factors: F }) + '\n');
for (const f of F) { const i = f.v.indexOf(Math.max(...f.v)); console.log(f.id.padEnd(13), 'peak', LAT[i], 'min', Math.min(...f.v).toFixed(2)); }
const all = LAT.map((_, i) => F.filter(f => f.on).reduce((p, f) => p * f.v[i], 1)), k = all.indexOf(Math.max(...all));
console.log('default combination peaks at', LAT[k]);
