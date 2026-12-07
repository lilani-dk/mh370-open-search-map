// Seabed depth contours (Map aids, owner 2026-12-07): isobaths every 500 m (1,000 m lines bold, 500 m lines in between)
// for 45°S-15°N, 75-120°E (the flight, the 7th arc and every search area; the globe's seabed region and the Malacca
// Strait / South China Sea end of the flight), written to layers/depth-contours.geojson.
//   - Depths: ETOPO 2022 v1 15 arc-second surface elevation (NOAA NCEI, public domain, doi:10.25921/fd45-gt74), the same
//     tiles as the globe's seabed (src/terrain.js; data/bathy/, downloaded if missing). In the open ocean ETOPO 2022
//     carries the GEBCO grid (GEBCO_2022 and the multibeam surveys in it, including the 2014-17 MH370 search).
//   - Method: 4 x 4 mean to 1 arc-minute (~1.8 km), then a 3 x 3 mean to take out single-cell noise; d3-contour (marching
//     squares, linear interpolation) on the depth; the contour rings are cut where they run along the edge of the grid, so
//     only real isobaths are left; Douglas-Peucker at 0.003° (~300 m); closed rings under 0.05° (~5 km) across are left out. Land is depth 0 (the coast is not a contour).
//   - Each line has depth_m; the 500 m lines (not multiples of 1,000) have "web_from": "mid", so the zoomed-out copy
//     (web/lo, src/build-web.js) has the 1,000 m lines only; build-web.js simplifies each copy with the collection's
//     "web" settings (lines shorter than "min" left out of that copy).
//   node src/depth-contours.js
'use strict';
const fs = require('fs'), path = require('path');
const { dp, dpOpen } = require('./simplify');
const ROOT = path.join(__dirname, '..'), D = path.join(ROOT, 'data', 'bathy'), OUT = path.join(ROOT, 'layers', 'depth-contours.geojson');
const R = { west: 75, east: 120, north: 15, south: -45 }, CS0 = 1 / 240, K = 4, CS = CS0 * K;
const LEVELS = []; for (let d = 500; d <= 7500; d += 500) LEVELS.push(d);
const TILES = []; for (const la of ['N15', 'N00', 'S15', 'S30']) for (const lo of ['E075', 'E090', 'E105']) TILES.push(la + lo);
const url = t => `https://www.ngdc.noaa.gov/mgg/global/relief/ETOPO2022/data/15s/15s_surface_elev_gtif/ETOPO_2022_v1_15s_${t}_surface.tif`;

(async () => {
  const { fromFile } = await import('geotiff'), { contours } = await import('d3-contour');
  fs.mkdirSync(D, { recursive: true });
  // 1. depth (m, positive down; land 0) on a 30" grid, cell centres at west + (c + .5) * CS
  const W = Math.round((R.east - R.west) / CS), H = Math.round((R.north - R.south) / CS), sum = new Float64Array(W * H), n = new Uint8Array(W * H);
  for (const t of TILES) {
    const f = path.join(D, path.basename(url(t)));
    if (!fs.existsSync(f)) { console.log('download', t); const r = await fetch(url(t)); if (!r.ok) throw new Error(url(t) + ' ' + r.status); fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); }
    const im = await (await fromFile(f)).getImage(), [ox, oy] = im.getOrigin();
    const c0 = Math.max(0, Math.round((R.west - ox) / CS0)), c1 = Math.min(im.getWidth(), Math.round((R.east - ox) / CS0));
    const r0 = Math.max(0, Math.round((oy - R.north) / CS0)), r1 = Math.min(im.getHeight(), Math.round((oy - R.south) / CS0));
    if (c1 <= c0 || r1 <= r0) continue;
    const [v] = await im.readRasters({ window: [c0, r0, c1, r1] }), w = c1 - c0;
    const dc = Math.round((ox + c0 * CS0 - R.west) / CS0), dr = Math.round((R.north - (oy - r0 * CS0)) / CS0);
    for (let r = 0; r < r1 - r0; r++) for (let c = 0; c < w; c++) { const h = v[r * w + c], gi = ((dr + r) / K | 0) * W + ((dc + c) / K | 0);
      sum[gi] += h > -20000 && h < 0 ? -h : 0; n[gi]++; }
    console.log('read', t);
  }
  const g = new Float64Array(W * H); for (let i = 0; i < g.length; i++) g[i] = n[i] ? sum[i] / n[i] : 0;
  const s = new Float64Array(W * H);   // 3 x 3 mean
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) { let a = 0, k = 0;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const rr = r + dr, cc = c + dc; if (rr >= 0 && rr < H && cc >= 0 && cc < W) { a += g[rr * W + cc]; k++; } }
    s[r * W + c] = a / k; }
  // 2. contours; grid units: x 0..W from the west, y 0..H from the north
  const edge = ([x, y]) => x <= 0 || x >= W || y <= 0 || y >= H;
  const ll = ([x, y]) => [+(R.west + x * CS).toFixed(4), +(R.north - y * CS).toFixed(4)];
  const features = [];
  for (const d of LEVELS) {
    const mp = contours().size([W, H]).thresholds([d])(s)[0], lines = [];
    for (const poly of mp.coordinates) for (const ring of poly) {   // cut each ring where it runs along the grid edge
      let cur = [], first = null; const start = lines.length;
      for (const p of ring) { if (edge(p)) { if (cur.length > 1) { lines.push(cur); first ??= cur; } cur = []; } else cur.push(ll(p)); }
      // a ring that starts inside a piece: its last piece and its first are one line
      if (first && cur.length && !edge(ring[0]) && lines[start] === first) lines[start] = cur.concat(first.slice(1));
      else if (cur.length > 1) lines.push(cur);
    }
    // closed rings (a seamount, a deep) are simplified as rings; rings under ~5 km across (a few grid cells) are left out
    const closed = l => l[0][0] === l.at(-1)[0] && l[0][1] === l.at(-1)[1];
    const span = l => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of l) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return Math.max(x1 - x0, y1 - y0); };
    const out = lines.filter(l => !closed(l) || span(l) >= 0.05).map(l => closed(l) ? dp(l, 0.003) : dpOpen(l, 0.003)).filter(l => l.length > (closed(l) ? 3 : 1));
    if (!out.length) continue;
    features.push({ type: 'Feature', properties: { kind: 'isobath', depth_m: d, label: d.toLocaleString('en') + ' m', ...(d % 1000 && { web_from: 'mid' }) },
      geometry: { type: 'MultiLineString', coordinates: out } });
    console.log(d, 'm:', out.length, 'lines,', out.reduce((a, l) => a + l.length, 0), 'points');
  }
  fs.writeFileSync(OUT, JSON.stringify({ type: 'FeatureCollection', name: 'depth-contours',
    source: 'ETOPO 2022 v1 15 arc-second surface elevation, NOAA National Centers for Environmental Information (2022), doi:10.25921/fd45-gt74; in the open ocean from the GEBCO grid (GEBCO Compilation Group)',
    licence: 'Public domain (US Government work, NOAA NCEI); credit NOAA NCEI ETOPO 2022 and GEBCO',
    method: 'src/depth-contours.js: 1 arc-minute mean grid, 3 x 3 smoothing, d3-contour isobaths every 500 m, edge pieces and rings under 5 km removed, Douglas-Peucker 0.003°',
    // copies for the viewer (src/build-web.js): line simplification and the smallest line kept, per copy, in degrees
    web: { eps: { lo: 0.015, mid: 0.008, hi: 0.005 }, min: { lo: 0.3, mid: 0.12, hi: 0.08 } },
    features }) + '\n');
  console.log((fs.statSync(OUT).size / 1048576).toFixed(1), 'MB');
})();
