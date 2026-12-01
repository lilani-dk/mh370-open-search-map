// Seabed terrain for the 3D globe (Globe view, CesiumJS): heightmap tiles in Cesium's geographic tiling scheme, made from
// free data and served as static files from web/terrain/ (no Cesium ion, no keys).
//   - ETOPO 2022 v1 15 arc-second surface elevation (NOAA NCEI, public domain) for the region 0-45°S, 78-116°E
//     (nine 15-degree GeoTIFF tiles, downloaded to data/bathy/ if missing);
//   - "Southern Indian Ocean (MH370) Bathymetry 2017 150m" (Geoscience Australia, CC BY 4.0; data/bathy-ga150/bathy150.tif,
//     see src/sonar-seabed-check.js) for the finest level, inside the 2014-17 search and the 2025-27 zone.
// Levels and sample spacing (65 x 65 heights per tile, edges shared with the neighbours):
//   0-7  the whole region (level 7: 1/45.5 degree, about 2.4 km)
//   8    22-43°S, 82-106°E (about 1.2 km)
//   9    the searched areas 2014-26 with a margin (about 600 m)
//   10   the 2014-17 sonar search and the 2025-27 zone, from the 150 m survey grid (about 300 m)
// Land is set to sea level (the globe shows the seabed; exaggerated mountains would hide the lines drawn at the sea
// surface), and the seabed fades to sea level over the outer 1.5 degrees of the region, so there is no wall at its edge.
// Outside the region the globe is the smooth ellipsoid.
// Tile file web/terrain/{level}/{x}/{y}.bin: gzip of [1 (format), child mask (Cesium bits: SW 1, SE 2, NW 4, NE 8),
// then 65*65 residuals of a gradient predictor (h - (left + up - upleft)), zigzag-coded as uint16 and stored as a plane of
// low bytes then a plane of high bytes]. Heights are whole metres. Decoded in index.html (globe: SeabedTerrain).
//   node src/terrain.js
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const { rasterise } = require('./raster');
const ROOT = path.join(__dirname, '..'), D = path.join(ROOT, 'data', 'bathy'), OUT = path.join(ROOT, 'web', 'terrain');
const GA = path.join(ROOT, 'data', 'bathy-ga150', 'bathy150.tif');
const REGION = { west: 78, east: 116, north: 0, south: -45 }, TAPER = 1.5;
const BOX8 = { west: 82, east: 106, north: -22, south: -43 };
const N = 65, CS0 = 1 / 240, MAXL = 10;
const ETOPO = [];
for (const la of ['N00', 'S15', 'S30']) for (const lo of ['E075', 'E090', 'E105']) ETOPO.push(la + lo);
const url = t => `https://www.ngdc.noaa.gov/mgg/global/relief/ETOPO2022/data/15s/15s_surface_elev_gtif/ETOPO_2022_v1_15s_${t}_surface.tif`;

// Cesium GeographicTilingScheme: 2 x 1 tiles at level 0, y counted from the north
const tileRect = (L, x, y) => { const d = 180 / 2 ** L, w = -180 + x * d, n = 90 - y * d; return { w, e: w + d, n, s: n - d, d }; };
const tilesIn = (L, b) => { const d = 180 / 2 ** L, out = [];
  for (let y = Math.floor((90 - b.north) / d); y <= Math.floor((90 - b.south - 1e-9) / d); y++)
    for (let x = Math.floor((b.west + 180) / d); x <= Math.floor((b.east + 180 - 1e-9) / d); x++) out.push([x, y]);
  return out; };

(async () => {
  const { fromFile } = await import('geotiff');
  fs.mkdirSync(D, { recursive: true });
  // 1. the 15" master grid for the region (pixel centres at west + (c + .5) * CS0), land set to 0
  const W0 = Math.round((REGION.east - REGION.west) / CS0), H0 = Math.round((REGION.north - REGION.south) / CS0);
  const g0 = new Int16Array(W0 * H0);
  for (const t of ETOPO) {
    const f = path.join(D, path.basename(url(t)));
    if (!fs.existsSync(f)) { console.log('download', t); const r = await fetch(url(t)); if (!r.ok) throw new Error(url(t) + ' ' + r.status); fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); }
    const im = await (await fromFile(f)).getImage(), [ox, oy] = im.getOrigin();
    const c0 = Math.max(0, Math.round((REGION.west - ox) / CS0)), c1 = Math.min(im.getWidth(), Math.round((REGION.east - ox) / CS0));
    const r0 = Math.max(0, Math.round((oy - REGION.north) / CS0)), r1 = Math.min(im.getHeight(), Math.round((oy - REGION.south) / CS0));
    if (c1 <= c0 || r1 <= r0) continue;
    const [v] = await im.readRasters({ window: [c0, r0, c1, r1] }), w = c1 - c0;
    const dc = Math.round((ox + c0 * CS0 - REGION.west) / CS0), dr = Math.round((REGION.north - (oy - r0 * CS0)) / CS0);
    for (let r = 0; r < r1 - r0; r++) for (let c = 0; c < w; c++) { const h = v[r * w + c]; g0[(dr + r) * W0 + dc + c] = h > -20000 && h < 0 ? Math.round(h) : 0; }
    console.log('read', t);
  }
  // 2. a pyramid of 2 x 2 means
  const mips = [{ g: g0, W: W0, H: H0, cs: CS0 }];
  while (mips.length < 9) { const p = mips[mips.length - 1], W = Math.ceil(p.W / 2), H = Math.ceil(p.H / 2), g = new Float32Array(W * H);
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) { let s = 0, n = 0;
      for (let dr = 0; dr < 2; dr++) for (let dc = 0; dc < 2; dc++) { const rr = 2 * r + dr, cc = 2 * c + dc; if (rr < p.H && cc < p.W) { s += p.g[rr * p.W + cc]; n++; } }
      g[r * W + c] = s / n; }
    mips.push({ g, W, H, cs: p.cs * 2 }); }
  const bil = (m, lon, lat) => {
    const fx = Math.min(m.W - 1, Math.max(0, (lon - REGION.west) / m.cs - .5)), fy = Math.min(m.H - 1, Math.max(0, (REGION.north - lat) / m.cs - .5));
    const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(m.W - 1, x0 + 1), y1 = Math.min(m.H - 1, y0 + 1), ax = fx - x0, ay = fy - y0, g = m.g, W = m.W;
    return (g[y0 * W + x0] * (1 - ax) + g[y0 * W + x1] * ax) * (1 - ay) + (g[y1 * W + x0] * (1 - ax) + g[y1 * W + x1] * ax) * ay;
  };
  const taper = (lon, lat) => { const d = Math.min(lon - REGION.west, REGION.east - lon, REGION.north - lat, lat - REGION.south);
    if (d <= 0) return 0; if (d >= TAPER) return 1; const t = d / TAPER; return t * t * (3 - 2 * t); };
  const etopoTile = (L, x, y) => {   // 65 x 65 heights, north row first
    const R = tileRect(L, x, y), sp = R.d / (N - 1), h = new Int16Array(N * N);
    let k = 0; while (k + 1 < mips.length && mips[k + 1].cs <= sp) k++;
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const lon = R.w + c * sp, lat = R.n - r * sp, t = taper(lon, lat);
      h[r * N + c] = t ? Math.round(t * bil(mips[k], lon, lat)) : 0; }
    return h;
  };

  // 3. which tiles at which level
  const sets = [];
  for (let L = 0; L <= 7; L++) sets[L] = new Map(tilesIn(L, REGION).map(([x, y]) => [x + ',' + y, [x, y]]));
  sets[8] = new Map(tilesIn(8, BOX8).map(([x, y]) => [x + ',' + y, [x, y]]));
  const layer = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'layers', f), 'utf8')).features.map(x => x.geometry).filter(g => g && /Polygon/.test(g.type));
  const STEP = .05, SB = [80, -45, 110, -20];   // [west, south, east, north]
  const foot = (files, pad) => { const R = rasterise(files.flatMap(layer), SB, STEP), out = new Uint8Array(R.W * R.H), k = Math.round(pad / STEP);
    for (let r = 0; r < R.H; r++) for (let c = 0; c < R.W; c++) if (R.grid[r * R.W + c])
      for (let dr = -k; dr <= k; dr++) for (let dc = -k; dc <= k; dc++) { const rr = r + dr, cc = c + dc; if (rr >= 0 && rr < R.H && cc >= 0 && cc < R.W) out[rr * R.W + cc] = 1; }
    return { ...R, grid: out }; };
  const hits = (F, R) => { for (let lat = R.s + STEP / 2; lat < R.n; lat += STEP) for (let lon = R.w + STEP / 2; lon < R.e; lon += STEP) {
    const c = Math.floor((lon - SB[0]) / STEP), r = Math.floor((SB[3] - lat) / STEP); if (c >= 0 && c < F.W && r >= 0 && r < F.H && F.grid[r * F.W + c]) return true; } return false; };
  const F9 = foot(['atsb-2014-2017-all-coverage.geojson', 'oi-2018-coverage-traced.geojson', 'oi-2018-sites.geojson', 'oi-2025-zone.geojson'], .3);
  const F10 = foot(['atsb-2014-2017-all-coverage.geojson', 'oi-2025-zone.geojson'], .1);
  const under = (L, x, y) => sets[L - 1].has((x >> 1) + ',' + (y >> 1));
  sets[9] = new Map(tilesIn(9, BOX8).filter(([x, y]) => under(9, x, y) && hits(F9, tileRect(9, x, y))).map(([x, y]) => [x + ',' + y, [x, y]]));
  const cand10 = tilesIn(10, BOX8).filter(([x, y]) => under(10, x, y) && hits(F10, tileRect(10, x, y)));
  console.log('tiles per level', sets.map(s => s.size).join(' '), '+ level 10 candidates', cand10.length);

  // 4. level 10 from the 150 m survey grid (EPSG:3857), the ETOPO value where it has no data
  const gaImg = fs.existsSync(GA) ? await (await fromFile(GA)).getImage() : null;
  const t10 = new Map();
  if (gaImg) {
    const [gx, gy] = gaImg.getOrigin(), [gr] = gaImg.getResolution(), GW = gaImg.getWidth(), GH = gaImg.getHeight(), RM = 6378137, deg = Math.PI / 180;
    const px = (lon, lat) => [(RM * lon * deg - gx) / gr - .5, (gy - RM * Math.log(Math.tan(Math.PI / 4 + lat * deg / 2))) / gr - .5];
    let done = 0;
    for (const [x, y] of cand10) {
      const R = tileRect(10, x, y), sp = R.d / (N - 1), base = etopoTile(10, x, y);
      const [ax, ay] = px(R.w, R.n), [bx, by] = px(R.e, R.s);
      const x0 = Math.max(0, Math.floor(ax) - 2), y0 = Math.max(0, Math.floor(ay) - 2), x1 = Math.min(GW, Math.ceil(bx) + 3), y1 = Math.min(GH, Math.ceil(by) + 3);
      if (x1 <= x0 || y1 <= y0) continue;
      const [v] = await gaImg.readRasters({ window: [x0, y0, x1, y1] }), w = x1 - x0, hh = y1 - y0;
      const ok = q => q > -12000 && q < 1e4;
      const h = new Int16Array(N * N); let good = 0;
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        const lon = R.w + c * sp, lat = R.n - r * sp; let [fx, fy] = px(lon, lat); fx -= x0; fy -= y0;
        // mean of the 2 x 2 survey cells around the sample (cells are 150 m, samples about 300 m apart)
        const cx = Math.floor(fx), cy = Math.floor(fy); let s = 0, n = 0;
        for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) { const xx = cx + dx, yy = cy + dy; if (xx >= 0 && xx < w && yy >= 0 && yy < hh) { const q = v[yy * w + xx]; if (ok(q)) { s += q; n++; } } }
        const i = r * N + c; if (n) { h[i] = Math.round(Math.min(0, s / n) * taper(lon, lat)); good++; } else h[i] = base[i];
      }
      if (good / (N * N) >= .3) t10.set(x + ',' + y, h);
      if (++done % 100 === 0) console.log('level 10', done, '/', cand10.length, 'kept', t10.size);
    }
  } else console.log('no', GA, ': level 10 skipped');
  sets[10] = new Map([...t10.keys()].map(k => [k, k.split(',').map(Number)]));

  // 5. write
  fs.rmSync(OUT, { recursive: true, force: true });
  const enc = (h, mask) => {
    const buf = Buffer.alloc(2 + 2 * N * N); buf[0] = 1; buf[1] = mask;
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const i = r * N + c;
      const p = r && c ? h[i - 1] + h[i - N] - h[i - N - 1] : c ? h[i - 1] : r ? h[i - N] : 0, e = h[i] - p, z = e >= 0 ? 2 * e : -2 * e - 1;
      buf[2 + i] = z & 255; buf[2 + N * N + i] = z >> 8; }
    return zlib.gzipSync(buf, { level: 9 });
  };
  let bytes = 0, files = 0; const per = [];
  for (let L = 0; L <= MAXL; L++) { let b = 0;
    for (const [k, [x, y]] of sets[L]) {
      let mask = 0; const nx = sets[L + 1];
      if (nx) { if (nx.has(`${2 * x},${2 * y + 1}`)) mask |= 1; if (nx.has(`${2 * x + 1},${2 * y + 1}`)) mask |= 2; if (nx.has(`${2 * x},${2 * y}`)) mask |= 4; if (nx.has(`${2 * x + 1},${2 * y}`)) mask |= 8; }
      const h = L === 10 ? t10.get(k) : etopoTile(L, x, y), z = enc(h, mask), d = path.join(OUT, String(L), String(x));
      fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, y + '.bin'), z); b += z.length; files++;
    }
    per.push({ level: L, tiles: sets[L].size, bytes: b, spacing_m: Math.round(180 / 2 ** L / (N - 1) * 111320) }); bytes += b;
  }
  const meta = { format: 'mh370-heightmap-1', tileSize: N, tilingScheme: 'geographic (Cesium), y from the north', maxLevel: MAXL, region: REGION, taper_deg: TAPER,
    roots: [...sets[0].values()], land: 'set to sea level', levels: per, files, bytes, built: new Date().toISOString().slice(0, 10),
    sources: ['ETOPO 2022 v1 15 arc-second surface elevation, NOAA NCEI, doi:10.25921/fd45-gt74 (public domain)',
      'Southern Indian Ocean (MH370) Bathymetry 2017 150m, Geoscience Australia (CC BY 4.0), level 10 only'] };
  fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(meta, null, 1) + '\n');
  for (const p of per) console.log(`level ${p.level}: ${p.tiles} tiles, ${(p.bytes / 1024).toFixed(0)} KB, ~${p.spacing_m} m`);
  console.log(`web/terrain: ${files} files, ${(bytes / 1048576).toFixed(1)} MB`);
})().catch(e => { console.error(e); process.exit(1); });
