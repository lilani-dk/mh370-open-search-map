// Free seabed check at one sonar flag, from Geoscience Australia's public Phase 1 ship multibeam data:
//   1. the deep-tow line's geometry at the spot: bearing of the nearby swath edge, which side the towfish was on (the look
//      direction), and the distance from the spot to the data edge (5 m mosaic, data/sonar-raw/);
//   2. depth, slope and aspect from "Southern Indian Ocean (MH370) Bathymetry 2017 150m" (GA, CC BY 4.0), streamed once
//      out of its zip into data/bathy-ga150/bathy150.tif (EPSG:3857, 150 m cells; 0.2 GB);
//   3. the 30 m multibeam backscatter ("MH370 MBES Search Phase 1 Backscatter Grids 30m 2017", GA ga/150685) on a grid of
//      points around the spot, read value by value with WMS GetFeatureInfo from the AusSeabed GeoServer layer
//      ausseabed:Southern_Indian_Ocean__MH370__Backscatter__30m_2017_OV, so the 0.58 GB zip is not needed.
//   node src/sonar-seabed-check.js <lat> <lon> [label]  -> data/sonar-scan/seabed-<label>.json and .png (backscatter grid)
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), OUTD = path.join(ROOT, 'data', 'sonar-scan');
const S = require('./sonar-scan.js');
const WMS = 'https://warehouse.ausseabed.gov.au/geoserver/wms', BS = 'ausseabed:Southern_Indian_Ocean__MH370__Backscatter__30m_2017_OV';
const BATHY = path.join(ROOT, 'data', 'bathy-ga150', 'bathy150.tif');
const BATHY_ZIP = 'https://files.ausseabed.gov.au/survey/Southern%20Indian%20Ocean%20(MH370)%20Bathymetry%202017%20150m.zip';
const R = 6378137, deg = Math.PI / 180;
const merc = (lat, lon) => [R * lon * deg, R * Math.log(Math.tan(Math.PI / 4 + lat * deg / 2))];
const bearing = (dx, dy) => (Math.atan2(dx, dy) / deg + 360) % 360;   // dx east, dy north -> degrees from north

async function edgeGeometry(lat, lon) {
  // deep-tow valid/no-data mask in a 4 km box; boundary pixels near the spot, fitted with a line (PCA)
  const M = await S.open('deeptow'); const [mx, my] = [111320 * Math.cos(lat * deg), 110950], h = 2000;
  const B = await S.readBox(M, lon - h / mx, lat - h / my, lon + h / mx, lat + h / my);
  const ok = i => B.v[i] !== 0; const W = B.W, H = B.H; const pts = []; let nd = [0, 0, 0];
  const cx = Math.round((lon - M.ox) / M.rx) - B.x0, cy = Math.round((lat - M.oy) / M.ry) - B.y0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x; const ex = (x - cx) * Math.abs(M.rx) * mx, ny = -(y - cy) * Math.abs(M.ry) * my;
    if (!ok(i)) { if (Math.hypot(ex, ny) < 600) { nd[0] += ex; nd[1] += ny; nd[2]++; } continue; }
    if ((!ok(i - 1) || !ok(i + 1) || !ok(i - W) || !ok(i + W)) && Math.hypot(ex, ny) < 1000) pts.push([ex, ny]);
  }
  const n = pts.length, m = pts.reduce((a, p) => [a[0] + p[0] / n, a[1] + p[1] / n], [0, 0]);
  let sxx = 0, syy = 0, sxy = 0; for (const [x, y] of pts) { sxx += (x - m[0]) ** 2; syy += (y - m[1]) ** 2; sxy += (x - m[0]) * (y - m[1]); }
  const th = 0.5 * Math.atan2(2 * sxy, sxx - syy), ex = Math.cos(th), ey = Math.sin(th);   // edge direction (east, north)
  const lineBearing = bearing(ex, ey) % 180;
  // the no-data side is where the towfish was NOT: look direction points from the towfish towards the no-data side
  let nx = -ey, ny = ex; if (nd[2] && nx * nd[0] + ny * nd[1] < 0) { nx = -nx; ny = -ny; }
  const distEdge = Math.min(...pts.map(([x, y]) => Math.hypot(x, y)));
  return { edgePoints: n, lineBearing: +lineBearing.toFixed(0), lookBearing: +bearing(nx, ny).toFixed(0), towfishSide: +bearing(-nx, -ny).toFixed(0), distToEdge_m: Math.round(distEdge) };
}

async function bathy(lat, lon) {
  if (!fs.existsSync(BATHY)) throw new Error('missing ' + BATHY + ' (stream member 0 of ' + BATHY_ZIP + ', see header)');
  const { fromFile } = await import('geotiff'); const im = await (await fromFile(BATHY)).getImage(0);
  const [ox, oy] = im.getOrigin(), [rx, ry] = im.getResolution(), [X, Y] = merc(lat, lon);
  const c = Math.floor((X - ox) / rx), r = Math.floor((Y - oy) / ry), k = 13;
  const [v] = await im.readRasters({ window: [c - k, r - k, c + k + 1, r + k + 1] }); const w = 2 * k + 1;
  const z = (dc, dr) => { const q = v[(k + dr) * w + k + dc]; return q < -1e30 ? NaN : q; };
  const g = 150 * Math.cos(lat * deg);   // ground size of a 150 m Web Mercator cell at this latitude
  // Horn slope/aspect on the 3x3 around the spot
  const dzdx = ((z(1, -1) + 2 * z(1, 0) + z(1, 1)) - (z(-1, -1) + 2 * z(-1, 0) + z(-1, 1))) / (8 * g);
  const dzdy = ((z(-1, -1) + 2 * z(0, -1) + z(1, -1)) - (z(-1, 1) + 2 * z(0, 1) + z(1, 1))) / (8 * g);   // north positive
  const slope = Math.atan(Math.hypot(dzdx, dzdy)) / deg, downslope = bearing(-dzdx, -dzdy);
  const ring = []; for (let dr = -k; dr <= k; dr++) for (let dc = -k; dc <= k; dc++) { const q = z(dc, dr); if (!isNaN(q) && Math.hypot(dc, dr) * g <= 2000) ring.push(q); }
  return { depth_m: +(-z(0, 0)).toFixed(0), slope_deg: +slope.toFixed(1), downslope_bearing: +downslope.toFixed(0), relief2km_m: Math.round(Math.max(...ring) - Math.min(...ring)), cell_m: Math.round(g) };
}

async function backscatter(lat, lon, half = 1500, step = 75) {
  const [mx, my] = [111320 * Math.cos(lat * deg), 110950], n = Math.round(half / step), pts = [];
  for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) pts.push([i, j, lat + j * step / my, lon + i * step / mx]);
  const val = new Map(); const d = 0.0001;
  const one = ([i, j, la, lo]) => { const url = `${WMS}?service=WMS&version=1.3.0&request=GetFeatureInfo&layers=${BS}&query_layers=${BS}&crs=EPSG:4326&bbox=${la - d},${lo - d},${la + d},${lo + d}&width=3&height=3&i=1&j=1&info_format=application/json`;
    for (let t = 0; t < 3; t++) { try { const j2 = JSON.parse(execFileSync('curl', ['-s', '-m', '30', url]).toString()); const f = j2.features[0]; return f ? f.properties.Elevation : null; } catch (e) { } } return null; };
  // modest parallelism with child processes in batches
  const { spawn } = require('child_process');
  const fetchOne = p => new Promise(res => { const [, , la, lo] = p; const url = `${WMS}?service=WMS&version=1.3.0&request=GetFeatureInfo&layers=${BS}&query_layers=${BS}&crs=EPSG:4326&bbox=${la - d},${lo - d},${la + d},${lo + d}&width=3&height=3&i=1&j=1&info_format=application/json`;
    const c = spawn('curl', ['-s', '-m', '40', '--retry', '3', url]); let s = ''; c.stdout.on('data', x => s += x); c.on('close', () => { try { const f = JSON.parse(s).features[0]; res(f ? f.properties.Elevation : null); } catch (e) { res(one(p)); } }); });
  for (let a = 0; a < pts.length; a += 12) { const part = pts.slice(a, a + 12); const r = await Promise.all(part.map(fetchOne)); part.forEach((p, q) => val.set(p[0] + ',' + p[1], r[q])); }
  const all = [...val.values()].filter(x => x != null && x > -100 && x < 50); const ms = all.reduce((a, b) => a + b, 0) / all.length, sd = Math.sqrt(all.reduce((a, b) => a + (b - ms) ** 2, 0) / all.length);
  const at = (i, j) => val.get(i + ',' + j); const centre = at(0, 0);
  let near = []; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const q = at(i, j); if (q != null && q > -100) near.push(q); }   // within ~150 m
  const sorted = [...all].sort((a, b) => a - b);
  return { grid: { n: 2 * n + 1, step_m: step, values: [...val.entries()] }, valid: all.length, mean_dB: +ms.toFixed(2), sd_dB: +sd.toFixed(2), p95_dB: +sorted[Math.floor(sorted.length * 0.95)].toFixed(2), spot_dB: centre == null ? null : +centre.toFixed(2), near150m_max_dB: +Math.max(...near).toFixed(2), near150m_mean_dB: +(near.reduce((a, b) => a + b, 0) / near.length).toFixed(2), spot_z: centre == null ? null : +((centre - ms) / sd).toFixed(2), near_max_z: +((Math.max(...near) - ms) / sd).toFixed(2) };
}

async function png(bs, out) {
  const sharp = require('sharp'); const n = bs.grid.n, k = (n - 1) / 2, m = new Map(bs.grid.values); const buf = Buffer.alloc(n * n * 3);
  const lo = bs.mean_dB - 3 * bs.sd_dB, hi = bs.mean_dB + 3 * bs.sd_dB;
  for (let j = -k; j <= k; j++) for (let i = -k; i <= k; i++) { const v = m.get(i + ',' + j); const o = 3 * ((k - j) * n + (i + k)); if (v == null || v < -100) { buf[o] = 60; buf[o + 2] = 60; continue; } const g = Math.max(0, Math.min(255, (v - lo) / (hi - lo) * 255)); buf[o] = buf[o + 1] = buf[o + 2] = g; if (i === 0 && j === 0) { buf[o] = 255; buf[o + 1] = 60; buf[o + 2] = 0; } }
  await sharp(buf, { raw: { width: n, height: n, channels: 3 } }).resize(n * 10, n * 10, { kernel: 'nearest' }).png().toFile(out);
}

(async () => {
  const lat = +process.argv[2], lon = +process.argv[3], label = process.argv[4] || 'spot';
  const edge = await edgeGeometry(lat, lon); console.log('edge', JSON.stringify(edge));
  const b = await bathy(lat, lon); console.log('bathy', JSON.stringify(b));
  // does the slope face the towfish? downslope pointing towards the towfish means the face is tilted towards the sonar
  const diff = Math.abs(((b.downslope_bearing - edge.towfishSide) + 540) % 360 - 180);
  const tiltTowardsSonar = +(b.slope_deg * Math.cos(diff * deg)).toFixed(1);
  const bs = await backscatter(lat, lon); const { grid, ...bsum } = bs; console.log('backscatter', JSON.stringify(bsum));
  fs.mkdirSync(OUTD, { recursive: true });
  await png(bs, path.join(OUTD, `seabed-${label}.png`));
  const out = { lat, lon, label, generated: new Date().toISOString().slice(0, 10), deeptow: edge, bathymetry150m: b, slopeVsSonar: { angle_between_downslope_and_towfish_deg: +diff.toFixed(0), tilt_towards_sonar_deg: tiltTowardsSonar }, backscatter30m: bs,
    sources: { bathymetry: BATHY_ZIP, backscatter: `${WMS} layer ${BS} (GA ga/150685; zip https://files.ausseabed.gov.au/survey/MH370-MultibeamEchoSounder-MBES-SearchPhase-1-BackscatterGrids-30m-2017.zip)`, licence: 'CC BY 4.0, Geoscience Australia' } };
  fs.writeFileSync(path.join(OUTD, `seabed-${label}.json`), JSON.stringify(out));
  console.log('slope vs sonar', JSON.stringify(out.slopeVsSonar));
})();
