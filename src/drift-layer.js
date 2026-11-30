// Map layer for the open drift test (src/drift.js): the 7th arc from 20 to 40 S in 0.5-degree pieces, each with how well
// a crash there explains where and when the debris was found (mean of the three seed runs), and the comparison numbers.
//   node src/drift-layer.js   (after: DRIFT_OUT=drift-seed11.json DRIFT_CFG='{"per_start":400,"lat_step":0.5,"seed":11}' node src/drift.js, same for 22, 33)
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), S = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'sources', f)));
const runs = ['drift-seed11.json', 'drift-seed22.json', 'drift-seed33.json'].map(S);
const arc = JSON.parse(fs.readFileSync(path.join(ROOT, 'layers', 'arc7.geojson'))).features.find(f => f.properties.layer === 'arc7-atsb-reference').geometry.coordinates;
const rows = runs[0].rows.map((r, i) => ({ lat: r.lat, post: runs.reduce((a, x) => a + x.rows[i].posterior, 0) / runs.length, reached: r.finds_reached, wa: r.share_to_WA }));
const max = Math.max(...rows.map(r => r.post));
const features = rows.map(r => {
  const seg = arc.filter(([, y]) => y >= r.lat - 0.25 && y <= r.lat + 0.25);
  if (seg.length < 2) return null;
  return { type: 'Feature', geometry: { type: 'LineString', coordinates: seg.map(([x, y]) => [+x.toFixed(3), +y.toFixed(3)]) }, properties: {
    layer: 'drift-arc', kind: 'drift-segment', what: `Debris drift fit: arc at ${(-r.lat).toFixed(1)}°S`, share: +r.post.toFixed(4), relative: +(r.post / max).toFixed(3),
    finds_reached: `${r.reached} of ${runs[0].finds.length}`, share_to_wa_coast: `${(100 * r.wa).toFixed(1)}%`,
    method: 'derived', confidence: 'Our open model (OSCAR currents, MERRA-2 wind, windage 0.5-2.5%). It agrees with Nesterov (2018: 25.5-30.5 S) and disagrees with CSIRO (35.6 S), whose model also used flaperon drift tests and the Pleiades images. Debris finds only; the 2014 aerial search is not in it (see sources/drift.md)',
    source: 'src/drift.js, sources/drift-seed11/22/33.json; currents NASA PO.DAAC OSCAR v2; wind NASA GES DISC MERRA-2', licence: 'CC BY 4.0' } };
}).filter(Boolean);
fs.writeFileSync(path.join(ROOT, 'layers', 'drift-arc.geojson'), JSON.stringify({ type: 'FeatureCollection', features }) + '\n');
console.log(features.length, 'segments; peak', rows.find(r => r.post === max).lat);
