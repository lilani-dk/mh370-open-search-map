// "Probably searched" from a ship's hourly AIS positions: the hours it moved slowly inside the search zone (as while its
// AUVs search) drawn as lines, widened by W km. W is calibrated so the 2025-26 total matches the area Malaysia reported
// (src/gfw-track.js). Uses a distance grid (0.005 deg, about 0.5 km): every cell's distance in km to the nearest slow
// segment, so each width is one threshold. Shared by src/gfw-track.js.
'use strict';
const ZONE = { west: 88, east: 100, south: -40, north: -30 };   // the 7th-arc search region (as src/gfw-track.js)
const STEP = 0.005, SLOW_KN = 5, MAX_GAP_H = 2.5;
const rad = Math.PI / 180;
const tms = s => Date.parse(String(s).replace(' ', 'T').replace(/Z?$/, s.length <= 16 ? ':00Z' : 'Z'));
const kmBetween = (a, b) => { const dp = (b.lat - a.lat) * rad, dl = (b.lon - a.lon) * rad, x = Math.sin(dp / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dl / 2) ** 2; return 2 * 6371.0088 * Math.asin(Math.sqrt(x)); };
const inZone = p => p.lat > ZONE.south && p.lat < ZONE.north && p.lon > ZONE.west && p.lon < ZONE.east;

/** The slow segments: consecutive hourly points (no gap over MAX_GAP_H) both in the zone, moving under SLOW_KN. */
function slowSegments(points) {
  const out = [];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], h = (tms(b.utc) - tms(a.utc)) / 36e5;
    if (!(h > 0) || h > MAX_GAP_H || !inZone(a) || !inZone(b)) continue;
    if (kmBetween(a, b) / 1.852 / h < SLOW_KN) out.push([a, b]);
  }
  return out;
}

/** Distance grid (km) to the nearest slow segment: rasterise the segments, then an 8-neighbour two-pass distance sweep. */
function distanceGrid(segments) {
  const W = Math.round((ZONE.east - ZONE.west) / STEP), H = Math.round((ZONE.north - ZONE.south) / STEP), D = new Float32Array(W * H).fill(1e9);
  const col = lon => Math.round((lon - ZONE.west) / STEP), row = lat => Math.round((ZONE.north - lat) / STEP);
  for (const [a, b] of segments) {
    const n = Math.max(1, Math.ceil(kmBetween(a, b) / 0.25));
    for (let k = 0; k <= n; k++) { const c = col(a.lon + (b.lon - a.lon) * k / n), r = row(a.lat + (b.lat - a.lat) * k / n); if (c >= 0 && c < W && r >= 0 && r < H) D[r * W + c] = 0; }
  }
  const dy = STEP * 110.57;
  for (const pass of [0, 1]) {
    for (let ii = 0; ii < H; ii++) {
      const r = pass ? H - 1 - ii : ii, dx = STEP * 111.32 * Math.cos((ZONE.north - (r + 0.5) * STEP) * rad), dd = Math.hypot(dx, dy);
      for (let kk = 0; kk < W; kk++) {
        const c = pass ? W - 1 - kk : kk, i = r * W + c, s = pass ? 1 : -1;   // look at the already-swept neighbours
        let v = D[i];
        const pr = r + s, pc = c + s;
        if (pc >= 0 && pc < W) v = Math.min(v, D[r * W + pc] + dx);
        if (pr >= 0 && pr < H) { v = Math.min(v, D[pr * W + c] + dy); if (pc >= 0 && pc < W) v = Math.min(v, D[pr * W + pc] + dd); if (c - s >= 0 && c - s < W) v = Math.min(v, D[pr * W + c - s] + dd); }
        D[i] = v;
      }
    }
  }
  return { D, W, H };
}

/** km2 of the cells within w km. */
function areaWithin(G, w) {
  let a = 0;
  for (let r = 0; r < G.H; r++) { const c = (STEP * 111.32 * Math.cos((ZONE.north - (r + 0.5) * STEP) * rad)) * (STEP * 110.57); for (let k = 0; k < G.W; k++) if (G.D[r * G.W + k] <= w) a += c; }
  return a;
}

/** The footprint at width w as a MultiPolygon (d3-contour + Douglas-Peucker). */
async function polygon(G, w) {
  const { contours } = await import('d3-contour'), { dp } = require('./simplify');
  const grid = Float64Array.from(G.D, v => (v <= w ? 1 : 0));
  const mp = contours().size([G.W, G.H]).thresholds([0.5])(grid)[0];
  const toLL = ([x, y]) => [+(ZONE.west + x * STEP).toFixed(4), +(ZONE.north - y * STEP).toFixed(4)];
  return { type: 'MultiPolygon', coordinates: mp.coordinates.map(p => p.map(rg => dp(rg, 0.6).map(toLL)).filter(rg => rg.length >= 4)).filter(p => p.length) };
}

module.exports = { ZONE, SLOW_KN, slowSegments, distanceGrid, areaWithin, polygon, tms, inZone };
