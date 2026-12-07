// Display copies of the layers for the web viewer. The files in layers/ are the data (full detail); the viewer loads lighter
// copies so the map stays fast: web/lo/ for the zoomed-out view (simplified to ~1 km, coordinates to ~100 m), web/mid/ (~200 m)
// and web/hi/ for close-ups (~50 m, coordinates to ~10 m); from zoom 12 the viewer loads layers/ itself. Polygons and holes
// smaller than a level's "min" are left out of that copy only.
//   node src/build-web.js
'use strict';
const fs = require('fs'), path = require('path');
const { dp, dpOpen } = require('./simplify');
const IN = path.join(__dirname, '..', 'layers'), OUT = path.join(__dirname, '..', 'web');
// eps: simplification tolerance; dec: decimals kept; min: rings (polygons or holes) smaller than this in both directions are
// left out of that copy (about 2 screen pixels at the zooms it is shown at). All in degrees.
const LEVELS = { lo: { eps: 0.01, dec: 3, min: 0.02 }, mid: { eps: 0.002, dec: 4, min: 0.005 }, hi: { eps: 0.0005, dec: 4, min: 0.001 } };

// A collection can set its own copies (owner 2026-12-07, depth contours): "web": { "eps": { lo, mid, hi }, "min": { lo, mid,
// hi } } (line tolerance and smallest line kept, degrees), and a feature "web_from": "mid" or "hi" is left out of the
// lighter copies before that one.
const ORDER = ['lo', 'mid', 'hi'];
const lineSpan = l => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of l) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return Math.max(x1 - x0, y1 - y0); };
// a line that closes on itself (a full satellite arc) has a zero-length start-end baseline: simplify it as a ring
const line = (l, eps) => { const a = l[0], b = l[l.length - 1]; return a[0] === b[0] && a[1] === b[1] ? dp(l, eps) : dpOpen(l, eps); };
function simplifyGeom(g, eps, dec, min, own) {
  const f = 10 ** dec, r = c => c.map(v => Math.round(v * f) / f);
  // drop repeated points after rounding, keep the ring closed
  const clean = ring => { const o = []; for (const p of ring.map(r)) if (!o.length || o.at(-1)[0] !== p[0] || o.at(-1)[1] !== p[1]) o.push(p); return o; };
  const small = rg => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of rg) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return x1 - x0 < min && y1 - y0 < min; };
  const ring = rg => { if (min && small(rg)) return null; const s = clean(dp(rg, eps)); return s.length >= 4 ? s : null; };
  const poly = p => { const o = ring(p[0]); return o ? [o, ...p.slice(1).map(ring).filter(Boolean)] : null; };
  switch (g.type) {
    case 'Polygon': { const p = poly(g.coordinates); return p && { type: 'Polygon', coordinates: p }; }
    case 'MultiPolygon': { const ps = g.coordinates.map(poly).filter(Boolean); return ps.length ? { type: 'MultiPolygon', coordinates: ps } : null; }
    case 'LineString': return { type: 'LineString', coordinates: clean(line(g.coordinates, own ? own.eps : eps / 5)) };
    case 'MultiLineString': { const ls = g.coordinates.filter(l => !own || lineSpan(l) >= own.min).map(l => clean(line(l, own ? own.eps : eps / 5))).filter(l => l.length > 1);
      return ls.length ? { type: 'MultiLineString', coordinates: ls } : null; }
    default: return g;
  }
}
const count = g => { let n = 0; const w = c => typeof c[0] === 'number' ? n++ : c.forEach(w); w(g.coordinates); return n; };

for (const lv of Object.keys(LEVELS)) fs.mkdirSync(path.join(OUT, lv), { recursive: true });
for (const file of fs.readdirSync(IN).filter(f => f.endsWith('.geojson')).sort()) {
  const src = JSON.parse(fs.readFileSync(path.join(IN, file), 'utf8'));
  const line = [file];
  for (const [lv, { eps, dec, min }] of Object.entries(LEVELS)) {
    // A multipolygon is split into one feature per polygon, so the viewer can skip those outside the screen; its properties
    // are then stored once, in the collection's "shared" list (a GeoJSON foreign member), and each part points to it.
    const own = src.web && { eps: src.web.eps[lv], min: src.web.min[lv] };
    const shared = []; const features = src.features.filter(ft => !ft.properties.web_from || ORDER.indexOf(ft.properties.web_from) <= ORDER.indexOf(lv))
      .map(ft => ({ ...ft, geometry: simplifyGeom(ft.geometry, eps, dec, min, own) })).filter(ft => ft.geometry)
      .flatMap(ft => { if (ft.geometry.type !== 'MultiPolygon') return [ft]; const s = shared.push(ft.properties) - 1;
        return ft.geometry.coordinates.map(c => ({ type: 'Feature', properties: { shared: s }, geometry: { type: 'Polygon', coordinates: c } })); });
    const out = JSON.stringify({ type: 'FeatureCollection', ...(shared.length && { shared }), features });
    fs.writeFileSync(path.join(OUT, lv, file.replace(/\.geojson$/, '.json')), out + '\n');
    line.push(`${lv} ${features.reduce((s, f) => s + count(f.geometry), 0)} pts ${(out.length / 1024).toFixed(0)} KB`);
  }
  console.log(line.join('  |  '));
}
