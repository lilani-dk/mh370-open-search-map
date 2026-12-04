// Coast cells and how many people live along them, for the reporting-effort test (src/drift-reporting.js).
//   cells       the Indian Ocean coastline (Natural Earth 1:10m, public domain) cut into 1° cells, sampled every ~10 km
//   population  people living within 10 km of each cell's coastline, 2015 (GHSL GHS-POP R2023A, 30 arc-seconds, European
//               Commission JRC, CC BY 4.0); each populated pixel counts for the cell of its nearest coast sample
//   node src/coast-effort.js cells       -> sources/coast-cells.json (cells and samples, no population)
//   node src/coast-effort.js population  -> adds pop_10km and coast_km to sources/coast-cells.json
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'sources', 'coast-cells.json');
const BOX = { west: 17, east: 125, south: -47, north: 25 }, STEP_KM = 10, NEAR_KM = 10, rad = Math.PI / 180;
const km = (x0, y0, x1, y1) => Math.hypot((x1 - x0) * 111.32 * Math.cos((y0 + y1) / 2 * rad), (y1 - y0) * 110.57);
const mode = process.argv[2];

if (mode === 'cells') {
  const NE = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'ne', 'ne_10m_coastline.geojson')));
  const cells = new Map(), inBox = (x, y) => x >= BOX.west && x <= BOX.east && y >= BOX.south && y <= BOX.north;
  let lenKm = 0;
  for (const f of NE.features) { const g = f.geometry, lines = g.type === 'LineString' ? [g.coordinates] : g.coordinates;
    for (const L of lines) { let carry = 0;
      for (let i = 1; i < L.length; i++) { const [x0, y0] = L[i - 1], [x1, y1] = L[i], d = km(x0, y0, x1, y1);
        for (let s = carry; s < d; s += STEP_KM) { const a = s / d, x = x0 + a * (x1 - x0), y = y0 + a * (y1 - y0); if (!inBox(x, y)) continue;
          const k = `${Math.floor(x)},${Math.floor(y)}`; let c = cells.get(k); if (!c) cells.set(k, c = { i: Math.floor(x), j: Math.floor(y), pts: [] }); c.pts.push([+x.toFixed(3), +y.toFixed(3)]); lenKm += STEP_KM; }
        carry = (carry - d) % STEP_KM; if (carry < 0) carry += STEP_KM; } } }
  const list = [...cells.values()].sort((a, b) => a.j - b.j || a.i - b.i).map((c, id) => ({ id, lon: c.i + .5, lat: c.j + .5, coast_km: c.pts.length * STEP_KM, pts: c.pts }));
  fs.writeFileSync(OUT, JSON.stringify({ built: new Date().toISOString().slice(0, 10), script: 'src/coast-effort.js', coastline: 'Natural Earth 1:10m coastline (public domain)', box: BOX, sample_km: STEP_KM, cells: list }));
  console.log(`${list.length} coast cells, ${Math.round(lenKm)} km of coast, ${list.reduce((a, c) => a + c.pts.length, 0)} samples`);
} else if (mode === 'population') {
  (async () => {
    const { fromFile } = await import('geotiff');
    const dir = path.join(ROOT, 'data', 'ghsl'), tifName = fs.readdirSync(dir).find(n => /\.tif$/i.test(n)); if (!tifName) throw new Error('unzip the GHSL tif into data/ghsl/');
    const tiff = await fromFile(path.join(dir, tifName)), img = await tiff.getImage(), [W, H] = [img.getWidth(), img.getHeight()], [ox, oy] = img.getOrigin(), [rx, ry] = img.getResolution();
    const C = JSON.parse(fs.readFileSync(OUT));
    // nearest coast sample: hash all samples on a 0.1° grid
    const hash = new Map(); for (const c of C.cells) for (const [x, y] of c.pts) { const k = Math.floor(x * 10) * 10000 + Math.floor(y * 10); let a = hash.get(k); if (!a) hash.set(k, a = []); a.push([x, y, c.id]); }
    const nearest = (x, y) => { let best = 1e9, id = -1; const bx = Math.floor(x * 10), by = Math.floor(y * 10);
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) { const a = hash.get((bx + dx) * 10000 + by + dy); if (a) for (const [px, py, ci] of a) { const d = km(x, y, px, py); if (d < best) { best = d; id = ci; } } }
      return [best, id]; };
    const pop = new Float64Array(C.cells.length);
    for (const [n, c] of C.cells.entries()) {
      const x0 = c.lon - .5 - .1, x1 = c.lon + .5 + .1, y0 = c.lat - .5 - .1, y1 = c.lat + .5 + .1;
      const win = [Math.max(0, Math.floor((x0 - ox) / rx)), Math.max(0, Math.floor((y1 - oy) / ry)), Math.min(W, Math.ceil((x1 - ox) / rx)), Math.min(H, Math.ceil((y0 - oy) / ry))];
      const [r] = await img.readRasters({ window: win }), w = win[2] - win[0];
      for (let k = 0; k < r.length; k++) { const v = r[k]; if (!(v > 0)) continue;
        const x = ox + (win[0] + k % w + .5) * rx, y = oy + (win[1] + Math.floor(k / w) + .5) * ry;
        if (Math.floor(x) !== c.lon - .5 || Math.floor(y) !== c.lat - .5) continue;   // each pixel once: in its own 1° box
        const [d, id] = nearest(x, y); if (d <= NEAR_KM && id >= 0) pop[id] += v; }
      if (n % 100 === 0) process.stdout.write(`${n}/${C.cells.length} `);
    }
    for (const c of C.cells) c.pop_10km = Math.round(pop[c.id]);
    C.population = 'GHSL GHS-POP R2023A, epoch 2015, 30 arc-seconds (European Commission JRC, CC BY 4.0); people within ' + NEAR_KM + ' km of the coastline, each pixel to its nearest coast sample';
    fs.writeFileSync(OUT, JSON.stringify(C));
    console.log(`\npopulation within ${NEAR_KM} km of the coast: ${Math.round(pop.reduce((a, b) => a + b, 0) / 1e6)} million`);
  })().catch(e => { console.error(e); process.exit(1); });
} else console.log('usage: node src/coast-effort.js cells|population');
