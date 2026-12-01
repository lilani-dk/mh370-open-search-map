// Automated anomaly re-scan of Geoscience Australia's public MH370 Phase 2 5 m sonar mosaics.
//
// Data: "MH370 Phase 2 5 m resolution sonar images" (GA dataset ga/120969, CC BY 4.0, "Governments of Australia,
// Malaysia and the People's Republic of China, 2018"), one zip on AusSeabed holding four nested zips, each one
// Cloud-Optimised GeoTIFF (EPSG:4326, ~4.9 x 5.2 m pixels). `node src/sonar-scan.js fetch` streams the four GeoTIFFs out of
// the remote zip with HTTP range requests (5.7 GB download, 5.9 GB on disk in data/sonar-raw/), without storing the zip.
//
// Polarity (checked on the two shipwreck controls, see sources/sonar-scan.md): in the 8-bit side-scan mosaics (deep tow,
// AUV) LOW values are STRONG echoes and HIGH values are weak echoes / acoustic shadow (the old "paper record" display);
// the 16-bit synthetic aperture sonar (SAS) mosaics use the normal convention. Everything below works on echo strength
// s (high = strong) and flags weak areas (shadow) as negative z.
//
// Method per 0.1 x 0.1 degree tile (details in sources/sonar-scan.md):
//   1. Normalise: z = (s - local mean) / local std, both from a robust (clipped, 2-pass) 41 x 41 px (~200 m) box that
//      ignores no-data. This removes the range / gain banding and the swath-to-swath level changes.
//   2. Compact targets: connected strong-echo pixels (hysteresis: a seed z >= SEED, grown over z >= GROW), largest size
//      3-100 m (60 m is a 777's length; larger is kept for the ship control and flagged).
//   3. Acoustic shadow: weak echoes (z <= -1) in a 30 m strip just beyond the target, across-track (track direction
//      from the tile's stripe orientation; both sides tried).
//   4. Patches: areas 60-600 m across with raised mean echo (a 45 m smoothing of z against a ~600 m background):
//      what a debris field would look like at 5 m (the IOS-001 control is one).
//   5. Context, used to rank and to suppress geology: clutter (other strong targets within 250 m), local roughness, and
//      ETOPO 2022 slope (data/bathy/slope.f32 from src/slope.js; 450 m cells, so it only sees large-scale relief).
//   Score = peak z (capped) x shadow bonus x 1/(1 + clutter) x slope factor. Every candidate still needs expert review.
//
//   node src/sonar-scan.js fetch                 download/extract the mosaics (once)
//   node src/sonar-scan.js debug <lat> <lon> [mosaic] [halfKm]   PNG + detections around one point (scratch use)
//   node src/sonar-scan.js                       run the pilot -> sources/sonar-scan.json, data/sonar-scan-draft.geojson,
//                                                data/sonar-scan/*.png
'use strict';
const fs = require('fs'), path = require('path'), { spawn } = require('child_process'), zlib = require('zlib');
const { Transform } = require('stream');
const ROOT = path.join(__dirname, '..'), RAW = path.join(ROOT, 'data', 'sonar-raw'), OUTD = path.join(ROOT, 'data', 'sonar-scan');

// ---------- data ----------
const ZIP = 'https://files.ausseabed.gov.au/survey/MH370-Phase2-SOnarImagery-Backscatter-5m-2018.zip';
// outer zip members (offset of local header, compression method, compressed size) read from its central directory
const MOSAICS = {
  deeptow: { file: 'deeptow_sss_5m.tif', label: 'Deep-tow side-scan 2014-16 (Edgetech 2400)', invert: true, nodata: [0], member: [714459444, 0, 4196832933] },
  auv: { file: 'auv_sss_5m.tif', label: 'AUV side-scan 2015-17 (Hugin, Echo Surveyor VII)', invert: true, nodata: [0], member: [0, 8, 714459352] },
  gophoenix: { file: 'gophoenix_sas_5m.tif', label: 'Go Phoenix synthetic aperture sonar 2014-15 (ProSAS)', invert: false, nodata: [0], member: [5073699403, 0, 668135946] },
  dhj: { file: 'dhj_sas_5m.tif', label: 'Dong Hai Jiu 101 synthetic aperture sonar 2016', invert: false, nodata: [0, 256], member: [4911292468, 8, 162406865] },
};

// ---------- parameters ----------
const P = {
  tileDeg: 0.1, margin: 48,          // tile size; read margin in px so box filters see past the tile edge
  bgR: 20, minValidFrac: 0.6,        // background box radius (px) -> 41 x 41 px (~200 m)
  seed: 4.5, grow: 2.5,              // compact-target hysteresis thresholds (z)
  minMaxDim: 3, maxMaxDim: 100, coreMaxDim: 60,   // size window (m); > coreMaxDim is flagged "large"
  singlePxSeed: 7,                   // a 1-pixel target needs at least this z
  shadowLen: 6, shadowZ: -1.0, shadowFrac: 0.4,   // shadow strip length (px), weak-echo z, fraction of strip needed
  clutterR0: 20, clutterR: 50,       // px (~100-250 m) annulus for the clutter count; also the texture box radius
  roughBase: 0.03,                   // typical share of |z|>=2.5 pixels on smooth sediment (set from the background tiles)
  patchBgR: 60, patchSmR: 4, patchSeed: 1.2, patchGrow: 0.6, patchMinDim: 60, patchMaxDim: 600, patchMaxAspect: 3,
  minScore: 0,                       // keep everything; ranking does the rest
};

// ---------- small helpers ----------
const ll2m = lat => [111320 * Math.cos(lat * Math.PI / 180), 110950];   // metres per degree lon, lat (approx at 38S)
function integral(W, H, f) {          // (W+1)x(H+1) Float64 integral of f(i)
  const I = new Float64Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++) { let row = 0; for (let x = 0; x < W; x++) { row += f(y * W + x); I[(y + 1) * (W + 1) + x + 1] = I[y * (W + 1) + x + 1] + row; } }
  return I;
}
const boxSum = (I, W, H, x, y, r) => { const x0 = Math.max(0, x - r), y0 = Math.max(0, y - r), x1 = Math.min(W, x + r + 1), y1 = Math.min(H, y + r + 1), w = W + 1; return I[y1 * w + x1] - I[y0 * w + x1] - I[y1 * w + x0] + I[y0 * w + x0]; };

// ---------- raster access ----------
const cache = {};
async function open(name) {
  if (cache[name]) return cache[name];
  const { fromFile } = await import('geotiff');
  const f = path.join(RAW, MOSAICS[name].file); if (!fs.existsSync(f)) throw new Error('missing ' + f + ' (run: node src/sonar-scan.js fetch)');
  const tif = await fromFile(f), im = await tif.getImage(0); const [ox, oy] = im.getOrigin(), [rx, ry] = im.getResolution();
  return (cache[name] = { tif, im, ox, oy, rx, ry, W: im.getWidth(), H: im.getHeight(), cfg: MOSAICS[name] });
}
async function readBox(M, w, s, e, n, margin = 0) {   // window covering lon w..e, lat s..n, plus margin px
  let x0 = Math.floor((w - M.ox) / M.rx) - margin, x1 = Math.ceil((e - M.ox) / M.rx) + margin;
  let y0 = Math.floor((n - M.oy) / M.ry) - margin, y1 = Math.ceil((s - M.oy) / M.ry) + margin;
  const cx0 = Math.max(0, x0), cy0 = Math.max(0, y0), cx1 = Math.min(M.W, x1), cy1 = Math.min(M.H, y1);
  const W = x1 - x0, H = y1 - y0, v = new Uint16Array(W * H);
  if (cx1 > cx0 && cy1 > cy0) {
    const [r] = await M.im.readRasters({ window: [cx0, cy0, cx1, cy1], samples: [0] }); const ww = cx1 - cx0;
    for (let y = cy0; y < cy1; y++) for (let x = cx0; x < cx1; x++) v[(y - y0) * W + (x - x0)] = r[(y - cy0) * ww + (x - cx0)];
  }
  return { v, W, H, x0, y0, lon: x => M.ox + (x0 + x + 0.5) * M.rx, lat: y => M.oy + (y0 + y + 0.5) * M.ry };
}

// ---------- slope (ETOPO 2022, from src/slope.js) ----------
let SL = null;
function slopeAt(lon, lat) {
  if (!SL) { const h = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'bathy', 'slope.json'))); SL = { h, a: new Float32Array(fs.readFileSync(path.join(ROOT, 'data', 'bathy', 'slope.f32')).buffer.slice(0)) }; }
  const r = Math.floor((SL.h.north - lat) / SL.h.cellsize), c = Math.floor((lon - SL.h.west) / SL.h.cellsize);
  let m = 0; for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const v = SL.a[(r + dr) * SL.h.ncols + c + dc]; if (v > m) m = v; }
  return m;   // max over 3x3 cells (~1.3 km) so a target at the foot of a slope is still marked
}

// ---------- the detector ----------
function analyse(B, cfg, latC) {
  const { v, W, H } = B, N = W * H;
  const valid = new Uint8Array(N), s = new Float32Array(N);
  for (let i = 0; i < N; i++) { const x = v[i]; if (!cfg.nodata.includes(x)) { valid[i] = 1; s[i] = cfg.invert ? 255 - x : x; } }
  // robust local background, 2 passes
  const Ic = integral(W, H, i => valid[i]);
  let I1 = integral(W, H, i => valid[i] ? s[i] : 0), I2 = integral(W, H, i => valid[i] ? s[i] * s[i] : 0);
  const mean = new Float32Array(N), sd = new Float32Array(N), ok = new Uint8Array(N); const area = (2 * P.bgR + 1) ** 2;
  const stats = (I1, I2, In) => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (!valid[i]) continue; const n = boxSum(In, W, H, x, y, P.bgR); if (n < P.minValidFrac * area) { ok[i] = 0; continue; } ok[i] = 1; const m = boxSum(I1, W, H, x, y, P.bgR) / n; mean[i] = m; sd[i] = Math.max(2, Math.sqrt(Math.max(0, boxSum(I2, W, H, x, y, P.bgR) / n - m * m))); } };
  stats(I1, I2, Ic);
  // pass 2: leave out pixels more than 2.5 sd from the first-pass mean, so a target does not inflate its own background
  const keep = new Uint8Array(N); for (let i = 0; i < N; i++) keep[i] = valid[i] && (!ok[i] || Math.abs(s[i] - mean[i]) <= 2.5 * sd[i]) ? 1 : 0;
  const Ik = integral(W, H, i => keep[i]);
  I1 = integral(W, H, i => keep[i] ? s[i] : 0); I2 = integral(W, H, i => keep[i] ? s[i] * s[i] : 0); stats(I1, I2, Ik);
  const z = new Float32Array(N); for (let i = 0; i < N; i++) if (valid[i] && ok[i]) z[i] = (s[i] - mean[i]) / sd[i];
  // texture: share of pixels with |z| >= 2.5 within ~250 m (rock outcrops, scarps, ripples score high; smooth sediment low)
  const Iok = integral(W, H, i => ok[i]), Irg = integral(W, H, i => ok[i] && Math.abs(z[i]) >= 2.5 ? 1 : 0);
  const roughAt = (x, y) => { x = Math.round(x); y = Math.round(y); const n = boxSum(Iok, W, H, x, y, P.clutterR); return n ? boxSum(Irg, W, H, x, y, P.clutterR) / n : 0; };

  // track orientation: dominant gradient of a coarse (8x) mean image = across-track direction
  const K = 8, cw = (W / K) | 0, ch = (H / K) | 0, cm = new Float32Array(cw * ch), cv = new Uint8Array(cw * ch);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { let a = 0, n = 0; for (let yy = 0; yy < K; yy++) for (let xx = 0; xx < K; xx++) { const i = (y * K + yy) * W + x * K + xx; if (valid[i]) { a += s[i]; n++; } } if (n > K * K * 0.8) { cm[y * cw + x] = a / n; cv[y * cw + x] = 1; } }
  let jxx = 0, jyy = 0, jxy = 0;
  for (let y = 1; y < ch - 1; y++) for (let x = 1; x < cw - 1; x++) { const i = y * cw + x; if (!(cv[i] && cv[i - 1] && cv[i + 1] && cv[i - cw] && cv[i + cw])) continue; const gx = (cm[i + 1] - cm[i - 1]) / 2, gy = (cm[i + cw] - cm[i - cw]) / 2; jxx += gx * gx; jyy += gy * gy; jxy += gx * gy; }
  const phi = 0.5 * Math.atan2(2 * jxy, jxx - jyy), coher = Math.sqrt((jxx - jyy) ** 2 + 4 * jxy * jxy) / Math.max(1e-9, jxx + jyy);
  const ux = Math.cos(phi), uy = Math.sin(phi);      // across-track unit vector (pixel coords, y down)
  const trackBearing = ((Math.atan2(ux, uy) * 180 / Math.PI) + 90 + 360) % 180;   // along-track bearing, deg from N (0-180)

  const [mx, my] = ll2m(latC), dx = Math.abs(B.rxDeg) * mx, dy = Math.abs(B.ryDeg) * my;   // pixel size (m)
  const inCore = (x, y) => x >= B.core[0] && x < B.core[2] && y >= B.core[1] && y < B.core[3];

  // compact strong targets (hysteresis, 8-connected)
  const lab = new Int32Array(N); const comps = []; let nl = 0;
  for (let i0 = 0; i0 < N; i0++) {
    if (lab[i0] || z[i0] < P.seed) continue; nl++; const st = [i0], px = []; lab[i0] = nl; let big = false;
    while (st.length) { const i = st.pop(); px.push(i); if (px.length > 6000) { big = true; } const x = i % W, y = (i / W) | 0;
      for (let d = -1; d <= 1; d++) for (let e = -1; e <= 1; e++) { const xx = x + e, yy = y + d; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const j = yy * W + xx; if (!lab[j] && z[j] >= P.grow) { lab[j] = nl; st.push(j); } } }
    let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1, pk = 0, pki = i0, sz = 0, cx = 0, cy = 0;
    for (const i of px) { const x = i % W, y = (i / W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); sz += z[i]; cx += x * z[i]; cy += y * z[i]; if (z[i] > pk) { pk = z[i]; pki = i; } }
    comps.push({ id: nl, px, x0, x1, y0, y1, pk, pki, sz, cx: cx / sz, cy: cy / sz, big });
  }
  // clutter grid: count of seeded components per cell
  const strongPts = comps.map(c => [c.cx, c.cy]);
  const cand = [];
  for (const c of comps) {
    if (!inCore(Math.round(c.cx), Math.round(c.cy))) continue;
    // size: longest extent from pixel projections (approximate maximum dimension, in m)
    let maxDim = 0; for (const [ax, ay] of [[1, 0], [0, 1], [0.7071, 0.7071], [0.7071, -0.7071]]) { let lo = 1e9, hi = -1e9; for (const i of c.px) { const p = (i % W) * dx * ax + ((i / W) | 0) * dy * ay; lo = Math.min(lo, p); hi = Math.max(hi, p); } maxDim = Math.max(maxDim, hi - lo + (ax && ay ? Math.hypot(dx, dy) * 0.7 : (ax ? dx : dy))); }
    const npx = c.px.length;
    if (c.big || maxDim > P.maxMaxDim) continue;
    if (npx === 1 && c.pk < P.singlePxSeed) continue;
    if (maxDim < P.minMaxDim) continue;
    // shadow strips beyond the target on both across-track sides
    let pmin = 1e9, pmax = -1e9, qmin = 1e9, qmax = -1e9;
    for (const i of c.px) { const x = i % W - c.cx, y = ((i / W) | 0) - c.cy, p = x * ux + y * uy, q = -x * uy + y * ux; pmin = Math.min(pmin, p); pmax = Math.max(pmax, p); qmin = Math.min(qmin, q); qmax = Math.max(qmax, q); }
    const side = sgn => { let n = 0, w = 0, zs = 0; for (let k = 1; k <= P.shadowLen; k++) for (let q = Math.floor(qmin); q <= Math.ceil(qmax); q++) { const p = sgn > 0 ? pmax + k : pmin - k; const x = Math.round(c.cx + p * ux - q * uy), y = Math.round(c.cy + p * uy + q * ux); if (x < 0 || y < 0 || x >= W || y >= H) continue; const i = y * W + x; if (!valid[i] || !ok[i]) continue; n++; zs += z[i]; if (z[i] <= P.shadowZ) w++; } return n ? { frac: w / n, mz: zs / n, n } : { frac: 0, mz: 0, n: 0 }; };
    const sA = side(1), sB = side(-1), sh = sA.frac >= sB.frac ? sA : sB;
    const shadow = sh.n >= 4 && sh.frac >= P.shadowFrac && sh.mz <= P.shadowZ * 0.8;
    // clutter: other strong components within clutterR px
    // clutter: other strong components 100-250 m away (closer ones are likely parts of the same object)
    let clutter = 0, near = 0; for (const [x, y] of strongPts) { const d2 = (x - c.cx) ** 2 + (y - c.cy) ** 2; if (d2 > P.clutterR0 ** 2 && d2 <= P.clutterR ** 2) clutter++; else if (d2 > 0.5 && d2 <= P.clutterR0 ** 2) near++; }
    const lon = B.lon(c.cx), lat = B.lat(c.cy), slope = slopeAt(lon, lat);
    const slopeF = slope < 5 ? 1 : slope < 10 ? 0.7 : 0.4;
    const rough = roughAt(c.cx, c.cy);
    const score = Math.min(c.pk, 15) * (1 + 0.25 * Math.log2(npx)) * (shadow ? 1.3 : 1) / (1 + clutter / 3) / (1 + Math.max(0, rough - P.roughBase) / P.roughBase) * slopeF;
    cand.push({ kind: 'compact', lon, lat, maxDim_m: +maxDim.toFixed(0), area_m2: Math.round(npx * dx * dy), npx, peakZ: +c.pk.toFixed(1), meanZ: +(c.sz / npx).toFixed(1), shadow, shadowFrac: +sh.frac.toFixed(2), shadowZ: +sh.mz.toFixed(2), clutter250m: clutter, partsWithin100m: near, rough250m: +rough.toFixed(3), slopeDeg: +slope.toFixed(1), score: +score.toFixed(2), large: maxDim > P.coreMaxDim, x: c.cx, y: c.cy });
  }

  // patches: raised mean echo over 60-600 m against a ~600 m background
  const Rb = P.patchBgR, Ia = integral(W, H, i => valid[i] ? s[i] : 0), Ib = integral(W, H, i => valid[i] ? s[i] * s[i] : 0);
  const zp = new Float32Array(N), okp = new Uint8Array(N);
  { const sm = P.patchSmR; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (!valid[i]) continue; const n = boxSum(Ic, W, H, x, y, Rb); if (n < 0.5 * (2 * Rb + 1) ** 2) continue; const m = boxSum(Ia, W, H, x, y, Rb) / n, sdv = Math.max(2, Math.sqrt(Math.max(0, boxSum(Ib, W, H, x, y, Rb) / n - m * m))); const ns = boxSum(Ic, W, H, x, y, sm); if (ns < 0.7 * (2 * sm + 1) ** 2) continue; zp[i] = (boxSum(Ia, W, H, x, y, sm) / ns - m) / sdv; okp[i] = 1; } }
  const lab2 = new Int32Array(N); let n2 = 0;
  for (let i0 = 0; i0 < N; i0++) {
    if (lab2[i0] || !okp[i0] || zp[i0] < P.patchSeed) continue; n2++; const st = [i0], px = []; lab2[i0] = n2; let big = false;
    while (st.length) { const i = st.pop(); px.push(i); if (px.length > 40000) big = true; const x = i % W, y = (i / W) | 0;
      for (let d = -1; d <= 1; d++) for (let e = -1; e <= 1; e++) { const xx = x + e, yy = y + d; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const j = yy * W + xx; if (!lab2[j] && okp[j] && zp[j] >= P.patchGrow) { lab2[j] = n2; st.push(j); } } }
    if (big) continue;
    let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, pk = 0, sz = 0; const n = px.length;
    for (const i of px) { const x = (i % W) * dx, y = ((i / W) | 0) * dy; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; pk = Math.max(pk, zp[i]); sz += zp[i]; }
    const mxp = sx / n, myp = sy / n, cxx = sxx / n - mxp * mxp, cyy = syy / n - myp * myp, cxy = sxy / n - mxp * myp;
    const tr = cxx + cyy, det = cxx * cyy - cxy * cxy, l1 = tr / 2 + Math.sqrt(Math.max(0, tr * tr / 4 - det)), l2 = Math.max(1e-6, tr / 2 - Math.sqrt(Math.max(0, tr * tr / 4 - det)));
    const len = 4 * Math.sqrt(l1), wid = 4 * Math.sqrt(l2), aspect = len / Math.max(wid, 1);
    const majAng = 0.5 * Math.atan2(2 * cxy, cxx - cyy);     // major axis angle in (x east, y south) metric coords
    const alongTrack = Math.abs(Math.cos(majAng) * ux + Math.sin(majAng) * uy) < 0.5;   // major axis ~ perpendicular to across-track
    const pcx = mxp / dx, pcy = myp / dy; if (!inCore(Math.round(pcx), Math.round(pcy))) continue;
    if (len < P.patchMinDim || len > P.patchMaxDim || aspect > P.patchMaxAspect) continue;
    const lon = B.lon(pcx), lat = B.lat(pcy), slope = slopeAt(lon, lat);
    // how many compact targets sit inside the patch (a debris field should hold several)
    let inside = 0; for (const c of comps) { const i = Math.round(c.cy) * W + Math.round(c.cx); if (lab2[i] === n2) inside++; }
    const slopeF = slope < 5 ? 1 : slope < 10 ? 0.7 : 0.4;
    const rough = roughAt(pcx, pcy);
    const score = Math.min(pk, 6) * 2 * (1 + Math.min(inside, 10) / 5) * (alongTrack && aspect > 1.8 ? 0.5 : 1) * slopeF;
    cand.push({ kind: 'patch', lon, lat, maxDim_m: Math.round(len), width_m: Math.round(wid), aspect: +aspect.toFixed(1), area_m2: Math.round(n * dx * dy), peakZ: +pk.toFixed(2), meanZ: +(sz / n).toFixed(2), targetsInside: inside, alongTrack, rough250m: +rough.toFixed(3), slopeDeg: +slope.toFixed(1), score: +score.toFixed(2), x: pcx, y: pcy });
  }

  // tile stats
  let nValid = 0, nShadowLike = 0, nOk = 0;
  for (let y = B.core[1]; y < B.core[3]; y++) for (let x = B.core[0]; x < B.core[2]; x++) { const i = y * W + x; if (!valid[i]) continue; nValid++; if (ok[i]) nOk++; if (cfg.invert ? v[i] >= 250 : v[i] <= 3) nShadowLike++; }
  return { cand, z, valid, ok, stats: { validKm2: nValid * dx * dy / 1e6, shadowLikeKm2: nShadowLike * dx * dy / 1e6, trackBearing: +trackBearing.toFixed(0), trackCoherence: +coher.toFixed(2), pxM: [+dx.toFixed(2), +dy.toFixed(2)] } };
}

async function scanBox(name, w, s, e, n) {
  const M = await open(name); const B = await readBox(M, w, s, e, n, P.margin);
  B.rxDeg = M.rx; B.ryDeg = M.ry; B.core = [P.margin, P.margin, B.W - P.margin, B.H - P.margin];
  let any = false; for (let i = 0; i < B.v.length; i += 97) if (!M.cfg.nodata.includes(B.v[i])) { any = true; break; }
  if (!any) return null;
  const R = analyse(B, M.cfg, (s + n) / 2); R.B = B; R.M = M; return R;
}

// ---------- PNG crops ----------
async function cropPng(name, lat, lon, halfM, out, mark) {
  const sharp = require('sharp'); const M = await open(name); const [mx, my] = ll2m(lat);
  const B = await readBox(M, lon - halfM / mx, lat - halfM / my, lon + halfM / mx, lat + halfM / my);
  const vals = []; for (const x of B.v) if (!M.cfg.nodata.includes(x)) vals.push(M.cfg.invert ? 255 - x : x);
  vals.sort((a, b) => a - b); const lo = vals[Math.floor(vals.length * 0.01)] ?? 0, hi = vals[Math.floor(vals.length * 0.995)] ?? 255;
  const o = Buffer.alloc(B.W * B.H * 3);
  for (let i = 0; i < B.W * B.H; i++) { const x = B.v[i]; const g = M.cfg.nodata.includes(x) ? 0 : Math.max(0, Math.min(255, ((M.cfg.invert ? 255 - x : x) - lo) / Math.max(1, hi - lo) * 255)); o[3 * i] = o[3 * i + 1] = o[3 * i + 2] = g; if (M.cfg.nodata.includes(x)) { o[3 * i] = 40; o[3 * i + 1] = 0; o[3 * i + 2] = 40; } }
  if (mark) { const cx = Math.round((lon - M.ox) / M.rx) - B.x0, cy = Math.round((lat - M.oy) / M.ry) - B.y0, r = Math.max(6, Math.round(mark / 5)); for (let t = 0; t < 360; t += 2) { const x = Math.round(cx + r * Math.cos(t * Math.PI / 180)), y = Math.round(cy + r * Math.sin(t * Math.PI / 180)); if (x >= 0 && y >= 0 && x < B.W && y < B.H && (t % 40) < 24) { const i = 3 * (y * B.W + x); o[i] = 255; o[i + 1] = 60; o[i + 2] = 0; } } }
  const scale = Math.max(1, Math.ceil(480 / B.W));
  await sharp(o, { raw: { width: B.W, height: B.H, channels: 3 } }).resize({ width: B.W * scale, kernel: 'nearest' }).png().toFile(out);
}

// ---------- fetch ----------
async function fetchAll() {
  fs.mkdirSync(RAW, { recursive: true });
  const rng = (a, b) => spawn('curl', ['-s', '--retry', '5', '-r', `${a}-${b}`, ZIP]).stdout;
  for (const [name, m] of Object.entries(MOSAICS)) {
    const out = path.join(RAW, m.file); if (fs.existsSync(out)) { console.log('have', m.file); continue; }
    const [off, method, csize] = m.member;
    const hdr = await new Promise(r => { const ch = []; const s = rng(off, off + 1023); s.on('data', d => ch.push(d)); s.on('end', () => r(Buffer.concat(ch))); });
    const start = off + 30 + hdr.readUInt16LE(26) + hdr.readUInt16LE(28);
    let src = rng(start, start + csize - 1); if (method === 8) src = src.pipe(zlib.createInflateRaw());
    let buf = Buffer.alloc(0), inHdr = true;
    const strip = new Transform({ transform(c, e, cb) { if (!inHdr) return cb(null, c); buf = Buffer.concat([buf, c]); if (buf.length < 30) return cb(); const fl = buf.readUInt16LE(26), el = buf.readUInt16LE(28); if (buf.length < 30 + fl + el) return cb(); inHdr = false; cb(null, buf.slice(30 + fl + el)); buf = null; } });
    await new Promise((res, rej) => { const inf = zlib.createInflateRaw(), o = fs.createWriteStream(out + '.part'); src.pipe(strip).pipe(inf).pipe(o); inf.on('error', rej); o.on('finish', res); });
    fs.renameSync(out + '.part', out); console.log('wrote', m.file, (fs.statSync(out).size / 1e9).toFixed(2), 'GB');
  }
}

module.exports = { MOSAICS, P, open, readBox, analyse, scanBox, cropPng, slopeAt };

// ---------- CLI ----------
if (require.main === module) setImmediate(async () => {   // deferred so the constants below are initialised
  const [cmd, ...a] = process.argv.slice(2);
  if (cmd === 'fetch') return fetchAll();
  if (cmd === 'debug') {
    const lat = +a[0], lon = +a[1], name = a[2] || 'deeptow', half = +(a[3] || 1.5);
    const [mx, my] = ll2m(lat); const t0 = Date.now();
    const R = await scanBox(name, lon - half * 1000 / mx, lat - half * 1000 / my, lon + half * 1000 / mx, lat + half * 1000 / my);
    if (!R) return console.log('no data');
    console.log('stats', JSON.stringify(R.stats), (Date.now() - t0) + ' ms');
    R.cand.sort((p, q) => q.score - p.score);
    for (const c of R.cand.slice(0, +(a[4] || 25))) { const dkm = Math.hypot((c.lon - lon) * mx, (c.lat - lat) * my) / 1000; const { x, y, ...o } = c; console.log(dkm.toFixed(2) + ' km', JSON.stringify(o)); }
    console.log('compact', R.cand.filter(c => c.kind === 'compact').length, 'patch', R.cand.filter(c => c.kind === 'patch').length);
    return;
  }
  if (cmd === 'crop') return cropPng(a[2] || 'deeptow', +a[0], +a[1], +(a[3] || 400), a[4] || 'crop.png', 40);
  if (cmd === 'crops') return writeCrops(+(a[0] || 40), a[1]);
  if (cmd === 'full') { await runFull(); return writeCrops(40); }
  if (cmd === 'summarise') return summariseFull();
  await runPilot();
  await writeCrops(40);
});

// PNG crops (1 km across, normal polarity: bright = strong echo, purple = no data, orange ring = candidate) of the top
// candidates that are not the two known wrecks, plus the controls, and a contact sheet (optional path).
async function writeCrops(n, sheet) {
  const sharp = require('sharp'); const J = JSON.parse(fs.readFileSync(path.join(ROOT, 'sources', 'sonar-scan.json')));
  for (const f of fs.readdirSync(OUTD)) if (f.endsWith('.png')) fs.unlinkSync(path.join(OUTD, f));
  const picks = [...J.controls.filter(c => c.best).map(c => ({ ...c.best, label: c.id + ' (control)' })), ...J.candidates.filter(c => !c.known).slice(0, n).map(c => ({ ...c, label: `#${c.rank} ${c.mosaic} ${c.kind} ${c.maxDim_m} m s${c.score}` }))];
  const files = [];
  for (const c of picks) { const f = path.join(OUTD, `${c.rank != null ? String(c.rank).padStart(3, '0') : 'ctl'}_${c.mosaic}_${c.lat.toFixed(4)}_${c.lon.toFixed(4)}.png`.replace(/-/g, 'm')); await cropPng(c.mosaic, c.lat, c.lon, 500, f, Math.max(20, c.maxDim_m)); files.push({ f, label: c.label }); }
  console.log('crops', files.length);
  const out = sheet || path.join(OUTD, 'contact-sheet.png'); const cell = 300, cols = 6, rows = Math.ceil(files.length / cols);
  const comps = []; for (const [i, { f, label }] of files.entries()) { const buf = await sharp(f).resize(cell, cell, { fit: 'fill', kernel: 'nearest' }).toBuffer(); comps.push({ input: buf, left: (i % cols) * cell, top: Math.floor(i / cols) * (cell + 22) + 22 }); comps.push({ input: Buffer.from(`<svg width="${cell}" height="22"><rect width="100%" height="100%" fill="#111"/><text x="4" y="16" font-family="Arial" font-size="13" fill="#fff">${label.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text></svg>`), left: (i % cols) * cell, top: Math.floor(i / cols) * (cell + 22) }); }
  await sharp({ create: { width: cols * cell, height: rows * (cell + 22), channels: 3, background: '#111' } }).composite(comps).png().toFile(out);
  console.log('sheet', out);
}

// ---------- the pilot run ----------
const CONTROLS = [   // WA Museum Report 322 (Anderson 2018), positions as printed
  { id: 'IOS-001', lat: -(37 + 40 / 60 + 18 / 3600), lon: 89 + 23 / 60 + 5 / 3600, what: 'wooden sailing ship (W. Gordon?), debris scattered over ~30,000 m2, 3,900 m deep; found by deep-tow side-scan 19 May 2015', expect: 'patch' },
  { id: 'IOS-002', lat: -(37 + 53 / 60 + 28 / 3600), lon: 88 + 59 / 60 + 14 / 3600, what: 'iron sailing ship (West Ridge?), 75 m long, upright, 3,732 m deep; found 19 Dec 2015; coal field HH0009A 700 m SE', expect: 'compact' },
];
const REVIEW_2022 = { lat: -33.177, lon: 95.3, r10nm: 18.52 };   // GA/ATSB MH370 Data Review (8 Mar 2022): 40 NM review, ~all of 10 NM covered
const T_FLAG = 12;   // score threshold: both positive controls reach it in the deep-tow mosaic (see controls in the output)
function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }
const km = (la1, lo1, la2, lo2) => Math.hypot((lo2 - lo1) * 111.32 * Math.cos((la1 + la2) / 2 * Math.PI / 180), (la2 - la1) * 110.95);
function distToLine(la, lo, line) { let d = 1e9; for (let i = 1; i < line.length; i++) { const [x1, y1] = line[i - 1], [x2, y2] = line[i]; if (Math.max(y1, y2) < la - 1 || Math.min(y1, y2) > la + 1) continue; for (let t = 0; t <= 1; t += 0.05) d = Math.min(d, km(la, lo, y1 + (y2 - y1) * t, x1 + (x2 - x1) * t)); } return d; }
const tileKey = (la0, lo0) => `S${(-la0 - 0.1).toFixed(1)}-${(-la0).toFixed(1)}_E${lo0.toFixed(1)}`;

async function pickTiles() {
  const L = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'layers', f)));
  const arc = L('arc7.geojson').features[0].geometry.coordinates; const arcL = Array.isArray(arc[0][0]) ? arc.flat() : arc;
  const tiles = new Map(); const add = (la0, lo0, set, mosaics, why) => { la0 = +la0.toFixed(1); lo0 = +lo0.toFixed(1); const k = tileKey(la0, lo0); const t = tiles.get(k) || { key: k, la0, lo0, sets: [], mosaics: new Set(), why: [] }; if (!t.sets.includes(set)) t.sets.push(set); mosaics.forEach(m => t.mosaics.add(m)); if (why && !t.why.includes(why)) t.why.push(why); tiles.set(k, t); };
  // (a) route-fit end: tiles whose centre is within 15 km of the 7th arc, 37.5-39.5 S
  for (let la0 = -39.5; la0 < -37.55; la0 += 0.1) for (let lo0 = 84.5; lo0 < 90.5; lo0 += 0.1) { if (distToLine(la0 + 0.05, lo0 + 0.05, arcL) <= 15) add(la0, lo0, 'a-route-end', ['deeptow', 'auv', 'dhj'], 'within 15 km of the 7th arc, 37.5-39.5S'); }
  // (b) steep patches already flagged in the repo (layers/steep-patches.geojson)
  for (const f of L('steep-patches.geojson').features) {
    const p = f.properties, xs = [], ys = []; JSON.stringify(f.geometry.coordinates).replace(/\[(-?[\d.]+),(-?[\d.]+)\]/g, (m, a, b) => { xs.push(+a); ys.push(+b); });
    if (p.rank > 12 && !/^(19|20|21|22|32|40)$/.test(String(p.rank))) continue;   // top 12 + every patch inside the route-fit end
    const mos = /Phoenix/.test(p.covered_by) ? ['gophoenix', 'dhj'] : ['deeptow', 'auv', 'dhj'];
    for (let la0 = Math.floor(Math.min(...ys) * 10) / 10; la0 < Math.max(...ys); la0 += 0.1) for (let lo0 = Math.floor(Math.min(...xs) * 10) / 10; lo0 < Math.max(...xs); lo0 += 0.1) add(la0, lo0, 'b-steep', mos, `steep patch #${p.rank}`);
  }
  // (c) 2022 GA review: the 10 NM circle around 33.177S 95.3E, almost fully covered by Go Phoenix SAS
  for (let la0 = -33.5; la0 < -32.9; la0 += 0.1) for (let lo0 = 95.0; lo0 < 95.6; lo0 += 0.1) if (km(la0 + 0.05, lo0 + 0.05, REVIEW_2022.lat, REVIEW_2022.lon) <= REVIEW_2022.r10nm + 4) add(la0, lo0, 'c-review-2022', ['gophoenix', 'deeptow', 'dhj'], 'GA 2022 review, 10 NM circle');
  // positive controls: the tile holding each published wreck position (both lie ~38 km E of the reference arc)
  for (const k of CONTROLS) add(Math.floor(k.lat * 10) / 10, Math.floor(k.lon * 10) / 10, 'k-control', ['deeptow', 'auv'], 'positive control ' + k.id);
  // negatives: 24 random deep-tow tiles 33-37 S on gentle seabed, away from the sets above
  const M = await open('deeptow'); const r = rng(370); const neg = [];
  while (neg.length < 24) {
    const la0 = Math.floor((-37 + 4 * r()) * 10) / 10, lo0 = Math.floor((89 + 6.5 * r()) * 10) / 10, k = tileKey(+la0.toFixed(1), +lo0.toFixed(1));
    if (tiles.has(k) || neg.includes(k)) continue;
    if (slopeAt(lo0 + 0.05, la0 + 0.05) > 4) continue;
    const ov = await M.tif.getImage(4); const f = M.W / ov.getWidth(); const x = Math.floor((lo0 + 0.05 - M.ox) / (M.rx * f)), y = Math.floor((la0 + 0.05 - M.oy) / (M.ry * f));
    if (x < 1 || y < 1 || x >= ov.getWidth() - 1 || y >= ov.getHeight() - 1) continue;
    const [v] = await ov.readRasters({ window: [x - 1, y - 1, x + 2, y + 2] }); if ([...v].filter(q => q > 0).length < 9) continue;
    neg.push(k); add(la0, lo0, 'n-negative', ['deeptow'], 'random background tile (gentle seabed)');
  }
  return [...tiles.values()];
}

async function runPilot() {
  const t0 = Date.now(); fs.mkdirSync(OUTD, { recursive: true });
  const tiles = await pickTiles(); console.log('tiles', tiles.length, Object.entries(tiles.reduce((o, t) => { t.sets.forEach(s => o[s] = (o[s] || 0) + 1); return o; }, {})));
  const all = [], tileOut = [];
  for (const [ti, t] of tiles.entries()) {
    const rec = { key: t.key, sets: t.sets, why: t.why, bbox: [t.lo0, t.la0, +(t.lo0 + 0.1).toFixed(1), +(t.la0 + 0.1).toFixed(1)], mosaics: {} };
    for (const m of t.mosaics) {
      const R = await scanBox(m, t.lo0, t.la0, t.lo0 + 0.1, t.la0 + 0.1); if (!R || R.stats.validKm2 < 0.5) continue;
      const cs = R.cand.map(({ x, y, ...c }) => ({ ...c, mosaic: m, tile: t.key, sets: t.sets }));
      rec.mosaics[m] = { ...R.stats, validKm2: +R.stats.validKm2.toFixed(2), shadowLikeKm2: +R.stats.shadowLikeKm2.toFixed(3), nCompact: cs.filter(c => c.kind === 'compact').length, nPatch: cs.filter(c => c.kind === 'patch').length, nFlag: cs.filter(c => c.score >= T_FLAG).length, scoreHist: [8, 10, 12, 15, 20, 25].map(s => cs.filter(c => c.score >= s).length) };
      for (const c of cs) if (c.score >= 6) all.push(c);
    }
    tileOut.push(rec);
    if (ti % 20 === 0) console.log(ti, t.key, ((Date.now() - t0) / 1000) | 0, 's');
  }
  // known objects and context
  const auvM = await open('auv');
  for (const c of all) {
    for (const k of CONTROLS) { const d = km(c.lat, c.lon, k.lat, k.lon); if (d < 1.0) c.known = `${k.id} (${d.toFixed(2)} km)`; }
    c.lat = +c.lat.toFixed(5); c.lon = +c.lon.toFixed(5);
  }
  // AUV coverage at the flagged ones (AUV close look in 2015-17 = infill or a contact investigation)
  for (const c of all.filter(c => c.score >= T_FLAG)) { const x = Math.floor((c.lon - auvM.ox) / auvM.rx), y = Math.floor((c.lat - auvM.oy) / auvM.ry); let a = 0; if (x > 0 && y > 0 && x < auvM.W && y < auvM.H) { const [v] = await auvM.im.readRasters({ window: [x, y, x + 1, y + 1] }); a = v[0]; } c.auvCover = a > 0; }
  // controls
  const controls = CONTROLS.map(k => { const near = all.filter(c => c.mosaic === 'deeptow' && km(c.lat, c.lon, k.lat, k.lon) < 0.3).sort((p, q) => q.score - p.score); const best = near[0]; const tileC = best ? all.filter(c => c.mosaic === 'deeptow' && c.tile === best.tile) : []; return { ...k, detected: !!best && best.score >= T_FLAG, best: best || null, rankInTile: best ? tileC.filter(c => c.score > best.score).length + 1 : null, candidatesInTile: tileC.length, auvBest: (all.filter(c => c.mosaic === 'auv' && km(c.lat, c.lon, k.lat, k.lon) < 0.3).sort((p, q) => q.score - p.score)[0]) || null }; });
  // false alarms per km2 on the negative tiles, per threshold
  const negT = tileOut.filter(t => t.sets.includes('n-negative') && t.mosaics.deeptow); const negKm2 = negT.reduce((a, t) => a + t.mosaics.deeptow.validKm2, 0);
  const negKeys = new Set(negT.map(t => t.key)); const fa = {}; for (const s of [8, 10, 12, 15, 20, 25]) { const n = all.filter(c => c.mosaic === 'deeptow' && negKeys.has(c.tile) && c.score >= s).length; fa[s] = { n, perKm2: +(n / negKm2).toFixed(4) }; }
  // area summary
  const area = {}; for (const t of tileOut) for (const [m, s] of Object.entries(t.mosaics)) for (const set of t.sets) { area[set] = area[set] || {}; area[set][m] = +((area[set][m] || 0) + s.validKm2).toFixed(1); }
  const flagged = all.filter(c => c.score >= T_FLAG).sort((p, q) => q.score - p.score);
  flagged.forEach((c, i) => c.rank = i + 1);
  for (const c of flagged) c.reason = reason(c);
  const out = { generated: new Date().toISOString().slice(0, 10), script: 'src/sonar-scan.js', data: 'GA MH370 Phase 2 5 m sonar mosaics (ga/120969), CC BY 4.0; Governments of Australia, Malaysia and the PRC, 2018',
    params: P, threshold: T_FLAG, controls, falseAlarms: { negativeTiles: negT.length, negativeKm2: +negKm2.toFixed(1), byScore: fa }, areaKm2: area,
    counts: { tiles: tileOut.length, candidatesScoreGe6: all.length, flagged: flagged.length, flaggedBySet: flagged.reduce((o, c) => { c.sets.forEach(s => o[s] = (o[s] || 0) + 1); return o; }, {}), flaggedByMosaic: flagged.reduce((o, c) => { o[c.mosaic] = (o[c.mosaic] || 0) + 1; return o; }, {}) },
    candidates: flagged, tiles: tileOut, seconds: ((Date.now() - t0) / 1000) | 0 };
  fs.writeFileSync(path.join(ROOT, 'sources', 'sonar-scan.json'), JSON.stringify(out, null, 1));
  fs.writeFileSync(path.join(OUTD, 'all-candidates.json'), JSON.stringify(all));
  console.log('controls', JSON.stringify(controls.map(c => [c.id, c.detected, c.best && c.best.score, c.rankInTile, c.candidatesInTile])), 'FA', JSON.stringify(fa), 'flagged', flagged.length, 'area', JSON.stringify(area));
  await writeGeo(out);
  console.log('done', ((Date.now() - t0) / 1000) | 0, 's');
}
function reason(c) {
  const r = [];
  if (c.known) r.push('known shipwreck ' + c.known);
  if (c.kind === 'compact') r.push(`compact strong echo ${c.maxDim_m} m, peak ${c.peakZ} sd above local background${c.npx > 1 ? `, ${c.npx} px` : ', single pixel'}`);
  else r.push(`raised-echo patch ${c.maxDim_m} x ${c.width_m} m (mean ${c.meanZ} sd), ${c.targetsInside} strong targets inside`);
  if (c.shadow) r.push('acoustic shadow on one side');
  if (c.large) r.push('larger than 60 m');
  if (c.slopeDeg >= 8) r.push(`on steep ground (ETOPO slope ${c.slopeDeg} deg): likely geology`);
  if (c.clutter250m >= 3) r.push(`${c.clutter250m} other strong targets within 250 m: rough ground`);
  if (c.auvCover) r.push('inside AUV coverage (looked at more closely in 2015-17)');
  if (c.mosaic !== 'deeptow') r.push(`${c.mosaic} mosaic: detector not calibrated on this sonar`);
  return r.join('; ');
}
async function writeGeo(out) {
  const feats = [];
  for (const t of out.tiles) {
    const ms = Object.entries(t.mosaics); if (!ms.length) continue; const [w, s, e, n] = t.bbox; const nf = ms.reduce((a, [, v]) => a + v.nFlag, 0);
    feats.push({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [[[w, s], [e, s], [e, n], [w, n], [w, s]]] }, properties: { layer: 'sonar-scan', kind: 'scanned-tile', tile: t.key, sets: t.sets.join(','), why: t.why.join('; '), status: nf ? `scanned, ${nf} flagged` : 'scanned, nothing flagged', flagged: nf, sonar_km2: Object.fromEntries(ms.map(([m, v]) => [m, v.validKm2])), in_swath_shadow_km2: Object.fromEntries(ms.map(([m, v]) => [m, v.shadowLikeKm2])), method: 'derived', source: 'GA MH370 Phase 2 5 m sonar mosaics (CC BY 4.0); src/sonar-scan.js' } });
  }
  for (const c of out.candidates) feats.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [c.lon, c.lat] }, properties: { layer: 'sonar-scan', kind: c.known ? 'known-wreck' : 'candidate', rank: c.rank, score: c.score, mosaic: c.mosaic, type: c.kind, size_m: c.maxDim_m, tile: c.tile, reason: c.reason, confidence: 'Automated flag on a 5 m mosaic. Not a detection of aircraft debris: needs expert review of the full-resolution data.' } });
  fs.writeFileSync(path.join(ROOT, 'data', 'sonar-scan-draft.geojson'), JSON.stringify({ type: 'FeatureCollection', features: feats }));
}
module.exports.runPilot = runPilot; module.exports.pickTiles = pickTiles;

// ---------- the full run (owner-approved 1 Dec 2026): every 0.1-degree tile with data in any of the four mosaics ----------
// Same detector, threshold and controls as the pilot. Progress goes to data/sonar-scan/full-progress.jsonl (one line per
// tile and mosaic) so an interrupted run resumes; `node src/sonar-scan.js summarise` rebuilds the outputs from it.
const PROG = () => path.join(OUTD, 'full-progress.jsonl');
async function fullTiles() {
  const labelled = new Map((await pickTiles()).map(t => [t.key, t]));
  const tiles = new Map();
  for (const name of Object.keys(MOSAICS)) {
    const M = await open(name), lv = (await M.tif.getImageCount()) - 1, ov = await M.tif.getImage(lv);
    const ow = ov.getWidth(), oh = ov.getHeight(), fx = M.W / ow, fy = M.H / oh; const [v] = await ov.readRasters({ samples: [0] });
    const cnt = new Map();
    for (let y = 0; y < oh; y++) for (let x = 0; x < ow; x++) {
      const q = v[y * ow + x]; if (M.cfg.nodata.includes(q) || q === 0) continue;
      const lon = M.ox + (x + 0.5) * fx * M.rx, lat = M.oy + (y + 0.5) * fy * M.ry;
      const la0 = +(Math.floor(lat * 10 + 1e-9) / 10).toFixed(1), lo0 = +(Math.floor(lon * 10 + 1e-9) / 10).toFixed(1);
      const k = tileKey(la0, lo0); const c = cnt.get(k) || { la0, lo0, n: 0 }; c.n++; cnt.set(k, c);
    }
    const [mx, my] = ll2m(-36); const pxKm2 = Math.abs(fx * M.rx) * mx * Math.abs(fy * M.ry) * my / 1e6;
    let kept = 0;
    for (const [k, c] of cnt) {
      if (c.n * pxKm2 < 0.3) continue; kept++;
      const t = tiles.get(k) || { key: k, la0: c.la0, lo0: c.lo0, sets: labelled.has(k) ? [...labelled.get(k).sets] : [], mosaics: [] };
      t.mosaics.push(name); tiles.set(k, t);
    }
    console.log(name, 'tiles with data', kept);
  }
  for (const t of tiles.values()) if (!t.sets.includes('a-route-end')) t.sets.push('rest');   // "rest" = outside the route-fit end
  return [...tiles.values()];
}
async function auvShare(R, t) {   // share of this tile's valid pixels that the AUV mosaic also covers, and a lookup for candidates
  const A = await open('auv'); const B = R.B; const s = 4; let n = 0, both = 0;
  const box = await readBox(A, t.lo0 - 0.002, t.la0 - 0.002, t.lo0 + 0.102, t.la0 + 0.102);
  const auvAt = (lon, lat) => { const x = Math.floor((lon - A.ox) / A.rx) - box.x0, y = Math.floor((lat - A.oy) / A.ry) - box.y0; return x >= 0 && y >= 0 && x < box.W && y < box.H && box.v[y * box.W + x] > 0; };
  for (let y = B.core[1]; y < B.core[3]; y += s) for (let x = B.core[0]; x < B.core[2]; x += s) { if (!R.valid[y * B.W + x]) continue; n++; if (auvAt(B.lon(x), B.lat(y))) both++; }
  return { frac: n ? both / n : 0, auvAt };
}
async function runFull() {
  const t0 = Date.now(); fs.mkdirSync(OUTD, { recursive: true });
  const tiles = await fullTiles(); const jobs = tiles.flatMap(t => t.mosaics.map(m => [t, m]));
  const done = new Set(); if (fs.existsSync(PROG())) for (const l of fs.readFileSync(PROG(), 'utf8').split('\n')) if (l) { const r = JSON.parse(l); done.add(r.key + '|' + r.mosaic); }
  console.log('tiles', tiles.length, 'jobs', jobs.length, 'already done', done.size);
  let i = 0;
  for (const [t, m] of jobs) {
    i++; if (done.has(t.key + '|' + m)) continue;
    const R = await scanBox(m, t.lo0, t.la0, t.lo0 + 0.1, t.la0 + 0.1);
    const rec = { key: t.key, mosaic: m, sets: t.sets, bbox: [t.lo0, t.la0, +(t.lo0 + 0.1).toFixed(1), +(t.la0 + 0.1).toFixed(1)] };
    if (R && R.stats.validKm2 >= 0.3) {
      const A = m === 'auv' ? { frac: 1, auvAt: () => true } : await auvShare(R, t);
      const cs = R.cand.filter(c => c.score >= 8).map(({ x, y, ...c }) => ({ ...c, lat: +c.lat.toFixed(5), lon: +c.lon.toFixed(5), mosaic: m, tile: t.key, sets: t.sets, auvCover: A.auvAt(c.lon, c.lat) }));
      Object.assign(rec, { validKm2: +R.stats.validKm2.toFixed(2), auvKm2: +(R.stats.validKm2 * A.frac).toFixed(2), shadowLikeKm2: +R.stats.shadowLikeKm2.toFixed(3), nCand: R.cand.length, cand: cs });
    }
    fs.appendFileSync(PROG(), JSON.stringify(rec) + '\n');
    if (i % 25 === 0) console.log(i, '/', jobs.length, t.key, m, ((Date.now() - t0) / 1000) | 0, 's');
  }
  await summariseFull();
  console.log('full done', ((Date.now() - t0) / 1000) | 0, 's');
}
async function summariseFull() {
  const recs = fs.readFileSync(PROG(), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)).filter(r => r.validKm2);
  const all = recs.flatMap(r => r.cand);
  for (const c of all) for (const k of CONTROLS) { const d = km(c.lat, c.lon, k.lat, k.lon); if (d < 1.0) c.known = `${k.id} (${d.toFixed(2)} km)`; }
  const BANDS = [8, 10, 12, 15, 20, 25];
  // area and flags by mosaic x region (route-fit end / rest) x AUV coverage (in / out)
  const cell = {}; const get = (m, reg, auv) => { const k = `${m}|${reg}|${auv}`; return cell[k] = cell[k] || { mosaic: m, region: reg, auv, km2: 0, ge: Object.fromEntries(BANDS.map(b => [b, 0])) }; };
  for (const r of recs) {
    const reg = r.sets.includes('a-route-end') ? 'route-fit end' : 'rest', kin = r.mosaic === 'auv' ? r.validKm2 : r.auvKm2;
    get(r.mosaic, reg, 'in AUV coverage').km2 += kin; get(r.mosaic, reg, 'outside AUV coverage').km2 += r.validKm2 - kin;
    for (const c of r.cand) { if (c.known) continue; const g = get(r.mosaic, reg, c.auvCover ? 'in AUV coverage' : 'outside AUV coverage'); for (const b of BANDS) if (c.score >= b) g.ge[b]++; }
  }
  const table = Object.values(cell).map(g => ({ ...g, km2: +g.km2.toFixed(0), perKm2: Object.fromEntries(BANDS.map(b => [b, g.km2 > 1 ? +(g.ge[b] / g.km2).toFixed(4) : null])) }));
  const areaByMosaic = {}; for (const r of recs) areaByMosaic[r.mosaic] = +((areaByMosaic[r.mosaic] || 0) + r.validKm2).toFixed(0);
  const flagsByMosaic = {}; for (const c of all) if (c.score >= T_FLAG && !c.known) flagsByMosaic[c.mosaic] = (flagsByMosaic[c.mosaic] || 0) + 1;
  const controls = CONTROLS.map(k => {
    const best = all.filter(c => c.mosaic === 'deeptow' && km(c.lat, c.lon, k.lat, k.lon) < 0.3).sort((p, q) => q.score - p.score)[0] || null;
    return { ...k, detected: !!best && best.score >= T_FLAG, best, rankOverall: best ? all.filter(c => c.score > best.score).length + 1 : null, auvBest: all.filter(c => c.mosaic === 'auv' && km(c.lat, c.lon, k.lat, k.lon) < 0.3).sort((p, q) => q.score - p.score)[0] || null };
  });
  const neg = recs.filter(r => r.mosaic === 'deeptow' && r.sets.includes('n-negative')), negKm2 = neg.reduce((a, r) => a + r.validKm2, 0);
  const fa = Object.fromEntries(BANDS.map(b => { const n = neg.reduce((a, r) => a + r.cand.filter(c => c.score >= b).length, 0); return [b, { n, perKm2: +(n / negKm2).toFixed(4) }]; }));
  const flagged = all.filter(c => c.score >= T_FLAG).sort((p, q) => q.score - p.score); flagged.forEach((c, i) => { c.rank = i + 1; c.reason = reason(c); });
  // the same object seen in two mosaics (within 100 m) is listed once in the top list
  const top = []; for (const c of flagged) { if (top.length >= 300) break; if (c.known) continue; const twin = top.find(o => km(o.lat, o.lon, c.lat, c.lon) < 0.1); if (twin) { twin.alsoIn = [...(twin.alsoIn || []), `${c.mosaic} #${c.rank}`]; continue; } top.push({ ...c }); }
  const tilesOut = {}; for (const r of recs) { const t = tilesOut[r.key] = tilesOut[r.key] || { key: r.key, bbox: r.bbox, sets: r.sets, sonarKm2: {}, flags: 0 }; t.sonarKm2[r.mosaic] = r.validKm2; t.flags += r.cand.filter(c => c.score >= T_FLAG && !c.known).length; }
  const out = { generated: new Date().toISOString().slice(0, 10), mode: 'full run', script: 'node src/sonar-scan.js full', data: 'GA MH370 Phase 2 5 m sonar mosaics (ga/120969), CC BY 4.0; Governments of Australia, Malaysia and the PRC, 2018',
    params: P, threshold: T_FLAG, controls, falseAlarms: { negativeTiles: neg.length, negativeKm2: +negKm2.toFixed(1), byScore: fa }, areaKm2ByMosaic: areaByMosaic,
    counts: { tiles: Object.keys(tilesOut).length, tilesNothingFlagged: Object.values(tilesOut).filter(t => !t.flags).length, tileMosaicJobs: recs.length, candidatesScoreGe8: all.length, flagged: flagged.filter(c => !c.known).length, flaggedByMosaic: flagsByMosaic },
    table, candidates: top, tiles: Object.values(tilesOut) };
  fs.writeFileSync(path.join(ROOT, 'sources', 'sonar-scan.json'), JSON.stringify(out));
  fs.writeFileSync(path.join(OUTD, 'flags-full.json'), JSON.stringify(flagged));
  console.log('area', JSON.stringify(areaByMosaic), 'flags', JSON.stringify(flagsByMosaic), 'controls', JSON.stringify(controls.map(c => [c.id, c.detected, c.best && c.best.score, c.rankOverall])), 'FA', JSON.stringify(fa));
}
module.exports.runFull = runFull; module.exports.fullTiles = fullTiles;
