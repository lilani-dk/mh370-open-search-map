// Gaps inside the 2014-2017 search: seabed surrounded by sonar coverage that no sonar covered. Method (stated in the output):
// the coverage union is rasterised on a 0.0025 deg grid (~250 m); a morphological closing with a disc of radius R fills
// every uncovered area narrower than about 2R that is bounded by coverage; gaps = closed minus covered. Open water at the
// edge of the search is not a gap (it is not bounded). Gaps smaller than MIN km2 are left out (below the tracing accuracy).
//   node src/gaps-2014-2017.js   -> layers/atsb-2014-2017-gaps.geojson
'use strict';
const fs = require('fs'), path = require('path');
const { dp } = require('./simplify');
const OUT = path.join(__dirname, '..', 'layers');
const STEP = 0.0025, R_KM = 3, MIN = 1;                       // degrees, closing radius, minimum gap area km2
const BOX = [86, -40, 97.5, -32];                             // lon/lat bounds of the 2014-17 search
(async () => {
  const { contours } = await import('d3-contour'); const { area } = await import('@turf/area');
  const cov = JSON.parse(fs.readFileSync(path.join(OUT, 'atsb-2014-2017-all-coverage.geojson'))).features[0].geometry;
  const W = Math.round((BOX[2] - BOX[0]) / STEP), H = Math.round((BOX[3] - BOX[1]) / STEP);
  const grid = new Uint8Array(W * H);
  // scanline fill, even-odd over all rings (holes included), sampling at cell centres; row 0 = north
  const rings = (cov.type === 'Polygon' ? [cov.coordinates] : cov.coordinates).flat();
  for (let row = 0; row < H; row++) {
    const lat = BOX[3] - (row + 0.5) * STEP, xs = [];
    for (const r of rings) for (let i = 1; i < r.length; i++) {
      const [x1, y1] = r[i - 1], [x2, y2] = r[i];
      if ((y1 > lat) !== (y2 > lat)) xs.push(x1 + (lat - y1) * (x2 - x1) / (y2 - y1));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const c0 = Math.max(0, Math.ceil((xs[k] - BOX[0]) / STEP - 0.5)), c1 = Math.min(W - 1, Math.floor((xs[k + 1] - BOX[0]) / STEP - 0.5));
      for (let c = c0; c <= c1; c++) grid[row * W + c] = 1;
    }
  }
  // closing = dilate then erode with an elliptical disc (cells are narrower in longitude by cos(lat))
  const ry = Math.round(R_KM / 111.2 / STEP), rx = Math.round(R_KM / (111.2 * Math.cos(36 * Math.PI / 180)) / STEP);
  const morph = (src, grow) => {   // separable approximation: a rectangle-free disc via row spans
    const out = new Uint8Array(W * H), span = []; for (let dy = -ry; dy <= ry; dy++) span.push([dy, Math.round(rx * Math.sqrt(1 - (dy / ry) ** 2))]);
    // per-row prefix sums make each span test O(1)
    const pre = new Int32Array((W + 1) * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) pre[y * (W + 1) + x + 1] = pre[y * (W + 1) + x] + src[y * W + x];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let hit = !grow;
      for (const [dy, dx] of span) { const yy = y + dy; if (yy < 0 || yy >= H) { if (!grow) { hit = false; break; } continue; }
        const a = Math.max(0, x - dx), b = Math.min(W - 1, x + dx), n = pre[yy * (W + 1) + b + 1] - pre[yy * (W + 1) + a], full = b - a + 1;
        if (grow ? n > 0 : (n < full || a !== x - dx || b !== x + dx)) { hit = grow; break; } }
      out[y * W + x] = hit ? 1 : 0;
    }
    return out;
  };
  const closed = morph(morph(grid, true), false);
  const gap = new Float64Array(W * H); let cells = 0;
  for (let i = 0; i < W * H; i++) if (closed[i] && !grid[i]) { gap[i] = 1; cells++; }
  const mp = contours().size([W, H]).thresholds([0.5])(gap)[0];
  const toLL = ([c, r]) => [+(BOX[0] + c * STEP).toFixed(4), +(BOX[3] - r * STEP).toFixed(4)];
  const polys = mp.coordinates.map(p => p.map(r => dp(r, 0.6).map(toLL)).filter(r => r.length >= 4)).filter(p => p.length)
    .map(p => ({ p, a: area({ type: 'Polygon', coordinates: p }) / 1e6 })).filter(x => x.a >= MIN).sort((a, b) => b.a - a.a);
  const total = Math.round(polys.reduce((s, x) => s + x.a, 0));
  const feature = { type: 'Feature', geometry: { type: 'MultiPolygon', coordinates: polys.map(x => x.p) }, properties: {
    layer: 'atsb-2014-2017-gaps', search: 'ATSB-led underwater search 2014-2017', kind: 'gap', method: 'derived',
    what: `Gaps inside the 2014-2017 search: seabed bounded by coverage but not covered (${polys.length} areas of ${MIN} km2 or more)`,
    area_km2: total,
    confidence: `Derived from the coverage layers: rasterised at ~250 m, closed with a ${R_KM} km disc, so uncovered areas up to ~${2 * R_KM} km wide inside the search count; wider ones and the open edge do not. Sonar shadows inside swaths are not visible in this data. Traced layers are approximate (~100-150 m)`,
    derived_from: ['atsb-2014-2017-all-coverage (this repository)'], licence: 'CC BY 4.0' } };
  fs.writeFileSync(path.join(OUT, 'atsb-2014-2017-gaps.geojson'), JSON.stringify({ type: 'FeatureCollection', features: [feature] }) + '\n');
  console.log(`grid ${W} x ${H}, disc ${rx} x ${ry} cells; gap cells ${cells}; ${polys.length} gaps >= ${MIN} km2, total ${total.toLocaleString('en')} km2`);
  console.log('largest:', polys.slice(0, 8).map(x => `${Math.round(x.a)} km2 @ ${x.p[0][0].map(v => v.toFixed(2)).join(',')}`).join(' | '));
})().catch(e => { console.error(e); process.exit(1); });
