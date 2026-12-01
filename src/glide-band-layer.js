// The map layer of the glide band (sources/glide-band.md): where a piloted glide after fuel exhaustion could end that no
// search has covered, as the smallest areas holding 50, 80 and 95 % of that unsearched probability. Main case: glide in
// any direction up to 100 NM, weighted along the arc by our route fit (the drift-weighted version is in the doc).
//   node src/glide-band.js; node src/glide-band-layer.js   -> layers/glide-band.geojson   (then node src/build-web.js)
'use strict';
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..');
const g = JSON.parse(fs.readFileSync(path.join(R, 'data', 'glide-band-draft.geojson'), 'utf8'));
const J = JSON.parse(fs.readFileSync(path.join(R, 'sources', 'glide-band.json'), 'utf8'));
const hp = g.features.filter(f => f.properties.kind === 'unsearched-hpd' && f.properties.weight === 'route' && f.properties.kernel === 'any100');
if (hp.length !== 3) throw new Error('expected 3 contours, got ' + hp.length);
const missed = hp[0].properties.prob_missed_by_all_searches;
const out = hp.sort((a, b) => b.properties.level - a.properties.level).map(f => ({ type: 'Feature', geometry: f.geometry, properties: {
  layer: 'glide-band', kind: 'glide-hpd', level: f.properties.level, method: 'derived',
  what: `If it was glided: ${Math.round(f.properties.level * 100)} % of the unsearched glide probability lies inside this line`,
  note: `Scenario: someone flew the aircraft to fuel exhaustion and glided it, up to about 100 NM in any direction (ATSB 2014-2017, DSTG 2016: "around 100 NM is a more realistic value"). Weighted along the arc by our route fit. ${Math.round(missed * 100)} % of this scenario's probability lies where no search has looked, most of it 40-100 NM from the arc, on both sides of the searched strip.`,
  caveats: 'A piloted glide is disputed: the ATSB found the final descent rates (2,900-15,200, then 13,800-25,300 ft/min) "ruled out a controlled unpowered glide" and the flap was most likely retracted. This shows where the probability would be IF it was glided. Spread evenly over the reachable area (no source says where a pilot would stop). Weighted by the drift evidence instead, the unsearched part moves to 30-33°S (see the write-up). 2025-26 coverage is only a ship-track proxy.',
  source: 'src/glide-band.js; sources/glide-band.md. ATSB June 2014, Dec 2015, Oct 2017; DSTG Bayesian Methods 2016; First Principles Review 2016; Independent Group 2020; search coverage as in "Remaining probability"',
  licence: 'CC BY 4.0' } }));
fs.writeFileSync(path.join(R, 'layers', 'glide-band.geojson'), JSON.stringify({ type: 'FeatureCollection', features: out }) + '\n');
console.log('glide-band', out.length, 'contours; missed', missed);
