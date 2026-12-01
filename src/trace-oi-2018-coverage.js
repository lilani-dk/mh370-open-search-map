// Traces the seabed Ocean Infinity actually covered in 2018 from the coverage maps in Malaysia's weekly "MH370 Operational
// Search Update" (Ministry of Transport, archived on the Internet Archive). Unlike Diagram 1 (the site boxes, traced by
// src/trace-oi-2018.js), each update also has one small map per site with the surveyed area shaded light green; the shading
// follows the survey and runs past the box edges where the sonar swaths did ("grey shaded areas ... outside the indicative
// search area", Updates #9-#13). No vector outline or sonar data of the 2018 search is public.
// Steps (all stated in the output properties and in sources/oi-2018-traced.md):
//   1. download the PDFs (checked by SHA-256) and take the coverage map JPEGs out of them;
//   2. each map has small "+" graticule crosses: find every cross near a rough first guess (best normalised correlation
//      with a "+" template, sub-pixel by a parabola), fit transverse Mercator (centre meridian of the map) + affine ->
//      pixel by least squares, drop outliers, report the residuals in km and a leave-one-out error. The maps are
//      conformal with meridians converging southward (UTM-like); a plain lon/lat affine left 3-5 px residuals;
//   3. coverage = pixels of the shading colour (inside fill and the lighter "grey" fill outside the boxes), within 10 km
//      of that site's box (drops the legend, scale bar and other sites), closed over crosses and labels (2 px) and over
//      the outlines between shaded areas, then grown into the outline where it touches the shading: 1 px of
//      anti-aliasing plus half the measured line width (the shading stops at the inside of the line; its centre is the
//      edge). Where the shading meets bare bathymetry, the edge pixel is unmixed into a shading fraction (sub-pixel edge);
//   4. outline (d3-contour), simplify to ~0.4 px, convert to lon/lat; Site 1 is traced from two maps, the sharper one
//      plus what the other adds (slivers thinner than 2 km dropped);
//   5. independent check: the site boxes traced from Diagram 1 of 24 April (layers/oi-2018-sites.geojson, a different map
//      and graticule) are drawn into each map and the distance from their edges to the black outline is measured;
//   6. what is left of the Site 4 box (north end, not yet surveyed on 27 May) is written as a separate feature,
//      kind 'reported-unmapped': Ocean Infinity's final "over 112,000 km2" implies more was covered, but no map shows where.
//   node src/trace-oi-2018-coverage.js      (writes layers/oi-2018-coverage-traced.geojson; PDFs cached in data/)
//   DEBUG=dir node src/trace-oi-2018-coverage.js   also writes overlay PNGs (crosses, mask, box check) into dir
'use strict';
const fs = require('fs'), path = require('path');
const jpeg = require('jpeg-js');
const { dp } = require('./simplify');
const ROOT = path.join(__dirname, '..'), DATA = path.join(ROOT, 'data'), OUT = path.join(ROOT, 'layers');
const sha256 = b => require('crypto').createHash('sha256').update(b).digest('hex');
const AR = 'https://web.archive.org/web/';
const PDFS = {
  u18: { file: 'mot-2018-05-29-en.pdf', sha: '48421a60fad43a7bb5d5bc7cc3d3d03c454af9d151de7fcb69f013011b5f99ac',
    url: AR + '20190920215828id_/http://mh370.gov.my/en/mh370-underwater-search-2018?download=150:29-may-2018-english-version',
    title: 'MH370 Operational Search Update #18, dated 29 May 2018 (period 21-27 May 2018)', asOf: '2018-05-27' },
  u10: { file: 'mot-2018-04-03-en.pdf', sha: 'c5ec6e4c39215db3b9041095f0cab686806ab5a1787ee9a5c80b58cde7e7d7c8',
    url: AR + '20210411182714id_/http://www.mh370.gov.my/en/mh370-underwater-search-2018?download=132:3-april-2018-english-version',
    title: 'MH370 Operational Search Update #10, dated 3 April 2018 (period 26 March-1 April 2018)', asOf: '2018-04-01' },
};
// One entry per coverage map. guess: pixel of the cross at (lon0, lat0) and pixels per degree (lon, lat), from a first look
// at the map; the crosses lie every lonStep / latStep degrees. Only used to find the crosses, which are then fitted.
const MAPS = [
  { id: 'site-1-u18', site: 'site-1', pdf: 'u18', img: 1, size: [445, 447], diagram: 'Diagram 2, Site 1 panel',
    guess: { x: 103, y: 191, lon0: 92, lat0: -34, ppx: 73.5, ppy: 86.5 }, lons: [92, 94, 96], lats: [-32, -34, -36] },
  { id: 'site-1-u10', site: 'site-1', pdf: 'u10', img: 2, size: [586, 612], diagram: 'Diagram 2 (Site 1)',
    guess: { x: 133, y: 22, lon0: 92, lat0: -32, ppx: 99.5, ppy: 119 }, lons: [92, 94, 96], lats: [-32, -34, -36] },
  { id: 'site-2-u18', site: 'site-2', pdf: 'u18', img: 2, size: [610, 442], diagram: 'Diagram 2, Site 2 panel',
    guess: { x: 190, y: 228, lon0: 96, lat0: -32, ppx: 297, ppy: 244 }, lons: [95.5, 96, 96.5, 97], lats: [-31.5, -32, -32.5] },
  { id: 'site-3-u18', site: 'site-3', pdf: 'u18', img: 4, size: [538, 564], diagram: 'Diagram 2, Site 3 panel',
    guess: { x: 248, y: 298, lon0: 98, lat0: -30, ppx: 130, ppy: 150 }, lons: [97, 98, 99, 100], lats: [-29, -30, -31] },
  { id: 'site-4-u18', site: 'site-4', pdf: 'u18', img: 5, size: [499, 521], diagram: 'Diagram 3 (Site 4)',
    guess: { x: 224, y: 345, lon0: 100, lat0: -28, ppx: 150.5, ppy: 170 }, lons: [99, 100, 101], lats: [-27, -28] },
];
// Site boxes of Diagram 1 (24 April) that each site map shows; site 2 includes Area 2 (Broken Ridge)
const BOXES = { 'site-1': ['site-1'], 'site-2': ['site-2', 'site-2-area-2'], 'site-3': ['site-3'], 'site-4': ['site-4'] };
const SITE_NAME = { 'site-1': 'Site 1 (Areas 1, 2 and 3)', 'site-2': 'Site 2 (Areas 1, 2 and 3, incl. Broken Ridge)', 'site-3': 'Site 3 (Areas 1 and 2)', 'site-4': 'Site 4' };
// Reported per site (Updates #11, #13 and #18): Site 1 38,214 km2 (incl. areas outside the box); Sites 1+2 53,000;
// Sites 1+2+3 88,200; Site 4 18,000 on 27 May
const REPORTED = { 'site-1': 38214, 'site-2': 53000 - 38214, 'site-3': 88200 - 53000, 'site-4': 18000 };
const FILL = [168, 206, 194];

const R = 6371.0088, rad = Math.PI / 180;
// Spherical transverse Mercator about central meridian c (degrees-equivalent units). The maps are conformal with meridians
// converging to the south (crosses of one meridian drift sideways down the map), as in UTM; TM + affine fits that.
const tm = (lo, la, c) => { const B = Math.cos(la * rad) * Math.sin((lo - c) * rad); return [Math.atanh(B) / rad, Math.atan2(Math.tan(la * rad), Math.cos((lo - c) * rad)) / rad]; };
const invTm = (x, y, c) => { const D = y * rad, X = x * rad; return [c + Math.atan2(Math.sinh(X), Math.cos(D)) / rad, Math.asin(Math.sin(D) / Math.cosh(X)) / rad]; };

async function pdfImage(key, index, size) {
  const P = PDFS[key], f = path.join(DATA, P.file);
  if (!fs.existsSync(f)) { const r = await fetch(P.url); if (!r.ok) throw new Error(P.file + ': HTTP ' + r.status); fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); }
  const pdf = fs.readFileSync(f);
  if (sha256(pdf) !== P.sha) throw new Error(P.file + ' is not the expected file (SHA-256 differs)');
  let at = 0;
  for (let k = 0; k <= index; k++) { at = pdf.indexOf('/DCTDecode', at + 1); if (at < 0) throw new Error(P.file + ': image ' + index + ' not found'); }
  const s = pdf.indexOf('stream', at) + 6, start = pdf[s] === 0x0d ? s + 2 : s + 1, end = pdf.indexOf(Buffer.from([0xff, 0xd9]), start) + 2;
  const img = jpeg.decode(pdf.subarray(start, end), { useTArray: true });
  if (img.width !== size[0] || img.height !== size[1]) throw new Error(`${P.file} image ${index}: ${img.width} x ${img.height}, expected ${size.join(' x ')}`);
  return img;
}
const solve = (A, b) => {   // least squares via normal equations
  const n = A[0].length, M = Array.from({ length: n }, (_, i) => Array.from({ length: n + 1 }, (_, j) => j < n ? A.reduce((s, r) => s + r[i] * r[j], 0) : A.reduce((s, r, k) => s + r[i] * b[k], 0)));
  for (let i = 0; i < n; i++) { let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k; [M[i], M[p]] = [M[p], M[i]];
    for (let k = 0; k < n; k++) if (k !== i) { const f = M[k][i] / M[i][i]; for (let j = i; j <= n; j++) M[k][j] -= f * M[i][j]; } }
  return M.map((r, i) => r[n] / r[i]);
};
const kmBetween = (lo1, la1, lo2, la2) => { const x = (lo2 - lo1) * Math.cos((la1 + la2) / 2 * rad), y = la2 - la1; return Math.hypot(x, y) * 111.2; };

function georef(img, M) {
  const W = img.width, H = img.height;
  const L = (x, y) => { if (x < 0 || y < 0 || x >= W || y >= H) return 255; const i = (y * W + x) * 4; return (img.data[i] + img.data[i + 1] + img.data[i + 2]) / 3; };
  // a "+" is ~7 px wide with 1 px arms: normalised cross-correlation of the darkness in a 9 x 9 window with a "+" template
  // (a straight outline line through the window only matches half the template, a true cross all of it)
  const TPL = []; for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) TPL.push((dx === 0 && Math.abs(dy) <= 3) || (dy === 0 && Math.abs(dx) <= 3) ? 1 : 0);
  const tm_ = TPL.reduce((a, b) => a + b, 0) / TPL.length, tv = TPL.reduce((a, b) => a + (b - tm_) ** 2, 0);
  const score = (x, y) => {
    const d = []; for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) d.push(255 - L(x + dx, y + dy));
    const m = d.reduce((a, b) => a + b, 0) / d.length; let c = 0, v = 0;
    for (let i = 0; i < d.length; i++) { c += (d[i] - m) * (TPL[i] - tm_); v += (d[i] - m) ** 2; }
    return v ? c / Math.sqrt(v * tv) : 0;
  };
  const g = M.guess, pts = [], EDGE = 14;   // crosses closer than 14 px to the map frame are confused with its label ticks
  for (const lat of M.lats) for (const lon of M.lons) {
    const x0 = g.x + (lon - g.lon0) * g.ppx, y0 = g.y + (g.lat0 - lat) * g.ppy;
    if (x0 < EDGE || y0 < EDGE || x0 > W - EDGE || y0 > H - EDGE) continue;
    let best = -1e9, bx = 0, by = 0;
    for (let dy = -7; dy <= 7; dy++) for (let dx = -7; dx <= 7; dx++) { const x = Math.round(x0 + dx), y = Math.round(y0 + dy), s = score(x, y); if (s > best) { best = s; bx = x; by = y; } }
    if (best < 0.45) continue;   // no clear cross there (hidden under a line or label)
    // sub-pixel: parabola through the scores either side of the best pixel
    const par = (a, b, c) => { const den = a - 2 * b + c; return den < 0 ? Math.max(-0.5, Math.min(0.5, 0.5 * (a - c) / den)) : 0; };
    pts.push({ lon, lat, x: bx + par(score(bx - 1, by), best, score(bx + 1, by)), y: by + par(score(bx, by - 1), best, score(bx, by + 1)), score: +best.toFixed(2) });
  }
  // affine (transverse Mercator about the map's centre meridian) -> pixel, iteratively dropping outliers
  const C = (Math.min(...M.lons) + Math.max(...M.lons)) / 2, T = (lo, la) => [1, ...tm(lo, la, C)];
  const fitOn = set => { const A = set.map(p => T(p.lon, p.lat)); return [solve(A, set.map(p => p.x)), solve(A, set.map(p => p.y))]; };
  const ap = (c, t) => t.reduce((s, v, i) => s + v * c[i], 0);
  let use = pts.slice(), cx, cy;
  for (let it = 0; it < 4; it++) {
    [cx, cy] = fitOn(use);
    for (const p of pts) { const t = T(p.lon, p.lat); p.r = Math.hypot(ap(cx, t) - p.x, ap(cy, t) - p.y); }
    const med = use.map(p => p.r).sort((a, b) => a - b)[use.length >> 1];
    const next = pts.filter(p => p.r <= Math.max(1.5, 3 * med));
    if (next.length < 4) break; use = next;
  }
  [cx, cy] = fitOn(use);
  const fwd = (lo, la) => { const t = T(lo, la); return [ap(cx, t), ap(cy, t)]; };
  // inverse of the affine part, then undo the Mercator latitude
  const [a0, a1, a2] = cx, [b0, b1, b2] = cy, det = a1 * b2 - a2 * b1;
  const inv = (x, y) => { const u = (b2 * (x - a0) - a2 * (y - b0)) / det, v = (-b1 * (x - a0) + a1 * (y - b0)) / det; return invTm(u, v, C); };
  const kmPx = p => { const [lo, la] = inv(p.x, p.y), [lo2, la2] = inv(p.x + 1, p.y + 1); return kmBetween(lo, la, lo2, la2) / Math.SQRT2; };
  for (const p of pts) { const t = T(p.lon, p.lat); p.r = Math.hypot(ap(cx, t) - p.x, ap(cy, t) - p.y); }
  const kpp = kmPx({ x: W / 2, y: H / 2 });
  const rms = Math.sqrt(use.reduce((s, p) => s + p.r * p.r, 0) / use.length);
  // leave-one-out: refit without each used cross and measure how far it lands
  const loo = use.length > 4 ? Math.sqrt(use.reduce((s, p) => { const [qx, qy] = fitOn(use.filter(q => q !== p)), t = T(p.lon, p.lat); return s + (ap(qx, t) - p.x) ** 2 + (ap(qy, t) - p.y) ** 2; }, 0) / use.length) : NaN;
  // outline pixel: dark and grey (the bathymetry underneath is as dark in places, but blue)
  const D = (x, y) => { if (x < 0 || y < 0 || x >= W || y >= H) return false; const i = (y * W + x) * 4; return L(x, y) < 135 && img.data[i + 2] - img.data[i] < 45; };
  // part of an outline incl. its anti-aliased edge: grey-green, darker than the shading (189); bathymetry is bluer or paler
  const Ln = (x, y) => { if (x < 0 || y < 0 || x >= W || y >= H) return false; const i = (y * W + x) * 4; return L(x, y) < 182 && img.data[i + 2] - img.data[i] < 45; };
  return { pts, use, fwd, inv, kpp, rms, loo, maxr: Math.max(...use.map(p => p.r)), L, D, Ln };
}

const morph = (m, W, H, rad, grow) => {
  const o = new Uint8Array(W * H), off = []; for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) if (dx * dx + dy * dy <= rad * rad + 0.5) off.push([dx, dy]);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = grow ? 0 : 1;
    for (const [dx, dy] of off) { const xx = x + dx, yy = y + dy, s = xx < 0 || yy < 0 || xx >= W || yy >= H ? 0 : m[yy * W + xx]; if (grow ? s : !s) { v = grow ? 1 : 0; break; } }
    o[y * W + x] = v; }
  return o;
};
const inRing = (x, y, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
const segDist = (px, py, [ax, ay], [bx, by]) => { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(px - ax - t * dx, py - ay - t * dy); };

(async () => {
  const { contours } = await import('d3-contour');
  const { area } = await import('@turf/area'), { union } = await import('@turf/union'), { difference } = await import('@turf/difference'), { featureCollection } = await import('@turf/helpers');
  const sites = JSON.parse(fs.readFileSync(path.join(OUT, 'oi-2018-sites.geojson'))).features;
  const DEBUG = process.env.DEBUG; if (DEBUG) fs.mkdirSync(DEBUG, { recursive: true });
  const traced = {}, fits = [];
  for (const M of MAPS) {
    const img = await pdfImage(M.pdf, M.img, M.size), W = img.width, H = img.height;
    const G = georef(img, M);
    // box rings of this site, in pixels
    const rings = sites.filter(f => BOXES[M.site].includes(f.properties.site)).flatMap(f => f.geometry.coordinates.map(p => p[0].map(([lo, la]) => G.fwd(lo, la))));
    // check: distance from the Diagram-1 box edges to the black outline in this map (darkest pixel within 6 px, across the edge)
    const dists = [], widths = [];
    for (const r of rings) for (let i = 1; i < r.length; i++) {
      const [ax, ay] = r[i - 1], [bx, by] = r[i], len = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / len, ny = (bx - ax) / len;
      for (let s = 2; s < len - 2; s += 3) { const x = ax + (bx - ax) * s / len, y = ay + (by - ay) * s / len;
        if (x < 15 || y < 15 || x > W - 15 || y > H - 15) continue;
        let bd = 1e9, bo = 0; for (let o = -6; o <= 6; o += 0.5) { const X = Math.round(x + nx * o), Y = Math.round(y + ny * o), v = G.L(X, Y); if (G.D(X, Y) && v < bd) { bd = v; bo = o; } }
        if (bd < 135) { dists.push(Math.abs(bo));
          // width of the outline here: run of pixels darker than 135 around the darkest one, measured across the edge
          let w = 0; for (const sg of [-1, 1]) for (let o = bo + sg * 0.5; Math.abs(o - bo) < 8; o += sg * 0.5) { if (G.D(Math.round(x + nx * o), Math.round(y + ny * o))) w += 0.5; else break; }
          widths.push(w + 0.5); } }
    }
    dists.sort((a, b) => a - b); widths.sort((a, b) => a - b);
    const lineW = widths[widths.length >> 1], grow = 1 + Math.max(1, Math.round(lineW / 2));   // 1 px of anti-aliasing, then to the centre of the line
    const boxCheck = { n: dists.length, median_km: +(dists[dists.length >> 1] * G.kpp).toFixed(2), p90_km: +(dists[Math.floor(dists.length * 0.9)] * G.kpp).toFixed(2) };
    // near-box zone: inside or within 10 km of the box (the shading runs at most a few km past the box edges)
    const zone = new Uint8Array(W * H), lim = 10 / G.kpp;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (x < 6 || y < 6 || x >= W - 6 || y >= H - 6) continue;   // map frame
      let ok = rings.some(r => inRing(x, y, r));
      if (!ok) for (const r of rings) { for (let i = 1; i < r.length && !ok; i++) if (segDist(x, y, r[i - 1], r[i]) < lim) ok = true; if (ok) break; }
      zone[y * W + x] = ok ? 1 : 0;
    }
    const px = i => [img.data[i * 4], img.data[i * 4 + 1], img.data[i * 4 + 2]];
    const fill = new Uint8Array(W * H), dark = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) { if (!zone[i]) continue; const [r, g, b] = px(i);
      // the shading is a flat (168, 206, 194), the 'grey shaded' coverage outside the boxes a lighter (~178, 210, 199);
      // pale bathymetry nearby is bluer (blue >= green)
      if (r >= 154 && r <= 192 && g >= 194 && g <= 220 && b >= 180 && b <= 207 && g - b >= 2) fill[i] = 1;
      if (!fill[i] && G.Ln(i % W, (i / W) | 0)) dark[i] = 1; }
    // close over crosses and labels (2 px) and over the outline lines between shaded areas (closing as wide as the line,
    // dark pixels only), then grow into the dark outline where it touches the shading by half the line width: the shading
    // stops at the inside of the line, the line's centre is the edge
    let m = morph(morph(fill, W, H, 2, true), W, H, 2, false);
    const cl = morph(morph(m, W, H, grow + 1, true), W, H, grow + 1, false); for (let i = 0; i < W * H; i++) if (cl[i] && dark[i]) m[i] = 1;
    for (let k = 0; k < grow; k++) { const gr = morph(m, W, H, 1, true); for (let i = 0; i < W * H; i++) if (gr[i] && dark[i]) m[i] = 1; }
    // drop specks (< 30 px): isolated shading-coloured pixels in the bathymetry
    const lab = new Int32Array(W * H).fill(-1), sizes = [];
    for (let s0 = 0; s0 < W * H; s0++) { if (!m[s0] || lab[s0] >= 0) continue; const id = sizes.length, q = [s0]; lab[s0] = id; let n = 0;
      while (q.length) { const i = q.pop(), x = i % W; n++; for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < W * H && m[j] && lab[j] < 0 && Math.abs((j % W) - x) <= 1) { lab[j] = id; q.push(j); } }
      sizes.push(n); }
    for (let i = 0; i < W * H; i++) if (m[i] && sizes[lab[i]] < 30) m[i] = 0;
    // sub-pixel edge where the shading meets the bathymetry: the anti-aliased pixel just outside gets the fraction of
    // shading in its colour (linear unmixing between the shading next to it and the bathymetry 2-3 px further out);
    // the outline is then the 0.5 level of that field. Where the shading stops at an outline, the grow above already
    // puts the 0.5 level at the line's centre.
    const v = Float64Array.from(m), frac = [0, 0];
    for (let y = 3; y < H - 3; y++) for (let x = 3; x < W - 3; x++) {
      const i = y * W + x; if (m[i] || dark[i] || !zone[i] || !(m[i - 1] || m[i + 1] || m[i - W] || m[i + W])) continue;
      const F = [0, 0, 0], B = [0, 0, 0]; let nf = 0, nb = 0;
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const j = i + dy * W + dx, c = px(j);
        if (fill[j] && Math.abs(dx) <= 1 && Math.abs(dy) <= 1) { F[0] += c[0]; F[1] += c[1]; F[2] += c[2]; nf++; }
        else if (!m[j] && !dark[j] && Math.max(Math.abs(dx), Math.abs(dy)) >= 2) { let near = false; for (const k of [j - 1, j + 1, j - W, j + W]) if (m[k]) near = true; if (!near) { B[0] += c[0]; B[1] += c[1]; B[2] += c[2]; nb++; } } }
      if (!nf || !nb) continue;
      const c = px(i), f_ = F.map(t => t / nf), b_ = B.map(t => t / nb), d = f_.map((t, k) => t - b_[k]), dd = d.reduce((s, t) => s + t * t, 0);
      if (dd < 400) continue;   // shading and bathymetry too alike here to unmix
      v[i] = Math.max(0, Math.min(1, d.reduce((s, t, k) => s + t * (c[k] - b_[k]), 0) / dd)); frac[0] += v[i]; frac[1]++;
    }
    const mp = contours().size([W, H]).thresholds([0.5])(v)[0];
    // d3-contour puts pixel (x, y) at (x + 0.5, y + 0.5); the fit uses pixel indices
    const polys = mp.coordinates.map(p => p.map(r => dp(r, 0.4).map(([x, y]) => G.inv(x - 0.5, y - 0.5).map(c => Math.round(c * 1e4) / 1e4))).filter(r => r.length >= 4)).filter(p => p.length);
    const f = { type: 'Feature', geometry: { type: 'MultiPolygon', coordinates: polys }, properties: {} };
    const a = Math.round(area(f) / 1e6), boxA = sites.filter(s => BOXES[M.site].includes(s.properties.site)).reduce((s, x) => s + x.properties.area_km2, 0);
    const fit = { map: M.id, crosses_found: G.pts.length, crosses_used: G.use.length, rms_px: +G.rms.toFixed(2), rms_km: +(G.rms * G.kpp).toFixed(2), max_km: +(G.maxr * G.kpp).toFixed(2),
      loo_km: +(G.loo * G.kpp).toFixed(2), km_per_px: +G.kpp.toFixed(2), box_check: boxCheck, line_px: lineW, grow_px: grow, area_km2: a, box_km2: boxA };
    fits.push(fit); (traced[M.site] = traced[M.site] || []).push({ M, f, fit });
    console.log(`${M.id.padEnd(11)} crosses ${G.use.length}/${G.pts.length}  RMS ${fit.rms_px} px = ${fit.rms_km} km (max ${fit.max_km}, leave-one-out ${fit.loo_km})  ${fit.km_per_px} km/px  line ${lineW} px  box edge vs outline: median ${boxCheck.median_km} km, 90% ${boxCheck.p90_km} km (n=${boxCheck.n})  covered ${a.toLocaleString('en')} km2 (box ${boxA.toLocaleString('en')})`);
    if (DEBUG) {
      const { PNG } = require('pngjs'), png = new PNG({ width: W, height: H });
      for (let i = 0; i < W * H; i++) { const [r, g, b] = px(i); png.data.set(m[i] ? [Math.round(r * 0.5 + 127), Math.round(g * 0.5), Math.round(b * 0.5 + 60), 255] : [r, g, b, 255], i * 4); }
      const dot = (x, y, c) => { for (let d = -2; d <= 2; d++) for (const [xx, yy] of [[x + d, y], [x, y + d]]) { const X = Math.round(xx), Y = Math.round(yy); if (X >= 0 && Y >= 0 && X < W && Y < H) png.data.set(c, (Y * W + X) * 4); } };
      for (const r of rings) for (let i = 1; i < r.length; i++) for (let t = 0; t <= 1; t += 0.02) { const X = Math.round(r[i - 1][0] + (r[i][0] - r[i - 1][0]) * t), Y = Math.round(r[i - 1][1] + (r[i][1] - r[i - 1][1]) * t); if (X >= 0 && Y >= 0 && X < W && Y < H) png.data.set([255, 255, 0, 255], (Y * W + X) * 4); }
      for (const p of G.pts) dot(p.x, p.y, G.use.includes(p) ? [0, 255, 0, 255] : [255, 0, 0, 255]);
      fs.writeFileSync(path.join(DEBUG, M.id + '.png'), PNG.sync.write(png));
      fs.writeFileSync(path.join(DEBUG, M.id + '-crosses.json'), JSON.stringify(G.pts.map(p => ({ lon: +p.lon.toFixed(4), lat: +p.lat.toFixed(4), x: +p.x.toFixed(1), y: +p.y.toFixed(1), r_px: +p.r.toFixed(2), score: p.score, used: G.use.includes(p) }))));
    }
  }

  const fetched = new Date().toISOString().slice(0, 10), features = [];
  for (const site of Object.keys(BOXES)) {
    const parts = traced[site];
    // Several maps of one site: start from the sharpest, add what the others show beyond it. Two traces of the same edge
    // never coincide exactly, so pieces thinner than 2 km on average (2 x area / perimeter) are misregistration
    // slivers, not coverage, and are left out.
    parts.sort((a, b) => a.fit.km_per_px - b.fit.km_per_px);
    let geom = parts[0].f, added = 0, slivers = 0;
    for (const p of parts.slice(1)) {
      const extra = difference(featureCollection([p.f, geom])); if (!extra) continue;
      const polys = extra.geometry.type === 'Polygon' ? [extra.geometry.coordinates] : extra.geometry.coordinates;
      for (const q of polys) {
        const qa = area({ type: 'Feature', geometry: { type: 'Polygon', coordinates: q } }) / 1e6;
        const per = q[0].reduce((s, c, i) => i ? s + kmBetween(q[0][i - 1][0], q[0][i - 1][1], c[0], c[1]) : 0, 0);
        if (2 * qa / per > 2) { geom = union(featureCollection([geom, { type: 'Feature', geometry: { type: 'Polygon', coordinates: q }, properties: {} }])); added += qa; } else slivers += qa;
      }
    }
    if (parts.length > 1) console.log(`${site}: added ${Math.round(added)} km2 from the other map(s), dropped ${Math.round(slivers)} km2 of slivers`);
    // holes under 15 km2 are the map's crosses and area labels printed on the shading, not gaps
    const polysOf = g => g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
    let holes = 0; geom = { type: 'Feature', properties: {}, geometry: { type: 'MultiPolygon', coordinates: polysOf(geom.geometry).map(p => [p[0], ...p.slice(1).filter(h => { const ha = area({ type: 'Polygon', coordinates: [h] }) / 1e6; if (ha < 15) { holes += ha; return false; } return true; })]) } };
    const a = Math.round(area(geom) / 1e6);
    console.log(`${site}: filled ${holes.toFixed(1)} km2 of small holes (labels, crosses)`);
    const srcs = parts.map(({ M, fit }) => `${PDFS[M.pdf].title}, ${M.diagram} (map ${M.id}: ${fit.crosses_used} graticule crosses, RMS ${fit.rms_km} km, leave-one-out ${fit.loo_km} km, ${fit.km_per_px} km per pixel)`);
    const dates = parts.map(({ M }) => PDFS[M.pdf].asOf).sort();
    features.push({ type: 'Feature', geometry: geom.geometry, properties: {
      layer: 'oi-2018-coverage-traced', site, kind: 'covered', what: `Ocean Infinity 2018: seabed covered, ${SITE_NAME[site]}`,
      search: 'Ocean Infinity, Seabed Constructor, 22 January to 29 May 2018', method: 'traced',
      source_maps: srcs.join('; '), source_urls: [...new Set(parts.map(({ M }) => PDFS[M.pdf].url))].join(' '),
      coverage_as_of: dates[dates.length - 1], map_dates: dates.join(', '),
      confidence: `Shaded "area covered" as drawn in the government map, at ${Math.min(...parts.map(p => p.fit.km_per_px))}-${Math.max(...parts.map(p => p.fit.km_per_px))} km per pixel: gaps smaller than ~3 px (a few km) and data holes inside the shading cannot be seen. Edges within about 1-2 km (fit) plus 1 px (tracing)`,
      area_km2: a, reported_km2: REPORTED[site], box_km2: sites.filter(s => BOXES[site].includes(s.properties.site)).reduce((s, x) => s + x.properties.area_km2, 0),
      fetched, licence: 'Traced from Government of Malaysia publications; this layer CC BY 4.0' } });
  }
  // Site 4: what is left of the box (north end), not yet surveyed on 27 May
  const box4 = sites.find(f => f.properties.site === 'site-4'), cov4 = features.find(f => f.properties.site === 'site-4');
  const rest = difference(featureCollection([box4, { type: 'Feature', geometry: cov4.geometry, properties: {} }]));
  if (rest) {
    // keep only pieces larger than 50 km2 and wider than 5 km on average (slivers along the box edges are tracing noise)
    const polys = (rest.geometry.type === 'Polygon' ? [rest.geometry.coordinates] : rest.geometry.coordinates)
      .filter(p => { const pa = area({ type: 'Feature', geometry: { type: 'Polygon', coordinates: p } }) / 1e6, per = p[0].reduce((s, c, i) => i ? s + kmBetween(p[0][i - 1][0], p[0][i - 1][1], c[0], c[1]) : 0, 0); return pa > 50 && 2 * pa / per > 5; });
    const g = { type: 'MultiPolygon', coordinates: polys }, a = Math.round(area({ type: 'Feature', geometry: g }) / 1e6);
    features.push({ type: 'Feature', geometry: g, properties: {
      layer: 'oi-2018-coverage-traced', site: 'site-4-north', kind: 'reported-unmapped', what: 'Ocean Infinity 2018: Site 4 north end, being surveyed on 27 May; no map of its coverage',
      search: 'Ocean Infinity, Seabed Constructor, 22 January to 29 May 2018', method: 'derived',
      source_maps: `Site 4 box (layers/oi-2018-sites.geojson) minus the Site 4 coverage traced from ${PDFS.u18.title}, Diagram 3`,
      coverage_as_of: 'after 2018-05-27 (not mapped)',
      confidence: 'Not shown as covered on any published map. Ocean Infinity reported "over 112,000 km2" on 29 May 2018, about 5,800 km2 more than the 106,200 km2 mapped by 27 May, and AIS (layer oi-2018-ship) shows Seabed Constructor working near this end of Site 4 and north-east of it on 27-30 May, so it was probably surveyed; where exactly is not published',
      area_km2: a, fetched, licence: 'Derived from Government of Malaysia publications; this layer CC BY 4.0' } });
  }
  const covered = features.filter(f => f.properties.kind === 'covered').reduce((s, f) => s + f.properties.area_km2, 0);
  const allCov = Math.round(area(features.filter(f => f.properties.kind === 'covered').reduce((u, f) => u ? union(featureCollection([u, f])) : f, null)) / 1e6);
  for (const f of features) f.properties.checks = `All covered features together: ${allCov.toLocaleString('en')} km2 (union; sum ${covered.toLocaleString('en')}). Reported: 106,200 km2 covered by 27 May 2018 (Update #18), "over 112,000 km2" (Ocean Infinity, 29 May 2018). Site boxes of Diagram 1: 108,077 km2`;
  fs.writeFileSync(path.join(OUT, 'oi-2018-coverage-traced.geojson'), JSON.stringify({ type: 'FeatureCollection', features }) + '\n');
  if (DEBUG) fs.writeFileSync(path.join(DEBUG, 'fits.json'), JSON.stringify(fits, null, 1));
  for (const f of features) console.log(f.properties.site.padEnd(13), f.properties.kind.padEnd(18), String(f.properties.area_km2).padStart(7), 'km2', f.properties.reported_km2 ? `(reported ${f.properties.reported_km2}, box ${f.properties.box_km2})` : '');
  console.log('covered, union:', allCov, 'km2');
})().catch(e => { console.error(e); process.exit(1); });
