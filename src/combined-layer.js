// The map layer of the combined model (sources/combined.md): only the 50/80/95 % areas of the probability left after every
// search, labelled as assumption-dependent. The ranked lead windows are NOT drawn (owner 2026-12-01): they move when the
// assumptions change and would read as "look here".
//   node --max-old-space-size=8000 src/combined.js; node src/combined-layer.js   -> layers/combined-hpd.geojson
'use strict';
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..');
const g = JSON.parse(fs.readFileSync(path.join(R, 'data', 'combined-leads-draft.geojson'), 'utf8'));
const hp = g.features.filter(f => f.properties.kind === 'hpd').sort((a, b) => b.properties.level - a.properties.level);
if (hp.length !== 3) throw new Error('expected 3 areas');
const out = hp.map(f => ({ type: 'Feature', geometry: f.geometry, properties: {
  layer: 'combined-hpd', kind: 'combined-hpd', level: f.properties.level, method: 'derived', area_km2: f.properties.area_km2,
  what: `Combined model: the smallest area holding ${Math.round(f.properties.level * 100)} % of what is left`,
  note: 'Our route fit (with the manoeuvre variants), end-of-flight spread (mostly unpiloted, 15 % glide), the debris drift, the 2014 aerial search and the French objects, then every search with its real coverage and weak spots. No compact unsearched hotspot stands out: what is left lies mostly in long strips beside the searched band at 36.5-39 S, with a smaller share beyond the south-west end of all searches (route fit with ERA5 winds; with the coarser NCEP winds that south-west share was twice as large).',
  caveats: 'Assumption-dependent: how far from the arc the aircraft could end decides most of the answer. With a narrower spread, a miss inside the 2014-17 search becomes about as likely as a new area. Not an official estimate; see sources/combined.md for the 34 sensitivity runs.',
  source: 'src/combined.js; sources/combined.md', licence: 'CC BY 4.0' } }));
fs.writeFileSync(path.join(R, 'layers', 'combined-hpd.geojson'), JSON.stringify({ type: 'FeatureCollection', features: out }) + '\n');
console.log('combined-hpd', out.map(f => f.properties.level + ':' + f.properties.area_km2).join(' '));
