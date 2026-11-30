// Rasterises (Multi)Polygon geometries onto a lon/lat grid (row 0 = north, cell centres sampled, even-odd rule so holes
// stay empty). Shared by the gap finder and the residual-probability grid.
'use strict';
// box = [west, south, east, north], step in degrees; returns { W, H, grid: Uint8Array }
function rasterise(geoms, box, step, grid) {
  const W = Math.round((box[2] - box[0]) / step), H = Math.round((box[3] - box[1]) / step);
  grid = grid || new Uint8Array(W * H);
  for (const geom of geoms) {
    const rings = (geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates).flat();
    for (let row = 0; row < H; row++) {
      const lat = box[3] - (row + 0.5) * step, xs = [];
      for (const r of rings) for (let i = 1; i < r.length; i++) {
        const [x1, y1] = r[i - 1], [x2, y2] = r[i];
        if ((y1 > lat) !== (y2 > lat)) xs.push(x1 + (lat - y1) * (x2 - x1) / (y2 - y1));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const c0 = Math.max(0, Math.ceil((xs[k] - box[0]) / step - 0.5)), c1 = Math.min(W - 1, Math.floor((xs[k + 1] - box[0]) / step - 0.5));
        for (let c = c0; c <= c1; c++) grid[row * W + c] = 1;
      }
    }
  }
  return { W, H, grid };
}
// fraction of each coarse cell covered, from a fine grid (factor k fine cells per coarse cell side)
function coarsen(fine, W, H, k) {
  const w = Math.floor(W / k), h = Math.floor(H / k), out = new Float32Array(w * h);
  for (let y = 0; y < h * k; y++) for (let x = 0; x < w * k; x++) if (fine[y * W + x]) out[((y / k) | 0) * w + ((x / k) | 0)]++;
  for (let i = 0; i < out.length; i++) out[i] /= k * k;
  return { w, h, frac: out };
}
module.exports = { rasterise, coarsen };
