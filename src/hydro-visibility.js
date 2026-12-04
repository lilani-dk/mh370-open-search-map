// Could HA01 (Cape Leeuwin) have heard an impact on each part of the 7th arc? A range-dependent ray model along every
// arc-to-HA01 path, with real bathymetry and March sound speed. It replaces the simple coupling rule of src/hydro-arc.js
// ("What could be done" 2 in sources/hydro.md) and answers the question whether silence at HA01 is evidence anywhere.
//
//   Bathymetry: ETOPO 2022 15" (data/bathy/*.tif, as src/hydro-arc.js).
//   Sound speed: World Ocean Atlas 2023, January-March climatology, 1 deg (NOAA NCEI, public domain; data/woa/woa23_{t,s}13.nc),
//                Mackenzie (1981) equation.
//   Source: a point 5 m below the surface on the 7th arc (sea level), radiating like a near-surface source (dipole,
//           intensity ~ sin^2 of the launch angle below horizontal), rays from 0.1 to 89 deg down.
//   Receiver: HA01 element H01W1, 34.8929 S 114.1539 E, ~1,050 m (CTBTO IMS metadata via EarthScope FDSN).
//   Boundaries: sea surface reflects without loss; each seabed bounce loses 0.5 + 0.35 x grazing angle (deg) dB, capped at
//           15 dB (a generic deep-sea sediment curve, 10-50 Hz; Jensen et al., Computational Ocean Acoustics, ch.1).
//   Output: relative received level (dB, 0 = the best-heard arc point) and the main path type (refracted only, surface
//           reflected, or bottom bounces), every 0.25 deg of arc latitude from 8 S to 41.5 S.
//   node src/hydro-visibility.js   -> sources/hydro-visibility.json
// Ray theory: valid roughly above 10 Hz; a parabolic-equation code would be needed for lower frequencies. Relative levels
// are robust to the absolute source level; the absolute number is not computed.
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const rad = Math.PI / 180, R = 6371.0;
// 7th arc at sea level (inputs as src/seventh-arc.js)
const C = 299792.458, BIAS = -495679, G = [-2368.8, 4881.1, -3342.0], S10 = [18177.5, 38051.7, 440.0], S20 = [18178.4, 38050.8, 390.5], fS = (9 * 60 + 29) / 600, SAT = S10.map((v, i) => v + (S20[i] - v) * fS);
const A = 6378.137, E2 = 6.69437999014e-3;
const ecef = (lat, lon) => { const sl = Math.sin(lat * rad), N = A / Math.sqrt(1 - E2 * sl * sl); return [N * Math.cos(lat * rad) * Math.cos(lon * rad), N * Math.cos(lat * rad) * Math.sin(lon * rad), N * (1 - E2) * sl]; };
const d3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const bto = (lat, lon) => 2 * (d3(SAT, G) + d3(SAT, ecef(lat, lon))) / C * 1e6 + BIAS;
function arcLon(lat) { let prev = null; for (let lon = 120; lon >= 70; lon -= 0.05) { const v = bto(lat, lon) - 18400; if (prev && Math.sign(v) !== Math.sign(prev.v)) { let a = lon, b = prev.lon; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (Math.sign(bto(lat, m) - 18400) === Math.sign(v)) a = m; else b = m; } return (a + b) / 2; } prev = { lon, v }; } return null; }
const hav = (a, b) => { const p1 = a[1] * rad, p2 = b[1] * rad, dl = (b[0] - a[0]) * rad; return 2 * R * Math.asin(Math.sqrt(Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2)); };
function interp(a, b, f) { // point a fraction f along the great circle a->b ([lon,lat])
  const d = hav(a, b) / R; if (d === 0) return a; const A1 = Math.sin((1 - f) * d) / Math.sin(d), B1 = Math.sin(f * d) / Math.sin(d);
  const x = A1 * Math.cos(a[1] * rad) * Math.cos(a[0] * rad) + B1 * Math.cos(b[1] * rad) * Math.cos(b[0] * rad), y = A1 * Math.cos(a[1] * rad) * Math.sin(a[0] * rad) + B1 * Math.cos(b[1] * rad) * Math.sin(b[0] * rad), z = A1 * Math.sin(a[1] * rad) + B1 * Math.sin(b[1] * rad);
  return [Math.atan2(y, x) / rad, Math.atan2(z, Math.hypot(x, y)) / rad]; }
const mackenzie = (T, S, D) => 1448.96 + 4.591 * T - 5.304e-2 * T * T + 2.374e-4 * T ** 3 + 1.340 * (S - 35) + 1.630e-2 * D + 1.675e-7 * D * D - 1.025e-2 * T * (S - 35) - 7.139e-13 * T * D ** 3;

const RX = [114.1539, -34.8929], RX_DEPTH = 1050;
const DR = 2, DZ = 10, NZ = 651;
const XEND = 40, BAND = [600, 1500], SRCX = [0, 5, 10];   // evaluate 40 km before HA01 (its own slope), channel 600-1,500 m; three source points along the path   // section grid: 2 km x 10 m, 0-6,500 m

(async () => {
  const { fromFile } = await import('geotiff'), h5 = await import('h5wasm/node'); await h5.ready;
  const tiles = [];
  for (const f of fs.readdirSync(path.join(ROOT, 'data', 'bathy')).filter(f => f.endsWith('.tif'))) {
    const im = await (await fromFile(path.join(ROOT, 'data', 'bathy', f))).getImage(), [ox, oy] = im.getOrigin(), [rx, ry] = im.getResolution();
    tiles.push({ im, ox, oy, rx, ry, w: im.getWidth(), h: im.getHeight(), cache: new Map() }); }
  const depth = async ([lon, lat]) => { for (const t of tiles) { const c = Math.floor((lon - t.ox) / t.rx), r = Math.floor((lat - t.oy) / t.ry); if (c < 0 || r < 0 || c >= t.w || r >= t.h) continue;
    const bc = c >> 6, br = r >> 6, k = bc + ',' + br; let blk = t.cache.get(k);
    if (!blk) { const c0 = bc << 6, r0 = br << 6, c1 = Math.min(t.w, c0 + 64), r1 = Math.min(t.h, r0 + 64); blk = { c0, r0, w: c1 - c0, v: (await t.im.readRasters({ window: [c0, r0, c1, r1] }))[0] }; t.cache.set(k, blk); }
    return -blk.v[(r - blk.r0) * blk.w + (c - blk.c0)]; } return null; };
  // WOA23 Jan-Mar T and S
  const rd = (f, v) => { const F = new h5.File(path.join(ROOT, 'data', 'woa', f), 'r'), o = { v: F.get(v).value, dep: Array.from(F.get('depth').value), lat: Array.from(F.get('lat').value), lon: Array.from(F.get('lon').value) }; F.close(); return o; };
  const Tw = rd('woa23_t13.nc', 't_an'), Sw = rd('woa23_s13.nc', 's_an'), ND = Tw.dep.length, NLA = Tw.lat.length, NLO = Tw.lon.length;
  const prof = new Map();   // sound-speed profile (on the NZ grid) for a 1-deg cell, nearest valid cell
  function cellProfile(lon, lat) {
    const i = Math.max(0, Math.min(NLA - 1, Math.round(lat - Tw.lat[0]))), j = Math.max(0, Math.min(NLO - 1, Math.round(lon - Tw.lon[0]))), k = i * NLO + j;
    if (prof.has(k)) return prof.get(k);
    let best = null;   // nearest cell with the deepest valid data (within 3 cells)
    for (let r = 0; r <= 3 && !best; r++) for (let di = -r; di <= r; di++) for (let dj = -r; dj <= r; dj++) {
      const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= NLA || jj >= NLO) continue; let n = 0;
      for (let z = 0; z < ND; z++) { const t = Tw.v[z * NLA * NLO + ii * NLO + jj]; if (t > 100 || t < -5) break; n++; }
      if (n > 0 && (!best || n > best.n)) best = { ii, jj, n }; }
    const c = new Float64Array(NZ);
    if (!best) { c.fill(1500); prof.set(k, c); return c; }
    const cs = [], zs = []; for (let z = 0; z < best.n; z++) { const o = z * NLA * NLO + best.ii * NLO + best.jj; zs.push(Tw.dep[z]); cs.push(mackenzie(Tw.v[o], Sw.v[o], Tw.dep[z])); }
    for (let iz = 0; iz < NZ; iz++) { const zz = iz * DZ; let v;
      if (zz >= zs[zs.length - 1]) v = cs[cs.length - 1] + 0.0163 * (zz - zs[zs.length - 1]);   // below data: pressure gradient of near-isothermal deep water
      else { let q = 0; while (zs[q + 1] < zz) q++; const f = (zz - zs[q]) / (zs[q + 1] - zs[q]); v = cs[q] + f * (cs[q + 1] - cs[q]); }
      c[iz] = v; }
    prof.set(k, c); return c; }

  // launch fan: fine near horizontal, where trapped/refracted paths live
  const fan = []; for (let a = 0.05; a < 20; a += 0.05) fan.push([a, 0.05]); for (let a = 20; a < 89.5; a += 0.25) fan.push([a, 0.25]);
  const W = fan.map(([a, da]) => Math.sin(a * rad) ** 2 * Math.cos(a * rad) * da * rad), Wsum = W.reduce((s, v) => s + v, 0);

  function trace(sec) {
    const { nr, bot, cg, rangeKm, x0 } = sec, maxR = (rangeKm - XEND) * 1000, z1 = BAND[0], z2 = BAND[1];   // energy in the sound channel just before HA01's slope
    let I = 0, kinds = { refracted: 0, surface: 0, bottom: 0 }, minBounces = Infinity;
    const cAt = (x, z) => { const fr = Math.min(nr - 1.001, Math.max(0, x / (DR * 1000))), i = Math.floor(fr), u = fr - i, fz = Math.min(NZ - 1.001, Math.max(0, z / DZ)), k = Math.floor(fz), v = fz - k;
      const a = cg[i], b = cg[i + 1]; return (1 - u) * ((1 - v) * a[k] + v * a[k + 1]) + u * ((1 - v) * b[k] + v * b[k + 1]); };
    const botAt = x => { const fr = Math.min(nr - 1.001, Math.max(0, x / (DR * 1000))), i = Math.floor(fr), u = fr - i; return (1 - u) * bot[i] + u * bot[i + 1]; };
    for (let n = 0; n < fan.length; n++) {
      let th = fan[n][0] * rad, x = x0, z = 5, loss = 0, nb = 0, ns = 0, ds = 250;   // th > 0 = downward
      let alive = true;
      while (x < maxR && alive) {
        const c0 = cAt(x, z), dcdz = (cAt(x, z + 5) - cAt(x, z - 5)) / 10, dcdx = (cAt(x + 2000, z) - cAt(x - 2000, z)) / 4000;
        // ray curvature: dth/ds = -(1/c)(dc/dz cos th - dc/dx sin th)
        th += -(dcdz * Math.cos(th) - dcdx * Math.sin(th)) / c0 * ds;
        x += ds * Math.cos(th); z += ds * Math.sin(th);
        if (z < 0) { z = -z; th = -th; ns++; }
        const zb = botAt(x);
        if (z > zb) { const slope = Math.atan((botAt(x + 1000) - botAt(x - 1000)) / 2000), g = th - slope;   // grazing angle vs local seabed
          if (g <= 0) { z = zb - 1; continue; }
          z = 2 * zb - z; th = 2 * slope - th; nb++; loss += Math.min(15, 0.5 + 0.35 * Math.abs(g) / rad); if (loss > 60) alive = false; }
        ds = Math.abs(th) < 0.2 ? 500 : 250;
      }
      if (!alive) continue;
      if (alive && z >= z1 && z <= z2) { I += W[n] * 10 ** (-loss / 10); if (nb === 0) kinds[ns === 0 ? 'refracted' : 'surface'] += W[n]; else kinds.bottom += W[n] * 10 ** (-loss / 10); minBounces = Math.min(minBounces, nb); }
    }
    // intensity per unit depth at range r (cylindrical spreading of the fan's energy): I / (r * 2 win)
    return { I: I / Wsum / (rangeKm * 1000) / (z2 - z1), level: I > 0 ? 10 * Math.log10(I / Wsum / (rangeKm * 1000) / (z2 - z1)) : null, kinds, minBounces: isFinite(minBounces) ? minBounces : null };
  }

  const rows = [];
  for (let lat = +(process.env.LAT0 || -8); lat >= +(process.env.LAT1 || -41.5); lat -= +(process.env.DLAT || 0.25)) {
    const lon = arcLon(lat); if (lon == null) continue;
    const S = [lon, lat], rangeKm = hav(S, RX), nr = Math.ceil(rangeKm / DR) + 1;
    const bot = new Float64Array(nr), cg = []; let minDepth = Infinity, minAt = 0, land = false;
    for (let i = 0; i < nr; i++) { const p = interp(S, RX, Math.min(1, i * DR / rangeKm)); let z = await depth(p); if (z == null) z = 4000;
      if (z < 5) { land = true; z = 5; }
      bot[i] = z; cg.push(cellProfile(p[0], p[1]));
      if (i * DR > 20 && i * DR < rangeKm - 60 && z < minDepth) { minDepth = z; minAt = i * DR; } }
    const zR = Math.min(RX_DEPTH, bot[nr - 1] - 20), d0 = bot[0];
    const parts = SRCX.map(x0 => trace({ nr, bot, cg, rangeKm, x0: x0 * 1000 })), Im = parts.reduce((s, p) => s + p.I, 0) / parts.length;
    const res = { level: Im > 0 ? 10 * Math.log10(Im) : null, kinds: parts.reduce((k, p) => { for (const q in k) k[q] += p.kinds[q]; return k; }, { refracted: 0, surface: 0, bottom: 0 }),
      minBounces: Math.min(...parts.map(p => p.minBounces ?? Infinity)) }; if (!isFinite(res.minBounces)) res.minBounces = null;
    res.spread_db = +(Math.max(...parts.map(p => p.level ?? -300)) - Math.min(...parts.map(p => p.level ?? -300))).toFixed(1);
    const axis = (() => { const c = cg[Math.floor(nr / 2)]; let k = 0; for (let i = 1; i < NZ; i++) if (c[i] < c[k]) k = i; return k * DZ; })();
    const cs = cg[0][0], cb = cg[0][Math.min(NZ - 1, Math.floor(d0 / DZ))];
    rows.push({ lat, lon: +lon.toFixed(2), range_km: Math.round(rangeKm), source_depth_m: Math.round(d0), shallowest_on_path_m: Math.round(minDepth), at_km: minAt, land_on_path: land,
      depth_excess_m: Math.round(d0 - (() => { const c = cg[0]; for (let i = NZ - 1; i >= 0; i--) if (c[i] <= cs && i * DZ < d0) return i * DZ; return d0; })()),
      c_surface: +cs.toFixed(1), c_bottom: +cb.toFixed(1), sofar_axis_mid_m: axis, level_db: res.level == null ? null : +res.level.toFixed(1),
      spread_db: res.spread_db, refracted_share: res.level == null ? 0 : +((res.kinds.refracted + res.kinds.surface) / (res.kinds.refracted + res.kinds.surface + res.kinds.bottom)).toFixed(2), min_bounces: res.minBounces });
    const r = rows[rows.length - 1]; console.log(lat.toFixed(2), r.lon, r.range_km + 'km', 'src', r.source_depth_m, 'shallowest', r.shallowest_on_path_m, '@' + r.at_km, 'excess', r.depth_excess_m, 'L', r.level_db, 'refr', r.refracted_share, 'nb', r.min_bounces, 'spread', r.spread_db);
  }
  const best = Math.max(...rows.filter(r => r.level_db != null).map(r => r.level_db));
  for (const r of rows) r.rel_db = r.level_db == null ? null : +(r.level_db - best).toFixed(1);
  const out = { built: new Date().toISOString().slice(0, 10), script: 'src/hydro-visibility.js', receiver: { name: 'HA01 H01W1', lon: RX[0], lat: RX[1], depth_m: RX_DEPTH },
    data: ['ETOPO 2022 15 arc-second (NOAA NCEI)', 'World Ocean Atlas 2023 Jan-Mar 1 deg T and S (NOAA NCEI)'], method: 'ray model, see header of src/hydro-visibility.js', rows };
  fs.writeFileSync(process.env.OUT || path.join(ROOT, 'sources', 'hydro-visibility.json'), JSON.stringify(out, null, 1) + '\n');
})();
