// Traces the Ocean Infinity 2018 search sites from the figure in Malaysia's "MH370 Operational Search Update" of 24 April
// 2018 (Diagram 1). No vector outline of the 2018 search has been published; this figure has a lat/lon graticule.
// Steps (all stated in the output properties):
//   1. download the PDF from the Internet Archive (checked by SHA-256) and take its first JPEG (1077 x 768 px);
//   2. high-pass filter the image so the faint dashed graticule stands out;
//   3. find the graticule crossings (every 1 deg of latitude, every 2 deg of longitude) near a rough prediction and fit a
//      2nd-order polynomial (lon, lat) -> pixel by least squares, dropping outliers;
//   4. segment the Site boxes: their black outlines are walls, every enclosed compartment is filled, and each compartment is
//      assigned to a Site by its fill colour; Site 3's long edges have gaps, so its green (and the red block, the part being
//      searched that week) is also taken by colour;
//   5. close each Site's mask over the outline lines, grow it to the centre of the outline, trace it (d3-contour), simplify
//      to ~1 km and convert to lon/lat through the fitted transform.
// Checks printed at the end: graticule residual, the 7th arc of this repo drawn onto the figure (the figure draws DSTG's
// arc at 20,000 ft), and the total area against the reported figures.
//   node src/trace-oi-2018.js        (writes layers/oi-2018-sites.geojson; the PDF is cached in data/)
'use strict';
const fs = require('fs'), path = require('path');
const jpeg = require('jpeg-js');
const { dp } = require('./simplify');
const ROOT = path.join(__dirname, '..'), DATA = path.join(ROOT, 'data'), OUT = path.join(ROOT, 'layers');
const PDF_URL = 'https://web.archive.org/web/20201109021509id_/http://mh370.gov.my/en/mh370-underwater-search-2018?download=139:24-april-2018-english-version';
const PDF_SHA256 = 'e54c75ed9c4deea4b41ddc5494fbbdd4f6ecc861a76f0d470b671d22d5931be0';
const sha256 = b => require('crypto').createHash('sha256').update(b).digest('hex');

async function figure() {
  fs.mkdirSync(DATA, { recursive: true });
  const f = path.join(DATA, 'mot-2018-04-24-en.pdf');
  if (!fs.existsSync(f)) { const r = await fetch(PDF_URL); if (!r.ok) throw new Error('PDF: HTTP ' + r.status); fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); }
  const pdf = fs.readFileSync(f);
  if (sha256(pdf) !== PDF_SHA256) throw new Error('the PDF is not the expected file (SHA-256 differs)');
  // first DCTDecode image stream
  const at = pdf.indexOf('/DCTDecode'); if (at < 0) throw new Error('no JPEG in the PDF');
  const s = pdf.indexOf('stream', at) + 6, start = pdf[s] === 0x0d ? s + 2 : s + 1, end = pdf.indexOf(Buffer.from([0xff, 0xd9]), start) + 2;
  const img = jpeg.decode(pdf.subarray(start, end), { useTArray: true });
  if (img.width !== 1077 || img.height !== 768) throw new Error(`unexpected image size ${img.width} x ${img.height}`);
  return img;
}

(async () => {
  const img = await figure(), W = img.width, H = img.height;
  const lumAt = (x, y) => { x = Math.min(W - 1, Math.max(0, x)); y = Math.min(H - 1, Math.max(0, y)); const i = (y * W + x) * 4; return (img.data[i] + img.data[i + 1] + img.data[i + 2]) / 3; };
  // 2. high-pass: darkness relative to the 9 x 9 mean, stretched (0 = much darker than surroundings)
  const hp = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let s = 0; for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) s += lumAt(x + dx, y + dy);
    hp[y * W + x] = Math.max(0, Math.min(255, 255 - (s / 81 - lumAt(x, y)) * 8));
  }
  const D = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? 0 : 255 - hp[y * W + x];

  // 3. graticule crossings near a rough prediction, then a least-squares fit
  const MT = { 90: 150, 92: 278, 94: 406, 96: 539, 98: 663, 100: 787, 102: 910, 104: 1030 }, MB = { 90: 222, 92: 334, 94: 446, 96: 558, 98: 669, 100: 781, 102: 892, 104: 1003 };
  const xAt = (lon, y) => MT[lon] + (MB[lon] - MT[lon]) * (y - 26) / (720 - 26);
  const yAt = (lat, x) => 80 + (-27 - lat) * 68.6 + (x < 680 ? (680 - x) * 0.055 : 0);
  const score = (cx, cy) => {
    let bh = 0, bv = 0;
    for (const s of [-0.08, -0.05, -0.02, 0, 0.02]) { let h = 0; for (let d = -25; d <= 25; d++) h += D(cx + d, Math.round(cy + s * d)); bh = Math.max(bh, h); }
    for (const s of [-0.08, -0.05, -0.02, 0, 0.02, 0.05, 0.08]) { let v = 0; for (let d = -25; d <= 25; d++) v += D(Math.round(cx + s * d), cy + d); bv = Math.max(bv, v); }
    return Math.min(bh, bv);
  };
  const pts = [];
  for (let lat = -27; lat >= -36; lat--) for (let lon = 90; lon <= 104; lon += 2) {
    let y0 = yAt(lat, 680), x0 = xAt(lon, y0); y0 = yAt(lat, x0); x0 = xAt(lon, y0);
    if (x0 < 30 || x0 > 1050 || y0 < 32 || y0 > 742 || (x0 < 300 && y0 < 320) || (x0 > 850 && y0 > 690)) continue;   // frame, legend, scale bar
    let best = -1, bx = 0, by = 0;
    for (let dy = -12; dy <= 12; dy++) for (let dx = -14; dx <= 14; dx++) { const s = score(Math.round(x0 + dx), Math.round(y0 + dy)); if (s > best) { best = s; bx = Math.round(x0 + dx); by = Math.round(y0 + dy); } }
    pts.push({ lon, lat, x: bx, y: by });
  }
  const terms = (lo, la) => { const u = lo - 96, v = la + 31; return [1, u, v, u * u, u * v, v * v]; };
  const solve = (A, b) => {
    const n = A[0].length, M = Array.from({ length: n }, (_, i) => Array.from({ length: n + 1 }, (_, j) => j < n ? A.reduce((s, r) => s + r[i] * r[j], 0) : A.reduce((s, r, k) => s + r[i] * b[k], 0)));
    for (let i = 0; i < n; i++) { let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k; [M[i], M[p]] = [M[p], M[i]];
      for (let k = 0; k < n; k++) if (k !== i) { const f = M[k][i] / M[i][i]; for (let j = i; j <= n; j++) M[k][j] -= f * M[i][j]; } }
    return M.map((r, i) => r[n] / r[i]);
  };
  let use = pts.slice(), cx, cy;
  for (let it = 0; it < 4; it++) {
    const A = use.map(p => terms(p.lon, p.lat)); cx = solve(A, use.map(p => p.x)); cy = solve(A, use.map(p => p.y));
    for (const p of pts) { const t = terms(p.lon, p.lat); p.r = Math.hypot(t.reduce((s, v, i) => s + v * cx[i], 0) - p.x, t.reduce((s, v, i) => s + v * cy[i], 0) - p.y); }
    const med = use.map(p => p.r).sort((a, b) => a - b)[use.length >> 1];
    use = pts.filter(p => p.r <= Math.max(2.5, 3 * med));
  }
  const rms = Math.sqrt(use.reduce((s, p) => s + p.r * p.r, 0) / use.length);
  const fwd = (lo, la) => { const t = terms(lo, la); return [t.reduce((s, v, i) => s + v * cx[i], 0), t.reduce((s, v, i) => s + v * cy[i], 0)]; };
  const inv = (x, y) => {
    let lo = 96, la = -31;
    for (let k = 0; k < 30; k++) { const [fx, fy] = fwd(lo, la), e = 1e-4, [ax, ay] = fwd(lo + e, la), [bx, by] = fwd(lo, la + e);
      const j11 = (ax - fx) / e, j12 = (bx - fx) / e, j21 = (ay - fy) / e, j22 = (by - fy) / e, det = j11 * j22 - j12 * j21, dx = x - fx, dy = y - fy;
      lo += (j22 * dx - j12 * dy) / det; la += (-j21 * dx + j11 * dy) / det; }
    return [lo, la];
  };
  const kmPerPx = 111.2 / Math.hypot(...fwd(96, -32).map((v, i) => v - fwd(96, -31)[i]));

  // 4. segmentation: walls = dark pixels (original < 85 or high-pass < 110), thickened by 1 px
  let wall = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) if ((img.data[i * 4] + img.data[i * 4 + 1] + img.data[i * 4 + 2]) / 3 < 85 || hp[i] < 110) wall[i] = 1;
  const thick = new Uint8Array(W * H);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (wall[i] || wall[i - 1] || wall[i + 1] || wall[i - W] || wall[i + W]) thick[i] = 1; }
  wall = thick;
  const strip = (x, y) => { const [ax, ay, bx, by] = [290, 740, 830, 40], L = Math.hypot(bx - ax, by - ay); return Math.abs((by - ay) * x - (bx - ax) * y + bx * ay - by * ax) / L < 70; };
  const lab = new Int32Array(W * H).fill(-1), comps = [];
  for (let s = 0; s < W * H; s++) {
    if (wall[s] || lab[s] >= 0) continue;
    const id = comps.length, q = [s]; lab[s] = id; let n = 0, r = 0, g = 0, b = 0, sx = 0, sy = 0;
    while (q.length) { const i = q.pop(), x = i % W; n++; r += img.data[i * 4]; g += img.data[i * 4 + 1]; b += img.data[i * 4 + 2]; sx += x; sy += (i / W) | 0;
      for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < W * H && !wall[j] && lab[j] < 0 && Math.abs((j % W) - x) <= 1) { lab[j] = id; q.push(j); } }
    comps.push({ id, n, rgb: [r / n, g / n, b / n], c: [sx / n, sy / n] });
  }
  const along = comps.filter(c => c.n >= 40 && c.n < 40000 && strip(c.c[0], c.c[1]) && !(c.c[0] < 300 && c.c[1] < 320));
  const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 18;
  const SITES = [
    { id: 'site-1', name: 'Site 1 (Areas 1, 2 and 3)', fills: [[188, 217, 127]] },
    { id: 'site-2', name: 'Site 2 (Areas 1 and 3)', fills: [[216, 195, 183], [217, 190, 175], [178, 158, 182]] },
    { id: 'site-2-area-2', name: 'Site 2 Area 2 (Broken Ridge)', fills: [[182, 82, 167]] },
    { id: 'site-3', name: 'Site 3', fills: [[94, 228, 124]], colour: (r, g, b) => (g > 190 && r < 150 && g > r + 80 && g > b + 60) || (r > 170 && g < 90 && b < 90) },
    { id: 'site-4', name: 'Site 4', fills: [[109, 177, 223]] },
  ];
  const morph = (m, rad, grow) => {
    const o = new Uint8Array(W * H), off = []; for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) if (dx * dx + dy * dy <= rad * rad) off.push([dx, dy]);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = grow ? 0 : 1;
      for (const [dx, dy] of off) { const xx = x + dx, yy = y + dy, s = xx < 0 || yy < 0 || xx >= W || yy >= H ? 0 : m[yy * W + xx]; if (grow ? s : !s) { v = grow ? 1 : 0; break; } }
      o[y * W + x] = v; }
    return o;
  };
  // 5. masks -> outlines -> lon/lat
  const { contours } = await import('d3-contour');
  const area = require('@turf/area').default;
  const fetched = new Date().toISOString().slice(0, 10), features = [];
  for (const S of SITES) {
    const ids = new Set(along.filter(c => S.fills.some(f => near(c.rgb, f))).map(c => c.id));
    const m = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) if (ids.has(lab[i]) || (S.colour && strip(i % W, (i / W) | 0) && S.colour(img.data[i * 4], img.data[i * 4 + 1], img.data[i * 4 + 2]))) m[i] = 1;
    const closed = morph(morph(morph(m, 4, true), 4, false), 2, true);
    const mp = contours().size([W, H]).thresholds([0.5])(Float64Array.from(closed))[0];
    const pxArea = r => Math.abs(r.reduce((s, [x, y], i) => i ? s + (x - r[i - 1][0]) * (y + r[i - 1][1]) : 0, 0) / 2);
    const big = Math.max(...mp.coordinates.map(p => pxArea(p[0])));
    const polys = mp.coordinates.filter(p => pxArea(p[0]) > big * 0.02)
      .map(p => p.map(r => dp(r, 0.6).map(([x, y]) => inv(x, y).map(c => Math.round(c * 1e4) / 1e4)))).filter(p => p[0].length >= 4);
    const f = { type: 'Feature', geometry: { type: 'MultiPolygon', coordinates: polys }, properties: {
      layer: 'oi-2018-sites', site: S.id, what: `Ocean Infinity 2018: ${S.name}`, search: 'Ocean Infinity, Seabed Constructor, 22 January to 29 May 2018',
      kind: 'site', method: 'traced',
      confidence: `The site box as drawn in the government figure, not the sonar coverage (which had gaps). Georeferenced on ${use.length} graticule crossings, RMS ${(rms * kmPerPx).toFixed(1)} km; outlines within about 2 km`,
      traced_from: 'Malaysia, Ministry of Transport, MH370 Operational Search Update, 24 April 2018, Diagram 1 (site versions P04S01_v11, P04S02_v18, P04S03_v16, P04S04_v7)',
      source_url: PDF_URL, fetched, licence: 'Traced from a Government of Malaysia publication; this layer CC BY 4.0' } };
    f.properties.area_km2 = Math.round(area(f) / 1e6);
    features.push(f);
  }
  // checks
  const arc = JSON.parse(fs.readFileSync(path.join(OUT, 'arc7.geojson'))).features.find(f => f.properties.layer === 'arc7-ugib-2020');
  let onArc = 0, n = 0;
  for (const [lo, la] of arc.geometry.coordinates) { if (la < -35.5 || la > -26.5) continue; const [x, y] = fwd(lo, la); n++;
    // the drawn arc is a thin grey line: is there a local darkness minimum within 1 px across the arc?
    if ([-1, 0, 1].some(d => D(Math.round(x + d * 0.8), Math.round(y + d * 0.6)) > 40)) onArc++; }
  const total = features.reduce((s, f) => s + f.properties.area_km2, 0);
  for (const f of features) f.properties.checks = `The 7th arc computed in this repository falls on the arc drawn in the figure (${onArc} of ${n} points within 1 px). All sites together: ${total.toLocaleString('en')} km2; reported: 106,200 km2 searched by 27 May 2018 (Update of 29 May), "over 112,000 km2" (Ocean Infinity, 29 May 2018)`;
  fs.writeFileSync(path.join(OUT, 'oi-2018-sites.geojson'), JSON.stringify({ type: 'FeatureCollection', features }) + '\n');
  console.log(`graticule: ${use.length} of ${pts.length} crossings, RMS ${rms.toFixed(2)} px = ${(rms * kmPerPx).toFixed(2)} km (${kmPerPx.toFixed(2)} km/px)`);
  for (const f of features) console.log(f.properties.site.padEnd(14), f.properties.area_km2.toLocaleString('en').padStart(7), 'km2', f.geometry.coordinates.length, 'polygon(s)');
  console.log('total', total.toLocaleString('en'), 'km2; arc check', onArc, 'of', n);
})().catch(e => { console.error(e); process.exit(1); });
