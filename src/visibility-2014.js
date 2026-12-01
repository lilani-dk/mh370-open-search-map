// Visibility test (sources/visibility-2014.md): what could a satellite have seen on the 7th arc on the morning of 8 March
// 2014? Per 0.25° of arc latitude, 20-40°S, in a ±50 km band (and ±150 km):
//   cloud   MTSAT-2 10.8 µm (src/mtsat2.js): a pixel is clear when it is within 2 K of the warmest value seen there in all
//           downloaded MTSAT-2 images (the clear-sea reference); scans pass the arc at ~00:21-00:25, ~00:50-00:54, ~04:50-04:54 and ~07:50-07:54 UTC
//           MODIS cloud mask MOD35_L2 (Terra) / MYD35_L2 (Aqua) collection 6.1, 1 km, LAADS OPeNDAP subsets: "cloudy" =
//           cloudy or uncertain, "clear" = probably or confidently clear; only pixels the mask determined
//           MERRA-2 tavg1_2d_rad_Nx CLDTOT (hourly mean total cloud fraction, model reanalysis, 0.5° x 0.625°)
//   wind    MERRA-2 tavg1_2d_slv_Nx U10M/V10M (hourly; hour 00 is identical to data/merra/*.nc4 used by src/drift.js)
//   radar   a slick (oil, fuel sheen) can only show on SAR when the wind is about 2-10 m/s: below that the sea is too
//           smooth (everything is dark), above it waves break the film
//   node src/visibility-2014.js   -> sources/visibility-2014.json, data/visibility-2014-draft.geojson
'use strict';
const fs = require('fs'), path = require('path'), M = require('./mtsat2');
const ROOT = path.join(__dirname, '..'), D = (...p) => path.join(ROOT, 'data', ...p), rad = Math.PI / 180;
const CFG = { lat_from: 20, lat_to: 40, step: 0.25, bands_km: [50, 150], clear_k: 2.0, slick_wind: [2, 10] };
const MTSAT_SLOTS = { scan_0022: '201403080014', scan_0052: '201403080032', scan_0452: '201403080432', scan_0752: '201403080732' };
const MODIS = { terra: ['MOD35_L2.A2014067.0300.061.2017309180855', 'MOD35_L2.A2014067.0305.061.2017309180917', 'MOD35_L2.A2014067.0440.061.2017309180827', 'MOD35_L2.A2014067.0445.061.2017309180900'],
  aqua: ['MYD35_L2.A2014067.0720.061.2018052111924', 'MYD35_L2.A2014067.0725.061.2018052111933', 'MYD35_L2.A2014067.0855.061.2018052112053', 'MYD35_L2.A2014067.0900.061.2018052112103', 'MYD35_L2.A2014067.0905.061.2018052112059'] };

const arc = JSON.parse(fs.readFileSync(path.join(ROOT, 'layers', 'arc7.geojson'), 'utf8')).features.find(f => f.properties.layer === 'arc7-atsb-reference').geometry.coordinates;
const onArc = lat => { for (let i = 1; i < arc.length; i++) { const [x0, y0] = arc[i - 1], [x1, y1] = arc[i]; if ((y0 - lat) * (y1 - lat) <= 0 && y0 !== y1) { const a = (lat - y0) / (y1 - y0); return [x0 + a * (x1 - x0), lat, Math.atan2((y1 - y0), (x1 - x0) * Math.cos(lat * rad))]; } } return null; };
// the reference arc line ends at 20.05°S: clamp so the 20°S cell uses the end point
const onArcC = lat => onArc(Math.max(-41.5, Math.min(-20.05, lat)));
// distance (km) to the arc and arc latitude of the nearest point, for any lon/lat
function arcPosExact(lo, la) { const kx = 111.32 * Math.cos(la * rad); let best = 1e9, bl = NaN;
  for (let i = 1; i < arc.length; i++) { const [x0, y0] = arc[i - 1], [x1, y1] = arc[i]; if (Math.abs(y0 - la) > 2.2) continue;
    const ax = (x0 - lo) * kx, ay = (y0 - la) * 110.57, bx = (x1 - lo) * kx, by = (y1 - la) * 110.57, dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy))), d = Math.hypot(ax + t * dx, ay + t * dy); if (d < best) { best = d; bl = y0 + t * (y1 - y0); } }
  return [best, -bl]; }
// lookup grid (0.02°, 78-110°E, 16-44°S) so the 1 km MODIS pixels do not each search the arc
const G = { lo0: 78, la0: -44, d: 0.02, nx: 1601, ny: 1401 }, GD = new Float32Array(G.nx * G.ny), GL = new Float32Array(G.nx * G.ny);
for (let y = 0; y < G.ny; y++) for (let x = 0; x < G.nx; x++) { const [d, al] = arcPosExact(G.lo0 + x * G.d, G.la0 + y * G.d); GD[y * G.nx + x] = d; GL[y * G.nx + x] = al; }
function arcPos(lo, la) { const x = Math.round((lo - G.lo0) / G.d), y = Math.round((la - G.la0) / G.d); if (x < 0 || y < 0 || x >= G.nx || y >= G.ny) return [1e9, NaN]; return [GD[y * G.nx + x], GL[y * G.nx + x]]; }
const LATS = []; for (let l = CFG.lat_from; l <= CFG.lat_to + 1e-9; l += CFG.step) LATS.push(+l.toFixed(2));
const binOf = al => { const k = Math.round((al - CFG.lat_from) / CFG.step); return k >= 0 && k < LATS.length && Math.abs(al - LATS[k]) <= CFG.step / 2 + 1e-9 ? k : -1; };
// accumulators: [bin][band] -> {cloudy, total}
const acc = () => LATS.map(() => CFG.bands_km.map(() => ({ cloudy: 0, n: 0, t: [] })));
const frac = a => a.n ? +(a.cloudy / a.n).toFixed(3) : null;

(async () => {
  const h5 = await import('h5wasm/node'); await h5.ready;
  const rows = LATS.map(lat => { const p = onArcC(-lat); return { arc_lat: -lat, lon: +p[0].toFixed(3) }; });

  // ---- MTSAT-2 IR cloud
  const crops = fs.readdirSync(M.RAW).filter(f => f.endsWith('.ir.tar.bz2')).map(f => f.slice(0, 12)).sort();
  const TCLR = new Float32Array(M.NR * M.NC).fill(-Infinity);
  for (const s of crops) { const im = M.read(s); if (!im) continue; const t = im.bt.IR1; for (let i = 0; i < t.length; i++) if (t[i] > TCLR[i]) TCLR[i] = t[i]; }
  const pix = []; for (let r = 0; r < M.NR; r++) for (let c = 0; c < M.NC; c++) { const la = M.latOf(r), lo = M.lonOf(c); if (la > -19 || la < -42) continue; const [d, al] = arcPos(lo, la); const b = binOf(al); if (b >= 0 && d <= 150) pix.push([r * M.NC + c, b, d, la, lo]); }
  const mt = {};
  for (const [key, stamp] of Object.entries(MTSAT_SLOTS)) {
    const im = M.read(stamp); if (!im) { mt[key] = null; console.log('MTSAT missing', stamp); continue; }
    const a = acc();
    for (const [i, b, d, la, lo] of pix) { const t = im.bt.IR1[i]; if (!Number.isFinite(t)) continue; const cl = t < TCLR[i] - CFG.clear_k ? 1 : 0;
      CFG.bands_km.forEach((km, k) => { if (d <= km) { a[b][k].n++; a[b][k].cloudy += cl; } }); }
    mt[key] = { stamp, acc: a, scan: LATS.map((lat, b) => new Date(M.scanTime(im, -lat, rows[b].lon)).toISOString().slice(11, 16)) };
  }
  console.log('MTSAT clear reference built from', crops.length, 'images');

  // ---- MODIS cloud mask, 1 km, geolocation interpolated from the 5 km grid
  const md = {};
  for (const [sat, grans] of Object.entries(MODIS)) {
    const a = acc(), when = LATS.map(() => new Map()), glint = LATS.map(() => [0, 0]);
    for (const g of grans) {
      const f = D('modis35', g + '.nc4'); if (!fs.existsSync(f)) { console.log('missing', g); continue; }
      const h = new h5.File(f, 'r'), la5 = h.get('Latitude').value, lo5 = h.get('Longitude').value, cm = h.get('Cloud_Mask').value, [, NA, NX] = h.get('Cloud_Mask').shape;
      const A5 = 406, X5 = 270, tg = g.split('.')[2].replace(/(\d\d)(\d\d)/, '$1:$2');
      const g5 = (arr, ya, xa) => { const y0 = Math.min(A5 - 2, Math.max(0, Math.floor(ya))), x0 = Math.min(X5 - 2, Math.max(0, Math.floor(xa))), fy = ya - y0, fx = xa - x0;
        return (arr[y0 * X5 + x0] * (1 - fx) + arr[y0 * X5 + x0 + 1] * fx) * (1 - fy) + (arr[(y0 + 1) * X5 + x0] * (1 - fx) + arr[(y0 + 1) * X5 + x0 + 1] * fx) * fy; };
      for (let y = 0; y < NA; y++) for (let x = 0; x < NX; x++) {
        const ya = (y - 2) / 5, xa = (x - 2) / 5, la = g5(la5, ya, xa); if (la > -19 || la < -42) continue;
        const lo = g5(lo5, ya, xa), [d, al] = arcPos(lo, la), b = binOf(al); if (b < 0 || d > 150) continue;
        const v = cm[y * NX + x] & 255; if (!(v & 1)) continue;          // not determined
        const cloudy = ((v >> 1) & 3) <= 1 ? 1 : 0;                      // 00 cloudy, 01 uncertain -> cloudy
        CFG.bands_km.forEach((km, k) => { if (d <= km) { a[b][k].n++; a[b][k].cloudy += cloudy; } });
        if (d <= 50) { when[b].set(tg, (when[b].get(tg) || 0) + 1); glint[b][1]++; if (!((v >> 4) & 1)) glint[b][0]++; }
      }
      h.close();
    }
    md[sat] = { acc: a, when: when.map(m => [...m.entries()].sort((p, q) => q[1] - p[1]).map(e => e[0])), glint: glint.map(([g, n]) => n ? +(g / n).toFixed(2) : null) };
  }

  // ---- MERRA-2 hourly cloud and wind, averaged over points spread through each band cell
  const fr = new h5.File(D('merra-rad', '20140308.nc4'), 'r'), fw = new h5.File(D('merra-hourly', '20140308.nc4'), 'r');
  // the OPeNDAP subsets here came without coordinate values; they are the same index box as data/merra (lat[80:200],
  // lon[320:480] = 50°S-10°N, 20-120°E), so take lat/lon from that file and check the sizes match
  const fc = new h5.File(D('merra', '20140308.nc4'), 'r'), WLA = fc.get('lat').value, WLO = fc.get('lon').value;
  if (WLA.length !== fr.get('lat').value.length || WLO.length !== fr.get('lon').value.length || WLA[0] !== -50 || WLO[0] !== 20) throw new Error('MERRA grid mismatch');
  const NY = WLA.length, NXm = WLO.length, CLD = fr.get('CLDTOT').value, U = fw.get('U10M').value, V = fw.get('V10M').value;
  const bil = (arr, hr, lo, la) => { const fx = (lo - WLO[0]) / (WLO[1] - WLO[0]), fy = (la - WLA[0]) / (WLA[1] - WLA[0]), x0 = Math.floor(fx), y0 = Math.floor(fy), ax = fx - x0, ay = fy - y0, o = hr * NY * NXm;
    const g = (y, x) => arr[o + y * NXm + x]; return (g(y0, x0) * (1 - ax) + g(y0, x0 + 1) * ax) * (1 - ay) + (g(y0 + 1, x0) * (1 - ax) + g(y0 + 1, x0 + 1) * ax) * ay; };
  const bandPts = (lat, km) => { const pts = []; for (let dl = -CFG.step / 2; dl <= CFG.step / 2 + 1e-9; dl += CFG.step / 4) { const p = onArcC(-lat + dl); if (!p) continue; const [x, y, ang] = p, nx = -Math.sin(ang), ny = Math.cos(ang);
    for (let off = -km; off <= km + 1e-9; off += km / 4) pts.push([x + nx * off / (111.32 * Math.cos(y * rad)), y + ny * off / 110.57]); } return pts; };
  const mean = a => a.reduce((s, v) => s + v, 0) / a.length;
  const hourOf = hhmm => hhmm ? Math.min(23, +hhmm.slice(0, 2)) : null;   // tavg1 index h = mean over h:00-h+1:00

  LATS.forEach((lat, b) => {
    const row = rows[b], tTerra = md.terra.when[b][0] || null, tAqua = md.aqua.when[b][0] || null;
    const hrs = { '00:30': 0, terra: hourOf(tTerra), aqua: hourOf(tAqua) };
    row.cloud = {}; row.cloud_150km = {};
    for (const [k, v] of Object.entries(mt)) { const key = 'mtsat_ir_' + k; row.cloud[key] = v ? frac(v.acc[b][0]) : null; row.cloud_150km[key] = v ? frac(v.acc[b][1]) : null; if (v) row['mtsat_' + k + '_utc'] = v.scan[b]; }
    row.cloud.modis_terra = frac(md.terra.acc[b][0]); row.cloud_150km.modis_terra = frac(md.terra.acc[b][1]); row.terra_granule_utc = tTerra; row.terra_sunglint_share = md.terra.glint[b];
    row.cloud.modis_aqua = frac(md.aqua.acc[b][0]); row.cloud_150km.modis_aqua = frac(md.aqua.acc[b][1]); row.aqua_granule_utc = tAqua; row.aqua_sunglint_share = md.aqua.glint[b];
    row.modis_pixels_50km = { terra: md.terra.acc[b][0].n, aqua: md.aqua.acc[b][0].n };
    for (const [k, hr] of Object.entries(hrs)) {
      if (hr == null) { row.cloud['merra2_' + k] = null; row.cloud_150km['merra2_' + k] = null; continue; }
      row.cloud['merra2_' + k] = +mean(bandPts(lat, 50).map(([x, y]) => bil(CLD, hr, x, y))).toFixed(3);
      row.cloud_150km['merra2_' + k] = +mean(bandPts(lat, 150).map(([x, y]) => bil(CLD, hr, x, y))).toFixed(3);
    }
    row.wind_ms = {}; for (const [k, hr] of Object.entries(hrs)) row.wind_ms[k] = hr == null ? null : +mean(bandPts(lat, 50).map(([x, y]) => Math.hypot(bil(U, hr, x, y), bil(V, hr, x, y)))).toFixed(1);
    const w = row.wind_ms['00:30']; row.radar_slick_window_0030 = w >= CFG.slick_wind[0] && w <= CFG.slick_wind[1];
  });

  // ---- summaries per 5° block
  const blocks = []; for (let a0 = 20; a0 < 40; a0 += 5) { const rs = rows.filter(r => -r.arc_lat >= a0 && -r.arc_lat < a0 + 5 + (a0 === 35 ? 1e-9 + 0.01 : 0));
    const m = k => { const v = rs.map(r => r.cloud[k]).filter(x => x != null); return v.length ? +mean(v).toFixed(2) : null; };
    blocks.push({ arc_lat: `${a0}-${a0 + 5}°S`, cloud_mtsat_0022: m('mtsat_ir_scan_0022'), cloud_mtsat_0052: m('mtsat_ir_scan_0052'), cloud_merra2_0030: m('merra2_00:30'), cloud_modis_terra: m('modis_terra'), cloud_modis_aqua: m('modis_aqua'),
      wind_0030_ms: [Math.min(...rs.map(r => r.wind_ms['00:30'])), Math.max(...rs.map(r => r.wind_ms['00:30']))], slick_window_share: +(rs.filter(r => r.radar_slick_window_0030).length / rs.length).toFixed(2) }); }

  const out = { built: new Date().toISOString().slice(0, 10), config: CFG,
    data: { mtsat2: 'MTSAT-2 10.8 µm, Chiba University CEReS gridded V2.0 (free FTP); images ' + Object.values(MTSAT_SLOTS).join(', ') + '; clear reference from ' + crops.length + ' images (1-16 March 2014)',
      modis: 'MOD35_L2 / MYD35_L2 collection 6.1, NASA LAADS DAAC (OPeNDAP subsets, free Earthdata login): ' + [...MODIS.terra, ...MODIS.aqua].join(', '),
      merra2: 'MERRA-2 M2T1NXRAD CLDTOT and M2T1NXSLV U10M/V10M, 8 March 2014, hourly means (NASA GES DISC, OPeNDAP)' },
    notes: ['MTSAT-2 IR misses low cloud whose top is within ~2 K of the sea temperature, so its cloud fractions are a lower bound.',
      'The MODIS cloud mask is conservative (it flags uncertain pixels as cloudy here), so its cloud fractions lean high.',
      'MERRA-2 CLDTOT is a model reanalysis value for the grid box, not an observation.',
      'Times: "terra"/"aqua" use the MODIS granule start time that covered most of the ±50 km band in that bin; MERRA-2 hour = that hour\'s mean.'],
    blocks, rows };
  fs.writeFileSync(path.join(ROOT, 'sources', 'visibility-2014.json'), JSON.stringify(out, null, 1) + '\n');

  // ---- GeoJSON draft (data/, not layers/): one ±50 km cell per 0.25° of arc
  const feats = LATS.map((lat, b) => { const r = rows[b], ring = [];
    const edge = (la, off) => { const p = onArcC(la); const [x, y, ang] = p, nx = -Math.sin(ang), ny = Math.cos(ang); return [+(x + nx * off / (111.32 * Math.cos(y * rad))).toFixed(4), +(y + ny * off / 110.57).toFixed(4)]; };
    const lo = Math.max(-CFG.lat_to, -lat - CFG.step / 2), hi = Math.min(-CFG.lat_from, -lat + CFG.step / 2);
    ring.push(edge(lo, -50), edge(hi, -50), edge(hi, 50), edge(lo, 50), edge(lo, -50));
    const c = r.cloud, pct = v => v == null ? 'no data' : Math.round(v * 100) + '%';
    return { type: 'Feature', geometry: { type: 'Polygon', coordinates: [ring] }, properties: { layer: 'visibility-2014', kind: 'band-cell',
      what: `7th arc at ${lat.toFixed(2)}°S (±50 km), morning of 8 March 2014`,
      cloud_0022_mtsat: c.mtsat_ir_scan_0022, cloud_0052_mtsat: c.mtsat_ir_scan_0052, cloud_0030_merra2: c['merra2_00:30'], cloud_terra_modis: c.modis_terra, terra_utc: r.terra_granule_utc,
      cloud_aqua_modis: c.modis_aqua, aqua_utc: r.aqua_granule_utc, wind_0030_ms: r.wind_ms['00:30'], radar_slick_window: r.radar_slick_window_0030,
      summary: `Cloud ~00:22 UTC (MTSAT-2 IR): ${pct(c.mtsat_ir_scan_0022)}; MERRA-2 00-01 UTC: ${pct(c['merra2_00:30'])}; Terra ${r.terra_granule_utc || '-'} UTC: ${pct(c.modis_terra)}; Aqua ${r.aqua_granule_utc || '-'} UTC: ${pct(c.modis_aqua)}. Wind 00:30 UTC ${r.wind_ms['00:30']} m/s (${r.radar_slick_window_0030 ? 'inside' : 'outside'} the 2-10 m/s radar slick window).`,
      method: 'derived', source: 'src/visibility-2014.js; MTSAT-2 (JMA via Chiba University CEReS), MODIS MOD35/MYD35 C6.1 (NASA LAADS), MERRA-2 (NASA GMAO/GES DISC)', licence: 'CC BY 4.0 (derived values); source data NASA (public) and JMA/CEReS' } }; });
  fs.writeFileSync(D('visibility-2014-draft.geojson'), JSON.stringify({ type: 'FeatureCollection', features: feats }));
  console.log(JSON.stringify(blocks, null, 1));
})().catch(e => { console.error(e); process.exit(1); });
