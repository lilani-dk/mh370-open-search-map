// Land/sea grid for routing the search ships by sea (src/sea-route.js). Downloads Natural Earth 10m land and 10m minor
// islands (public domain, naturalearthdata.com, via github.com/nvkelso/natural-earth-vector, tag v5.1.2) and rasterises
// them to a bitmask: a cell is land when its centre lies inside a land or island polygon. Rows run north to south, columns
// west to east, one bit per cell (1 = land, most significant bit first), gzipped.
//   node tools/make-sea-mask.js [cacheDir]   -> sources/sea-mask.bin + sources/sea-mask.json
// The downloads are kept in cacheDir (default: the system temp folder); only the mask is committed.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), zlib = require('zlib'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
const TAG = 'v5.1.2';
const FILES = ['ne_10m_land', 'ne_10m_minor_islands'];
const URL = f => `https://raw.githubusercontent.com/nvkelso/natural-earth-vector/${TAG}/geojson/${f}.geojson`;
const B = { west: 20, east: 160, south: -60, north: 30 };   // where the ships go (and GFW is asked about)
const RES = 0.025;                                           // degrees per cell (~2.8 km)
const W = Math.round((B.east - B.west) / RES), H = Math.round((B.north - B.south) / RES);

async function get(f, dir) {
  const p = path.join(dir, `${f}-${TAG}.geojson`);
  if (!fs.existsSync(p)) {
    const r = await fetch(URL(f)); if (!r.ok) throw new Error(`${f}: HTTP ${r.status}`);
    fs.writeFileSync(p, Buffer.from(await r.arrayBuffer()));
  }
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

// even-odd scanline fill of one polygon (outer ring + holes) at the cell centres
function fill(grid, rings) {
  let y0 = 90, y1 = -90; for (const r of rings) for (const [, y] of r) { if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const r0 = Math.max(0, Math.ceil((B.north - y1) / RES - 0.5)), r1 = Math.min(H - 1, Math.floor((B.north - y0) / RES - 0.5));
  for (let row = r0; row <= r1; row++) {
    const lat = B.north - (row + 0.5) * RES, xs = [];
    for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [xi, yi] = r[i], [xj, yj] = r[j];
      if ((yi > lat) !== (yj > lat)) xs.push(xi + (lat - yi) / (yj - yi) * (xj - xi));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const c0 = Math.max(0, Math.ceil((xs[k] - B.west) / RES - 0.5)), c1 = Math.min(W - 1, Math.floor((xs[k + 1] - B.west) / RES - 0.5));
      for (let c = c0; c <= c1; c++) grid[row * W + c] = 1;
    }
  }
}

(async () => {
  const dir = process.argv[2] || os.tmpdir(); fs.mkdirSync(dir, { recursive: true });
  const grid = new Uint8Array(W * H); let polys = 0;
  for (const f of FILES) {
    const j = await get(f, dir);
    for (const ft of j.features) {
      const g = ft.geometry; if (!g) continue;
      for (const p of g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []) {
        let x0 = 999, x1 = -999, y0 = 999, y1 = -999; for (const [x, y] of p[0]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        if (x1 < B.west || x0 > B.east || y1 < B.south || y0 > B.north) continue;
        fill(grid, p); polys++;
      }
    }
  }
  const bits = Buffer.alloc(Math.ceil(W * H / 8)); let land = 0;
  for (let i = 0; i < W * H; i++) if (grid[i]) { bits[i >> 3] |= 0x80 >> (i & 7); land++; }
  const gz = zlib.gzipSync(bits, { level: 9, mtime: 0 });
  fs.writeFileSync(path.join(ROOT, 'sources', 'sea-mask.bin'), gz);
  const meta = { what: 'Land/sea bitmask for routing ships by sea (src/sea-route.js)', bounds: B, resolution_deg: RES, width: W, height: H,
    encoding: 'gzip of a bitmask, one bit per cell, 1 = land, rows north to south, columns west to east, most significant bit first; a cell is land when its centre is inside a land polygon',
    land_share: +(land / (W * H)).toFixed(4), polygons: polys, sha256_unzipped: crypto.createHash('sha256').update(bits).digest('hex'),
    source: FILES.map(f => `Natural Earth 1:10m ${f.replace('ne_10m_', '').replace('_', ' ')} ${TAG} (${URL(f)})`).join('; '),
    licence: 'Natural Earth: public domain (naturalearthdata.com/about/terms-of-use). This mask: CC BY 4.0 like the other layers', made_by: 'node tools/make-sea-mask.js' };
  fs.writeFileSync(path.join(ROOT, 'sources', 'sea-mask.json'), JSON.stringify(meta, null, 2) + '\n');
  console.log(`${W}x${H} cells at ${RES} deg, ${polys} polygons, land ${(100 * land / (W * H)).toFixed(1)}%, file ${(gz.length / 1024).toFixed(0)} KB`);
})().catch(e => { console.error(e.message); process.exit(1); });
