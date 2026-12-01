// Could the Perth Canyon sea-noise loggers have heard an impact on the 7th arc, and did they? (phase 2, sources/hydro.md)
// For each point on the ATSB reference 7th arc, 20-40 S:
//  1. coupling (Curtin report 2014-30, p.27): a near-surface sound only reaches the Deep Sound Channel well if the water at
//     the impact is shallow (we use < 2000 m within 20 km) and the seabed slopes DOWN towards the receiver (depth increases
//     along the first 100 km of the path to Perth Canyon). ETOPO 2022 15" bathymetry (data/bathy/*.tif).
//  2. arrival time at Perth Canyon (great-circle distance / sound-channel speed 1.475-1.495 km/s) for a fast end (impact
//     00:19:30-00:22:00 UTC) and a long glide (00:19:30-00:35:00).
//  3. how much of that arrival window loggers 3315 and 3376 recorded (5 min in 15 each), and any transient found in it
//     (sources/hydro-scan.json).
// Also: when Kadri's 2024 HA01 candidate (bearing 306 deg, 1586 km, arrival 00:52-00:54 UTC) would have reached Perth Canyon.
//   node src/hydro-arc.js   -> sources/hydro-arc.json
'use strict';
const fs = require('fs'), path = require('path');
const { SETS, files } = require('./hydro-read');
const ROOT = path.join(__dirname, '..'), R = 6371.0088, rad = Math.PI / 180;
const C_LO = 1.475, C_HI = 1.495, DAY0 = Date.parse('2014-03-08T00:00:00Z');
const T = s => DAY0 + (([h, m, x]) => h * 3600 + m * 60 + x)(s.split(':').map(Number)) * 1000, hms = t => new Date(t).toISOString().slice(11, 19);
const hav = (a, b) => { const dl = (b[1] - a[1]) * rad, dg = (b[0] - a[0]) * rad, s = Math.sin(dl / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dg / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(s)); };
const brg = (a, b) => { const y = Math.sin((b[0] - a[0]) * rad) * Math.cos(b[1] * rad), x = Math.cos(a[1] * rad) * Math.sin(b[1] * rad) - Math.sin(a[1] * rad) * Math.cos(b[1] * rad) * Math.cos((b[0] - a[0]) * rad); return (Math.atan2(y, x) / rad + 360) % 360; };
const dest = ([lon, lat], b, km) => { const d = km / R, p1 = lat * rad, l1 = lon * rad, t = b * rad, p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(t));
  return [(l1 + Math.atan2(Math.sin(t) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2))) / rad, p2 / rad]; };
const RX = [(SETS[3315].lon + SETS[3376].lon) / 2, (SETS[3315].lat + SETS[3376].lat) / 2];   // the two Perth Canyon loggers are 3 km apart
const HA01 = [114.14, -34.89];   // CTBTO HA01 Cape Leeuwin (approximate centre of the triad; EarthScope metadata)

(async () => {
  const { fromFile } = await import('geotiff');
  const tiles = [];
  for (const f of fs.readdirSync(path.join(ROOT, 'data', 'bathy')).filter(f => f.endsWith('.tif'))) {
    const im = await (await fromFile(path.join(ROOT, 'data', 'bathy', f))).getImage(), [ox, oy] = im.getOrigin(), [rx, ry] = im.getResolution();
    tiles.push({ im, ox, oy, rx, ry, w: im.getWidth(), h: im.getHeight(), cache: new Map() });
  }
  const depth = async ([lon, lat]) => { for (const t of tiles) { const c = Math.floor((lon - t.ox) / t.rx), r = Math.floor((lat - t.oy) / t.ry); if (c < 0 || r < 0 || c >= t.w || r >= t.h) continue;
    const bc = c >> 6, br = r >> 6, k = bc + ',' + br; let blk = t.cache.get(k);
    if (!blk) { const c0 = bc << 6, r0 = br << 6, c1 = Math.min(t.w, c0 + 64), r1 = Math.min(t.h, r0 + 64); blk = { c0, r0, w: c1 - c0, v: (await t.im.readRasters({ window: [c0, r0, c1, r1] }))[0] }; t.cache.set(k, blk); }
    return blk.v[(r - blk.r0) * blk.w + (c - blk.c0)]; } return null; };
  // recorded intervals at Perth Canyon (both loggers) and transients found there
  const scan = JSON.parse(fs.readFileSync(path.join(ROOT, 'sources', 'hydro-scan.json')));
  const rec = []; for (const set of [3315, 3376]) for (const f of scan.sets[set]) { let a = T(f.start_utc), b = T(f.end_utc); if (b < a) b += 864e5; rec.push([a, b, set]); }
  const hits = []; for (const set of [3315, 3376]) for (const f of scan.sets[set]) for (const e of f.events) if (!e.band.startsWith('100')) hits.push({ t: T(e.utc), set, ...e });
  const covered = (a, b) => { let n = 0, tot = 0; for (let t = a; t <= b; t += 1000) { tot++; if (rec.some(([x, y]) => t >= x && t <= y)) n++; } return tot ? n / tot : 0; };
  const heard = (a, b) => hits.filter(h => h.t >= a - 60e3 && h.t <= b + 60e3).map(h => `${h.utc} (${h.set}, ${h.band}, ${h.duration_s} s, +${h.peak_db_above_median} dB)`);
  // the arc
  const arc = JSON.parse(fs.readFileSync(path.join(ROOT, 'layers', 'arc7.geojson'))).features.find(f => f.properties.layer === 'arc7-atsb-reference').geometry.coordinates;
  const onArc = lat => { for (let i = 1; i < arc.length; i++) { const [x0, y0] = arc[i - 1], [x1, y1] = arc[i]; if ((y0 - lat) * (y1 - lat) <= 0 && y0 !== y1) return [x0 + (lat - y0) / (y1 - y0) * (x1 - x0), lat]; } return null; };
  const rows = [];
  for (let lat = -20; lat >= -40.0001; lat -= 0.05) {
    const p = onArc(+lat.toFixed(2)); if (!p) continue;
    const d0 = await depth(p), b = brg(p, RX), km = hav(p, RX);
    let shallow = Infinity; for (let r = 0; r <= 20; r += 5) for (let a = 0; a < 360; a += 45) { const z = await depth(dest(p, a, r)); if (z != null) shallow = Math.min(shallow, -z); }
    const prof = []; for (let r = 0; r <= 100; r += 10) { const z = await depth(dest(p, b, r)); prof.push(z == null ? null : -z); }
    const fit = prof.filter(x => x != null), slope = fit.length > 3 ? (fit[fit.length - 1] - fit[0]) / 100 : null;   // m per km, + = deeper towards the receiver
    const couples = shallow < 2000 && slope != null && slope > 0;
    const fast = [T('00:19:30') + km / C_HI * 1000, T('00:22:00') + km / C_LO * 1000], glide = [T('00:19:30') + km / C_HI * 1000, T('00:35:00') + km / C_LO * 1000];
    rows.push({ lat: +lat.toFixed(2), lon: +p[0].toFixed(3), depth_m: d0 == null ? null : -d0, shallowest_within_20km_m: Math.round(shallow), slope_to_receiver_m_per_km: slope == null ? null : +slope.toFixed(1),
      couples_well: couples, km_to_perth_canyon: Math.round(km), bearing_to_receiver: Math.round(b),
      fast: { arrive: `${hms(fast[0])}-${hms(fast[1])}`, recorded: +covered(...fast).toFixed(2), heard: heard(...fast) },
      glide: { arrive: `${hms(glide[0])}-${hms(glide[1])}`, recorded: +covered(...glide).toFixed(2), heard: heard(...glide) } });
  }
  // Kadri 2024: HA01 bearing 306 deg, the arc 1586 km away on it, travel 17.45 +- 0.65 min; arrival 00:52-00:54 UTC
  const src = dest(HA01, 306, 1586), kmRx = hav(src, RX), t0 = [T('00:52:00') - (17.45 + 0.65) * 60e3, T('00:54:00') - (17.45 - 0.65) * 60e3];
  const kArr = [t0[0] + kmRx / C_HI * 1000, t0[1] + kmRx / C_LO * 1000];
  const kadri = { source_lat: +src[1].toFixed(2), source_lon: +src[0].toFixed(2), source_time: `${hms(t0[0])}-${hms(t0[1])}`, km_to_perth_canyon: Math.round(kmRx), arrival_at_perth_canyon: `${hms(kArr[0])}-${hms(kArr[1])}`,
    recorded: +covered(...kArr).toFixed(2), heard: heard(...kArr) };
  fs.writeFileSync(path.join(ROOT, 'sources', 'hydro-arc.json'), JSON.stringify({ built: new Date().toISOString().slice(0, 10), receiver: RX, speeds_km_s: [C_LO, C_HI], coupling_rule: 'shallowest water within 20 km < 2000 m and seabed deepening towards Perth Canyon over the first 100 km (Curtin 2014-30 p.27)', kadri_2024: kadri, rows }, null, 1) + '\n');
  // summary
  console.log('Kadri 2024 candidate:', JSON.stringify(kadri));
  const bands = []; let cur = null;
  for (const r of rows) { const k = `${r.couples_well ? 'COUPLES' : 'poor   '} fast ${r.fast.recorded >= 0.99 ? 'recorded' : r.fast.recorded <= 0.01 ? 'gap     ' : 'partly  '} ${r.fast.heard.length ? 'HEARD' : 'silent'}`;
    if (!cur || cur.k !== k) { cur = { k, from: r.lat, to: r.lat, depth: [r.shallowest_within_20km_m] }; bands.push(cur); } else { cur.to = r.lat; cur.depth.push(r.shallowest_within_20km_m); } }
  for (const b of bands) console.log(`${String(b.from).padStart(6)} to ${String(b.to).padStart(6)}  ${b.k}  shallowest ${Math.min(...b.depth)}-${Math.max(...b.depth)} m`);
})().catch(e => { console.error(e); process.exit(1); });
