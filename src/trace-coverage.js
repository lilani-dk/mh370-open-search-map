// Traces the sonar coverage of the 2014-2017 search from Geoscience Australia's raster map layers (AusSeabed WMS), for the
// surveys that are not offered as vector outlines: the autonomous underwater vehicle (AUV) side-scan and the two synthetic
// aperture sonar (SAS) surveys. Method (stated in every feature): the layer is requested as transparent PNG tiles of 2 x 2
// degrees at 2048 x 2048 pixels (about 100 m per pixel); every non-transparent pixel counts as covered; the covered pixels are
// turned into outlines with marching squares (d3-contour) and simplified to ~150 m.
//   node src/trace-coverage.js            (writes layers/atsb-2014-2017-*-traced.geojson; tiles cached in data/tiles/)
'use strict';
const fs = require('fs'), path = require('path');
const { PNG } = require('pngjs');
const WMS = 'https://warehouse.ausseabed.gov.au/geoserver/wms';
const OUT = path.join(__dirname, '..', 'layers'), CACHE = path.join(__dirname, '..', 'data', 'tiles');
const TILE = 2, PX = 2048, SIMPLIFY = 0.0015;   // degrees, pixels per tile, Douglas-Peucker tolerance in degrees (~150 m)

const LAYERS = [
  { id: 'atsb-2014-2017-auv-sss-traced', layer: 'MH370_Phase_2_Sonar_Imagery_Backscatter_Inverse_Autonomous_Underwater_Vehicle__SSS__5m_2018',
    bbox: [86, -40, 97, -32], what: 'Autonomous underwater vehicle side-scan sonar, 2014-2017 search (mainly gap filling in steep terrain)' },
  { id: 'atsb-2014-2017-sas-dhj-traced', layer: 'MH370_Phase_2_Sonar_Imagery_Backscatter_Wide_DHJ__SAS__5m_2018',
    bbox: [88, -38, 96, -32], what: 'Synthetic aperture sonar (DHJ), 2014-2017 search' },
  { id: 'atsb-2014-2017-sas-gophoenix-traced', layer: 'MH370_Phase_2_Sonar_Imagery_Backscatter_Wide_GoPhoenix__SAS__5m_2018',
    bbox: [92, -36, 96, -32], what: 'Synthetic aperture sonar (Go Phoenix), 2014-2017 search' },
];

const R = 6371.0088, rad = Math.PI / 180;
const ringArea = r => { let s = 0; for (let i = 0; i < r.length - 1; i++) { const [a, b] = r[i], [c, d] = r[i + 1]; s += (c - a) * rad * (2 + Math.sin(b * rad) + Math.sin(d * rad)); } return Math.abs(s * R * R / 2); };
const polyArea = p => p.reduce((t, r, i) => t + (i ? -1 : 1) * ringArea(r), 0);
// Douglas-Peucker on a closed ring: split at the point farthest from the start, simplify both halves (on a closed ring the
// start and end are the same point, so the plain algorithm would measure every point against a line of length zero)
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
const r5 = v => Math.round(v * 1e5) / 1e5;

async function tile(L, x, y) {
  const f = path.join(CACHE, `${L.id}_${x}_${y}.png`);
  if (!fs.existsSync(f)) {
    const url = `${WMS}?service=WMS&version=1.1.1&request=GetMap&layers=ausseabed:${L.layer}&styles=&bbox=${x},${y},${x + TILE},${y + TILE}&width=${PX}&height=${PX}&srs=EPSG:4326&format=image/png&transparent=true`;
    const res = await fetch(url); if (!res.ok) throw new Error(`${L.id} ${x},${y}: HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.subarray(1, 4).toString() !== 'PNG') throw new Error(`${L.id} ${x},${y}: not a PNG: ${buf.subarray(0, 200).toString()}`);
    fs.writeFileSync(f, buf);
  }
  return PNG.sync.read(fs.readFileSync(f));
}

(async () => {
  const { contours } = await import('d3-contour');
  fs.mkdirSync(CACHE, { recursive: true });
  const fetched = new Date().toISOString().slice(0, 10);
  for (const L of LAYERS) {
    const polys = [];
    for (let x = L.bbox[0]; x < L.bbox[2]; x += TILE) for (let y = L.bbox[1]; y < L.bbox[3]; y += TILE) {
      const png = await tile(L, x, y);
      const v = new Float64Array(png.width * png.height); let any = 0;
      for (let i = 0; i < v.length; i++) if (png.data[i * 4 + 3] > 0) { v[i] = 1; any++; }
      if (!any) continue;
      const mp = contours().size([png.width, png.height]).thresholds([0.5])(v)[0];
      const sx = TILE / png.width, sy = TILE / png.height;
      for (const poly of mp.coordinates) {
        const rings = poly.map(r => dp(r.map(([px, py]) => [x + px * sx, y + TILE - py * sy]), SIMPLIFY)).filter(r => r.length >= 4);
        if (rings.length) polys.push(rings.map(r => r.map(([a, b]) => [r5(a), r5(b)])));
      }
    }
    const area = Math.round(polys.reduce((s, p) => s + polyArea(p), 0));
    const feature = { type: 'Feature', geometry: { type: 'MultiPolygon', coordinates: polys }, properties: {
      layer: L.id, search: 'ATSB-led underwater search 2014-2017', kind: 'coverage', what: L.what, method: 'traced',
      confidence: 'traced from the raster at ~100 m per pixel: where the published imagery has data; small gaps under ~100 m are lost',
      traced_from: 'Geoscience Australia, AusSeabed WMS layer ausseabed:' + L.layer, source_url: WMS, fetched, area_km2: area,
      licence: 'Derived from data CC BY 4.0, Governments of Australia, Malaysia and the People\'s Republic of China; this layer CC BY 4.0' } };
    fs.writeFileSync(path.join(OUT, L.id + '.geojson'), JSON.stringify({ type: 'FeatureCollection', features: [feature] }) + '\n');
    console.log(L.id, polys.length, 'polygons,', area.toLocaleString('en'), 'km2');
  }
})().catch(e => { console.error(e); process.exit(1); });
