// Douglas-Peucker for polygon rings (degrees). Shared by the tracer and the web build.
'use strict';
// on a closed ring the start and end are the same point, so split at the point farthest from the start and simplify both halves
function dp(ring, eps) {
  if (ring.length < 5) return ring;
  let far = 0, fd = -1; for (let i = 1; i < ring.length - 1; i++) { const d = Math.hypot(ring[i][0] - ring[0][0], ring[i][1] - ring[0][1]); if (d > fd) { fd = d; far = i; } }
  const a = dpOpen(ring.slice(0, far + 1), eps), b = dpOpen(ring.slice(far), eps);
  return a.concat(b.slice(1));
}
function dpOpen(pts, eps) {
  if (pts.length < 5) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]];
  while (st.length) {
    const [a, b] = st.pop(); let md = 0, mi = -1; const [x1, y1] = pts[a], [x2, y2] = pts[b], dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1e-12;
    for (let i = a + 1; i < b; i++) { const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + x2 * y1 - y2 * x1) / L; if (d > md) { md = d; mi = i; } }
    if (md > eps) { keep[mi] = 1; st.push([a, mi], [mi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
module.exports = { dp, dpOpen };
