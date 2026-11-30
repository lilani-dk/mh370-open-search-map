// Seabed slope for the search region from ETOPO 2022 (15 arc-second, NOAA NCEI; in the MH370 area it carries the
// 2014-17 survey bathymetry through GEBCO). Downloads two 15-degree GeoTIFF tiles from NCEI if needed, then writes
// data/bathy/slope.f32 (degrees, float32, rows north->south) + slope.json (grid header) and prints how the 2014-17
// coverage and the 2018 site boxes split by slope class.
//   node src/slope.js
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), D = path.join(ROOT, 'data', 'bathy');
const TILES = ['S15E075', 'S15E090', 'S30E075', 'S30E090'].map(t => ({ t, url: `https://www.ngdc.noaa.gov/mgg/global/relief/ETOPO2022/data/15s/15s_surface_elev_gtif/ETOPO_2022_v1_15s_${t}_surface.tif` }));
const REGION = { west: 85, east: 102, north: -24, south: -42 };   // the residual model box
(async () => {
  fs.mkdirSync(D, { recursive: true });
  const { fromFile } = await import('geotiff');
  const CS = 15 / 3600, NC = Math.round((REGION.east - REGION.west) / CS), NR = Math.round((REGION.north - REGION.south) / CS);
  const X0 = REGION.west, Y0 = REGION.south;
  const z = new Float32Array(NC * NR).fill(NaN);
  for (const { t, url } of TILES) {
    const f = path.join(D, url.split('/').pop());
    if (!fs.existsSync(f)) { const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); }
    const im = await (await fromFile(f)).getImage(); const [ox, oy] = im.getOrigin();
    const c0 = Math.max(0, Math.round((REGION.west - ox) / CS)), c1 = Math.min(im.getWidth(), Math.round((REGION.east - ox) / CS));
    const r0 = Math.max(0, Math.round((oy - REGION.north) / CS)), r1 = Math.min(im.getHeight(), Math.round((oy - REGION.south) / CS));
    if (c1 <= c0 || r1 <= r0) continue;
    const [v] = await im.readRasters({ window: [c0, r0, c1, r1] }); const w = c1 - c0;
    const dc = Math.round((ox + c0 * CS - REGION.west) / CS);
    const dr = Math.round((REGION.north - (oy - r0 * CS)) / CS);
    for (let r = 0; r < r1 - r0; r++) for (let c = 0; c < w; c++) z[(dr + r) * NC + dc + c] = v[r * w + c];
  }
  const yTop = Y0 + NR * CS;   // rows run north -> south
  const slope = new Float32Array(NC * NR);
  for (let r = 1; r < NR - 1; r++) { const lat = yTop - (r + 0.5) * CS, dx = CS * 111320 * Math.cos(lat * Math.PI / 180), dy = CS * 110574;
    for (let c = 1; c < NC - 1; c++) { const k = r * NC + c; const gx = (z[k + 1] - z[k - 1]) / (2 * dx), gy = (z[k - NC] - z[k + NC]) / (2 * dy); slope[k] = Math.atan(Math.hypot(gx, gy)) * 180 / Math.PI; } }
  fs.writeFileSync(path.join(D, 'slope.f32'), Buffer.from(slope.buffer));
  fs.writeFileSync(path.join(D, 'slope.json'), JSON.stringify({ ncols: NC, nrows: NR, west: X0, north: yTop, cellsize: CS, source: 'ETOPO 2022 v1 15s (NOAA NCEI), tiles ' + TILES.map(x => x.url).join(' ') }));
  // how the searched areas split by slope
  const { rasterise } = require('./raster');
  const box = [X0, Y0, X0 + NC * CS, yTop];
  const CL = [0, 2, 5, 10, 15, 20, 90];
  for (const f of ['atsb-2014-2017-all-coverage.geojson', 'oi-2018-sites.geojson']) {
    const g = JSON.parse(fs.readFileSync(path.join(ROOT, 'layers', f)));
    const R = rasterise(g.features.map(x => x.geometry), box, CS);   // same grid as the slope (rows north -> south)
    const n = new Array(CL.length - 1).fill(0); let tot = 0;
    for (let k = 0; k < R.W * R.H; k++) if (R.grid[k]) { const s = slope[k]; for (let j = 0; j < CL.length - 1; j++) if (s >= CL[j] && s < CL[j + 1]) { n[j]++; break; } tot++; }
    console.log(f, 'cells', tot, CL.slice(0, -1).map((a, j) => `${a}-${CL[j + 1]} deg: ${(100 * n[j] / tot).toFixed(1)}%`).join(', '));
  }
})().catch(e => { console.error(e); process.exit(1); });
