// The land outline for the 3D globe on the arcs page: Natural Earth 1:110m land (public domain), from world-atlas 2.0.2
// (TopoJSON), decoded to plain rings of [lon, lat] at 0.01 degree.
//   node tools/land-json.js <land-110m.json>   -> web/land-110m.json
const fs = require('fs'), path = require('path');
const T = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const { scale: [sx, sy], translate: [tx, ty] } = T.transform;
const arcs = T.arcs.map(a => { let x = 0, y = 0; return a.map(([dx, dy]) => { x += dx; y += dy; return [+(x * sx + tx).toFixed(2), +(y * sy + ty).toFixed(2)]; }); });
const arc = i => i < 0 ? arcs[~i].slice().reverse() : arcs[i];
const ring = ids => { const out = []; ids.forEach((i, k) => { const a = arc(i); out.push(...(k ? a.slice(1) : a)); }); return out; };
const polys = [];
const geo = T.objects.land;
for (const g of geo.geometries || [geo]) {
  const P = g.type === 'Polygon' ? [g.arcs] : g.arcs;
  for (const p of P) polys.push(p.map(ring));
}
const out = path.join(__dirname, '..', 'web', 'land-110m.json');
fs.writeFileSync(out, JSON.stringify({ source: 'Natural Earth 1:110m land (public domain) via world-atlas 2.0.2', polygons: polys }));
console.log('polygons', polys.length, 'bytes', fs.statSync(out).size);
