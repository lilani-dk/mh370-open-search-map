// The shortest way by sea between two known ship positions, for drawing a route that does not cross land. Uses the land/sea
// grid in sources/sea-mask.bin (Natural Earth 10m land + minor islands, made by tools/make-sea-mask.js). A segment whose
// straight line stays at sea is kept straight; otherwise A* finds the shortest 8-neighbour path over sea cells (cost = km,
// east-west steps shortened by cos(latitude)), a position on land (a port) is joined to the nearest sea cell, and the path
// is straightened by string pulling (line of sight) so it only bends where land is in the way. Lines are tested the way the
// map draws them: straight on the Mercator map. Deterministic: same input, same output.
//   const { seaRoute, seaLine } = require('./sea-route');
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const SRC = path.join(__dirname, '..', 'sources');
let M = null;
function mask() {
  if (M) return M;
  const meta = JSON.parse(fs.readFileSync(path.join(SRC, 'sea-mask.json'), 'utf8'));
  const bits = zlib.gunzipSync(fs.readFileSync(path.join(SRC, 'sea-mask.bin')));
  const { width: W, height: H, resolution_deg: R, bounds: B } = meta, land = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) land[i] = (bits[i >> 3] >> (7 - (i & 7))) & 1;
  return (M = { W, H, R, B, land, meta });
}
const D2R = Math.PI / 180;
const merc = lat => Math.log(Math.tan(Math.PI / 4 + lat * D2R / 2));
const imerc = y => (2 * Math.atan(Math.exp(y)) - Math.PI / 2) / D2R;
const km = (a, b) => { const p1 = a[1] * D2R, p2 = b[1] * D2R, dp = p2 - p1, dl = (b[0] - a[0]) * D2R;
  return 12742 * Math.asin(Math.sqrt(Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2)); };
const lineKm = l => { let s = 0; for (let i = 1; i < l.length; i++) s += km(l[i - 1], l[i]); return s; };

const cellOf = ([x, y]) => { const { W, H, R, B } = mask(), c = Math.floor((x - B.west) / R), r = Math.floor((B.north - y) / R);
  return c < 0 || r < 0 || c >= W || r >= H ? -1 : r * W + c; };
const centre = i => { const { W, R, B } = mask(); return [B.west + (i % W + 0.5) * R, B.north - (Math.floor(i / W) + 0.5) * R]; };
// off the grid counts as sea (the grid covers everywhere the ships go)
const isLand = p => { const i = cellOf(p); return i >= 0 && mask().land[i] === 1; };

// is the straight (Mercator) line from a to b at sea all the way? Sampled every tenth of a cell, each sample with a small
// square margin (BUF degrees, ~330 m) so the line keeps clear of land corners even after the web copies round the
// coordinates (3 decimals) and simplify the line (0.002 degrees) in src/build-web.js
const BUF = 0.003;
function clear(a, b) {
  const { R } = mask(), ya = merc(a[1]), yb = merc(b[1]);
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])) / (R / 10)));
  for (let k = 0; k <= n; k++) {
    const t = k / n, x = a[0] + (b[0] - a[0]) * t, y = imerc(ya + (yb - ya) * t);
    if (isLand([x, y])) return false;
    if (k < 10 || k > n - 10) continue;   // no margin within a cell of the ends (a position close to the coast)
    if (isLand([x - BUF, y - BUF]) || isLand([x + BUF, y - BUF]) || isLand([x - BUF, y + BUF]) || isLand([x + BUF, y + BUF])) return false;
  }
  return true;
}
// nearest sea cell (by km) to a point on land, searching outwards up to maxCells
function snap(p, maxCells = 400) {
  const { W, H, land } = mask(), i0 = cellOf(p); if (i0 < 0 || !land[i0]) return i0;
  const r0 = Math.floor(i0 / W), c0 = i0 % W; let best = -1, bd = Infinity;
  for (let d = 1; d <= maxCells; d++) {
    for (let r = r0 - d; r <= r0 + d; r++) for (let c = c0 - d; c <= c0 + d; c++) {
      if (Math.max(Math.abs(r - r0), Math.abs(c - c0)) !== d || r < 0 || c < 0 || r >= H || c >= W) continue;
      const i = r * W + c; if (land[i]) continue; const dk = km(p, centre(i)); if (dk < bd) { bd = dk; best = i; }
    }
    if (best >= 0 && d * mask().R * 111 * 0.5 > bd) break;   // no closer ring can beat it
  }
  return best;
}

// binary min-heap of cell indices keyed by f (ties by index, so the result is deterministic)
function astar(s, g, pad) {
  const { W, H, R, B, land } = mask();
  const rs = Math.floor(s / W), cs = s % W, rg = Math.floor(g / W), cg = g % W;
  const r0 = Math.max(0, Math.min(rs, rg) - pad), r1 = Math.min(H - 1, Math.max(rs, rg) + pad);
  const c0 = Math.max(0, Math.min(cs, cg) - pad), c1 = Math.min(W - 1, Math.max(cs, cg) + pad);
  const w = c1 - c0 + 1, h = r1 - r0 + 1, n = w * h;
  const gs = new Float64Array(n).fill(Infinity), from = new Int32Array(n).fill(-1), done = new Uint8Array(n);
  const KY = R * 110.57, kx = new Float64Array(h);   // km per cell north-south, and east-west per row
  let cosMin = 1; for (let r = 0; r < h; r++) { const c = Math.cos((B.north - (r0 + r + 0.5) * R) * D2R); kx[r] = R * 111.32 * c; if (c < cosMin) cosMin = c; }
  const KXmin = R * 111.32 * cosMin, gr = rg - r0, gc = cg - c0, goal = gr * w + gc;
  const hf = (r, c) => Math.hypot((c - gc) * KXmin, (r - gr) * KY);
  const heap = [], fv = new Float64Array(n);
  const less = (a, b) => fv[a] < fv[b] || (fv[a] === fv[b] && a < b);
  const push = v => { heap.push(v); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (!less(heap[i], heap[p])) break; [heap[i], heap[p]] = [heap[p], heap[i]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i;
    if (l < heap.length && less(heap[l], heap[m])) m = l; if (r < heap.length && less(heap[r], heap[m])) m = r; if (m === i) break; [heap[i], heap[m]] = [heap[m], heap[i]]; i = m; } } return top; };
  const sea = (r, c) => !land[(r0 + r) * W + c0 + c];
  const start = (rs - r0) * w + (cs - c0); gs[start] = 0; fv[start] = hf(rs - r0, cs - c0); push(start);
  while (heap.length) {
    const v = pop(); if (done[v]) continue; done[v] = 1;
    if (v === goal) { const out = []; for (let u = v; u >= 0; u = from[u]) out.push((r0 + Math.floor(u / w)) * W + c0 + u % w); return out.reverse(); }
    const r = Math.floor(v / w), c = v % w;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue; const rr = r + dr, cc = c + dc;
      if (rr < 0 || cc < 0 || rr >= h || cc >= w || !sea(rr, cc)) continue;
      if (dr && dc && (!sea(r, cc) || !sea(rr, c))) continue;   // no cutting a land corner diagonally
      const u = rr * w + cc; if (done[u]) continue;
      const cost = gs[v] + Math.hypot(dc * (kx[r] + kx[rr]) / 2, dr * KY);
      if (cost < gs[u]) { gs[u] = cost; from[u] = v; fv[u] = cost + hf(rr, cc); push(u); }
    }
  }
  return null;
}

// string pulling: from each kept point, go as far along the path as the line of sight allows; repeat until nothing changes
function pull(pts) {
  for (let pass = 0; pass < 4; pass++) {
    const out = [pts[0]]; let a = 0;
    while (a < pts.length - 1) { let j = a + 1; while (j + 1 < pts.length && clear(pts[a], pts[j + 1])) j++; out.push(pts[j]); a = j; }
    if (out.length === pts.length) return out; pts = out;
  }
  return pts;
}

// a -> b by sea: { coords, rerouted, straight_km, route_km }. coords start at a and end at b exactly.
function seaRoute(a, b) {
  const straight = km(a, b), keep = { coords: [a, b], rerouted: false, straight_km: straight, route_km: straight };
  const sa = snap(a), sb = snap(b); if (sa < 0 || sb < 0) return keep;   // off the grid: leave it
  const pa = isLand(a) ? centre(sa) : a, pb = isLand(b) ? centre(sb) : b;
  if (clear(pa, pb)) return keep;
  let cells = null; for (let pad = 40; !cells && pad < 8000; pad *= 3) cells = astar(sa, sb, pad);
  if (!cells) return keep;
  const mid = cells.slice(1, -1).map(centre);
  const core = pull([pa, ...mid, pb]);
  const coords = [...(pa !== a ? [a] : []), ...core, ...(pb !== b ? [b] : [])];
  return { coords, rerouted: true, straight_km: straight, route_km: lineKm(coords) };
}

// a whole track: AIS positions kept as they are, the legs between them routed by sea.
// Returns { coords, legs, rerouted, straight_km, route_km }; a rerouted leg also has via, its points between the two positions
function seaLine(points, dec = 3) {
  const f = 10 ** dec, rd = p => [Math.round(p[0] * f) / f, Math.round(p[1] * f) / f];
  const coords = [points[0]], legs = []; let rerouted = 0, s = 0, r = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    if (a[0] === b[0] && a[1] === b[1]) continue;
    const res = seaRoute(a, b); s += res.straight_km; r += res.route_km; if (res.rerouted) rerouted++;
    legs.push({ from: a, to: b, rerouted: res.rerouted, straight_km: res.straight_km, route_km: res.route_km, ...(res.rerouted ? { via: res.coords.slice(1, -1).map(rd) } : {}) });
    for (const p of res.coords.slice(1, -1)) coords.push(rd(p));
    coords.push(b);
  }
  return { coords, legs, rerouted, straight_km: s, route_km: r };
}

module.exports = { seaRoute, seaLine, isLand, clear, mask, km };
