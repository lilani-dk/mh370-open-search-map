// "Where could each piece have come from?" For every debris find, the paths of model particles that actually reached it
// (src/drift.js with DRIFT_PATHS, up to 300 per find). Draws the most typical path (the medoid: the path closest on
// average to all others) and up to 4 different alternatives, each from where it left the 7th arc to the find.
// These are model paths, not observed tracks.
//   DRIFT_PATHS=data/drift-paths.json DRIFT_CFG='{"per_start":400,"lat_step":0.5,"seed":11}' node src/drift.js && node src/drift-paths.js
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const D = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'drift-paths.json')));
const SRC = JSON.parse(fs.readFileSync(path.join(ROOT, 'sources', 'likely-estimates.json'))).debris;
const N = 24, rad = Math.PI / 180;
const { dpOpen } = require('./simplify');
// for drawing: a 2-week running mean (7 points, 2 days apart) takes out the random-walk jitter, then simplify to ~5 km
const smooth = p => { const out = p.map((_, i) => { const a = Math.max(0, i - 3), b = Math.min(p.length - 1, i + 3); let x = 0, y = 0; for (let k = a; k <= b; k++) { x += p[k][0]; y += p[k][1]; } return [x / (b - a + 1), y / (b - a + 1)]; }); out[0] = p[0]; out[out.length - 1] = p[p.length - 1]; return dpOpen(out, 0.05).map(([x, y]) => [+x.toFixed(2), +y.toFixed(2)]); };
const resample = p => { const L = [0]; for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot((p[i][0] - p[i - 1][0]) * Math.cos(p[i][1] * rad), p[i][1] - p[i - 1][1]));
  const T = L[L.length - 1] || 1, out = []; let j = 0;
  for (let k = 0; k < N; k++) { const t = T * k / (N - 1); while (j < p.length - 2 && L[j + 1] < t) j++; const a = (t - L[j]) / ((L[j + 1] - L[j]) || 1); out.push([p[j][0] + a * (p[j + 1][0] - p[j][0]), p[j][1] + a * (p[j + 1][1] - p[j][1])]); }
  return out; };
const dist = (a, b) => { let s = 0; for (let k = 0; k < N; k++) s += Math.hypot((a[k][0] - b[k][0]) * Math.cos(a[k][1] * rad), a[k][1] - b[k][1]); return s / N * 111.2; };
const features = [];
for (const f of D) {
  const meta = SRC.find(d => d.id === f.id) || {};
  if (!f.paths.length) { console.log(f.id, 'no particle reached it'); continue; }
  const R = f.paths.map(p => resample(p.path));
  const avg = R.map((a, i) => R.reduce((s, b, j) => s + (i === j ? 0 : dist(a, b)), 0) / Math.max(1, R.length - 1));
  const med = avg.indexOf(Math.min(...avg));
  // alternatives: farthest-point picks from the medoid, so they show the spread
  const pick = [med]; while (pick.length < Math.min(5, R.length)) { let bi = -1, bd = -1; for (let i = 0; i < R.length; i++) { if (pick.includes(i)) continue; const d = Math.min(...pick.map(k => dist(R[i], R[k]))); if (d > bd) { bd = d; bi = i; } } pick.push(bi); }
  const lats = f.paths.map(p => p.lat).sort((a, b) => a - b), q = v => lats[Math.floor(v * (lats.length - 1))];
  for (const [k, i] of pick.entries()) { const p = f.paths[i];
    features.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: smooth(p.path) }, properties: {
      layer: 'drift-paths', kind: 'drift-path', typical: k === 0, what: `${k === 0 ? 'Typical model path' : 'Alternative model path'} to: ${meta.item || f.id}`,
      find: `${meta.place || ''}${meta.country ? ', ' + meta.country : ''} (found ${meta.found || ''})`, left_arc_at: `${(-p.lat).toFixed(1)}°S, ${p.off} km from the arc`,
      days_adrift: p.days, windage: `${(100 * p.wnd).toFixed(1)}% of the wind`,
      arc_range_of_all_paths: `${(-q(0.9)).toFixed(1)}-${(-q(0.1)).toFixed(1)}°S (middle 80% of ${f.paths.length} paths that reached it)`,
      method: 'derived', confidence: 'A path of a model particle that reached this find in our open drift model (src/drift.js). Not an observed track; many different paths reach each find',
      source: 'src/drift.js (OSCAR v2 currents, MERRA-2 wind), src/drift-paths.js', licence: 'CC BY 4.0' } }); }
  console.log(f.id, f.paths.length, 'paths; typical start', (-f.paths[med].lat).toFixed(1) + 'S', '| middle 80%', (-q(0.9)).toFixed(1) + '-' + (-q(0.1)).toFixed(1) + 'S');
}
fs.writeFileSync(path.join(ROOT, 'layers', 'drift-paths.geojson'), JSON.stringify({ type: 'FeatureCollection', features }) + '\n');
console.log(features.length, 'lines');
