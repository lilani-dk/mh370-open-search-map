// The map layer of the 2014 catalogue check (sources/catalogue-2014.md): outlines of the public satellite pictures near
// the 7th arc (21 Mar to 9 Apr 2014; none is public for 8-20 March) and the two areas that were searched in the catalogues.
//   node src/catalogue-2014.js; node src/catalogue-2014-layer.js   -> layers/catalogue-2014.geojson   (then node src/build-web.js)
'use strict';
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..');
const g = JSON.parse(fs.readFileSync(path.join(R, 'data', 'catalogue-2014-draft.geojson'), 'utf8'));
const COL = { 'RADARSAT-2': '#a78bfa', 'Pléiades-1A': '#f472b6', 'Pléiades-1B': '#f472b6', 'SPOT-6': '#fbbf24', 'WorldView-2': '#34d399', 'Landsat 8': '#60a5fa' };
const day = iso => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) + ', ' + iso.slice(11, 16) + ' UTC';
const out = [];
for (const f of g.features) {
  const p = f.properties;
  if (p.layer === 'catalogue-2014-area') { out.push({ type: 'Feature', geometry: f.geometry, properties: { layer: 'catalogue-2014', kind: 'cat-area', method: 'derived',
    what: 'Area searched in the catalogues: ' + p.name, note: 'Every public catalogue we could reach without paying was searched here for 8 March to 29 April 2014. Nothing public was taken from 8 to 20 March.', licence: 'CC BY 4.0' } }); continue; }
  const radar = /RADARSAT/.test(p.mission);
  const bits = [`${p.mission}, ${p.resolution_m} m pixels${radar ? ' (radar: sees through cloud, too coarse for single pieces of debris)' : ''}`];
  if (p.cloud_cover_pct != null) bits.push(`cloud ${Math.round(p.cloud_cover_pct)} % (operator's estimate)`);
  if (p.in_box) bits.push('inside the area our drift back-tracks of the French and Italian objects point to');
  if (p.drift_band_pct) bits.push(`about ${p.drift_band_pct} % of our modelled debris (from 34.5-36.5°S) lay inside it at that time`);
  bits.push('Catalogue entry only: the image itself is commercial');
  out.push({ type: 'Feature', geometry: f.geometry, properties: { layer: 'catalogue-2014', kind: radar ? 'cat-radar' : 'cat-optical', colour: COL[p.mission] || '#e5e7eb', method: 'observed',
    what: `Satellite picture, ${day(p.acquisition_utc)}`, note: bits.join('. ') + '.', source: `${p.catalogue}; product ${p.product_id}${p.quicklook ? '; preview ' + p.quicklook : ''}`, licence: 'Footprint metadata from the public catalogue' } });
}
fs.writeFileSync(path.join(R, 'layers', 'catalogue-2014.geojson'), JSON.stringify({ type: 'FeatureCollection', features: out }) + '\n');
console.log('catalogue-2014', out.length, 'features', out.filter(f => f.properties.kind !== 'cat-area').length, 'footprints');
