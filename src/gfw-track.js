// Where Ocean Infinity's ships worked, from AIS: Global Fishing Watch "loitering" events (the ship moving slowly, as it
// does while its AUVs search) for ARMADA 78 06 and ARMADA 86 05, the ships named for the 2025-26 MH370 search.
// Each event has a bounding box of the ship's movement. The probable search footprint = those boxes inside the search
// zone, widened by AUV_KM to allow for the AUVs working around the ship. AUV_KM is calibrated so that the footprint of
// the 2025-26 events matches the 7,571 km2 Malaysia reported as searched (AAIB / Ministry of Transport, 8 March 2026).
// It is an approximation of where they searched, not the sonar lines. Data: Global Fishing Watch API (non-commercial,
// attribution required), delay ~3-4 days. Needs GFW_TOKEN (env) or gfw-token.txt one folder up.
// Seasons are kept apart: the widening is calibrated on the 2025-26 events only (before SEASON2_FROM), and the 2026-27
// events get their own footprint with that same widening, so new events never change the 2025-26 calibration.
//   node src/gfw-track.js   -> layers/oi-2025-ship.geojson, layers/oi-2026-ship.geojson
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const SHIPS = { 'ARMADA 78 06': '0b99187cb-b7cc-256e-c1f4-2ad482594e6b', 'ARMADA 86 05': '7d9f03ed8-8ec3-1535-0e1f-1f1fdcfc6bef' };
const ZONE = { west: 88, east: 100, south: -40, north: -30 };   // the 7th-arc search region
const REPORTED_KM2 = 7571;
const SEASON2_FROM = '2026-07-01';   // the contract's second deployment window starts in November 2026 (Malay Mail, 29 June 2026)
const token = process.env.GFW_TOKEN || fs.readFileSync(path.join(ROOT, '..', 'gfw-token.txt'), 'utf8').trim();
(async () => {
  const { rasterise } = require('./raster'), { contours } = await import('d3-contour'), { area } = await import('@turf/area'), { dp } = require('./simplify');
  const events = [];
  for (const [name, id] of Object.entries(SHIPS)) {
    let off = 0;
    for (;;) {
      const q = new URLSearchParams({ 'datasets[0]': 'public-global-loitering-events:latest', 'vessels[0]': id, 'start-date': '2025-01-01', 'end-date': new Date().toISOString().slice(0, 10), limit: '200', offset: String(off) });
      const r = await fetch('https://gateway.api.globalfishingwatch.org/v3/events?' + q, { headers: { Authorization: 'Bearer ' + token } });
      if (!r.ok) throw new Error(`GFW ${r.status}: ${(await r.text()).slice(0, 200)}`);
      const j = await r.json(); for (const e of j.entries) events.push({ ship: name, ...e });
      if (j.nextOffset == null) break; off = j.nextOffset;
    }
  }
  const all = events.filter(e => e.position.lat > ZONE.south && e.position.lat < ZONE.north && e.position.lon > ZONE.west && e.position.lon < ZONE.east)
    .sort((a, b) => a.start < b.start ? -1 : 1);
  const z26 = all.filter(e => e.start >= SEASON2_FROM), z = all.filter(e => e.start < SEASON2_FROM);
  // footprint for a given widening (km): union of widened boxes on a 0.005-degree grid
  const box = [ZONE.west, ZONE.south, ZONE.east, ZONE.north], step = 0.005;
  const foot = (km, list = z) => { const polys = list.map(e => { const [x0, y0, x1, y1] = e.boundingBox, c = Math.cos((y0 + y1) / 2 * Math.PI / 180), dx = km / (111.32 * c), dy = km / 110.57;
    return { type: 'Polygon', coordinates: [[[x0 - dx, y0 - dy], [x1 + dx, y0 - dy], [x1 + dx, y1 + dy], [x0 - dx, y1 + dy], [x0 - dx, y0 - dy]]] }; });
    return rasterise(polys, box, step); };
  const km2 = R => { let a = 0; for (let r = 0; r < R.H; r++) { const lat = ZONE.north - (r + 0.5) * step, c = (step * 111.32 * Math.cos(lat * Math.PI / 180)) * (step * 110.57); for (let k = 0; k < R.W; k++) if (R.grid[r * R.W + k]) a += c; } return a; };
  // calibrate AUV_KM (0.5 km steps) to the reported total
  let best = null; for (let k = 0.5; k <= 15; k += 0.5) { const a = km2(foot(k)); if (!best || Math.abs(a - REPORTED_KM2) < Math.abs(best.a - REPORTED_KM2)) best = { k, a }; }
  const R = foot(best.k), grid = Float64Array.from(R.grid);
  const mp = contours().size([R.W, R.H]).thresholds([0.5])(grid)[0];
  const toLL = ([x, y]) => [+(ZONE.west + x * step).toFixed(4), +(ZONE.north - y * step).toFixed(4)];
  let geom = { type: 'MultiPolygon', coordinates: mp.coordinates.map(p => p.map(rg => dp(rg, 0.6).map(toLL)).filter(rg => rg.length >= 4)).filter(p => p.length) };
  const GFW_LICENCE = 'AIS data: Global Fishing Watch (globalfishingwatch.org), non-commercial use with attribution; this layer CC BY 4.0';
  const CAP_LICENCE = 'Footprint drawn from MH370-CAPTION (mh370-caption.net) hourly AIS, shown with credit and not covered by CC BY; event dots: Global Fishing Watch, non-commercial use with attribution';
  let licence = GFW_LICENCE;
  const days = s => s.slice(0, 10);
  // Hourly tracks (owner 2026-12-04): MH370-CAPTION's hourly AIS of the 2025-26 trips (src/caption-phases.js) give a much
  // finer footprint than GFW's loitering boxes: every hour moving under 5 kn inside the zone, widened by a width calibrated
  // the same way to the reported total. GFW's events stay as dots; without the CAPTION file the boxes are used as before.
  const FP = require('./ship-footprint');
  const capFile = path.join(ROOT, 'sources', 'caption-phases.json');
  const trips = fs.existsSync(capFile) ? JSON.parse(fs.readFileSync(capFile, 'utf8')).trips.filter(t => SHIPS[t.ship] && t.points[0].utc < SEASON2_FROM) : [];
  let track = null;
  if (trips.length) {
    const segs = trips.flatMap(t => FP.slowSegments(t.points)), G = FP.distanceGrid(segs);
    let tb = null; for (let w = 0.25; w <= 15; w += 0.25) { const a = FP.areaWithin(G, w); if (!tb || Math.abs(a - REPORTED_KM2) < Math.abs(tb.a - REPORTED_KM2)) tb = { w, a }; }
    const ts = segs.flatMap(([p, q]) => [p.utc, q.utc]).sort();   // first and last slow hour, not the transits
    track = { w: tb.w, a: tb.a, hours: segs.length, trips: trips.map(t => t.phase), from: ts[0], to: ts[ts.length - 1] };
    geom = await FP.polygon(G, tb.w); licence = CAP_LICENCE;
    console.log(`2025-26 from CAPTION's hourly tracks: ${segs.length} slow hours in the zone, width ${tb.w} km -> ${Math.round(tb.a)} km2 (GFW boxes: ${best.k} km)`);
  }
  const features = [{ type: 'Feature', geometry: geom, properties: { layer: 'oi-2025-ship', kind: 'ship-footprint',
    what: 'Probably searched in 2025-26 (from the ships\' AIS)', area_km2: Math.round(area({ type: 'Feature', geometry: geom, properties: {} }) / 1e6),
    dates: track ? `${days(track.from)} to ${days(track.to)}` : `${days(z[0].start)} to ${days(z[z.length - 1].end)}`, ships: Object.keys(SHIPS).join(', '),
    rule: track ? `Every hour the ships moved under 5 knots inside the search region (${track.hours.toLocaleString('en')} hours of hourly AIS), widened by ${track.w} km; ${track.w} km makes the total match the ${REPORTED_KM2.toLocaleString('en')} km2 Malaysia reported as searched`
      : `Where the ships loitered (moved slowly, as while their AUVs search), widened by ${best.k} km; ${best.k} km makes the total match the ${REPORTED_KM2.toLocaleString('en')} km2 Malaysia reported as searched`,
    method: 'approximate', confidence: 'An approximation from the ships\' positions, not the sonar coverage. AUVs can work further from the ship, and slow movement is not always searching',
    source: track ? `MH370-CAPTION hourly AIS (${track.trips.join('; ')}), https://www.mh370-caption.net/index.php/2025-armada-78-06-paths/; dots: Global Fishing Watch API v3 loitering events; reported total: Malaysia AAIB / Ministry of Transport, 8 March 2026`
      : 'Global Fishing Watch API v3, public-global-loitering-events (AIS); reported total: Malaysia AAIB / Ministry of Transport, 8 March 2026', fetched: new Date().toISOString().slice(0, 10), licence } }];
  for (const e of z) features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [+e.position.lon.toFixed(3), +e.position.lat.toFixed(3)] }, properties: {
    layer: 'oi-2025-ship', kind: 'ship-event', what: `${e.ship}: slow movement ${e.start.slice(0, 16).replace('T', ' ')} UTC`, ship: e.ship,
    from_utc: e.start.slice(0, 16).replace('T', ' '), to_utc: e.end.slice(0, 16).replace('T', ' '), hours: +((Date.parse(e.end) - Date.parse(e.start)) / 36e5).toFixed(1),
    method: 'observed', source: 'Global Fishing Watch API v3, loitering event ' + e.id, licence: GFW_LICENCE } });
  fs.writeFileSync(path.join(ROOT, 'layers', 'oi-2025-ship.geojson'), JSON.stringify({ type: 'FeatureCollection', features }) + '\n');
  // 2026-27: same widening, own layer
  const f26 = [];
  if (z26.length) { const R2 = foot(best.k, z26), mp2 = contours().size([R2.W, R2.H]).thresholds([0.5])(Float64Array.from(R2.grid))[0];
    const g2 = { type: 'MultiPolygon', coordinates: mp2.coordinates.map(p => p.map(rg => dp(rg, 0.6).map(toLL)).filter(rg => rg.length >= 4)).filter(p => p.length) };
    f26.push({ type: 'Feature', geometry: g2, properties: { layer: 'oi-2026-ship', kind: 'ship-footprint', what: "Probably searched in 2026-27 so far (from the ships' AIS)",
      area_km2: Math.round(area({ type: 'Feature', geometry: g2, properties: {} }) / 1e6), dates: `${days(z26[0].start)} to ${days(z26[z26.length - 1].end)}`, ships: Object.keys(SHIPS).join(', '),
      rule: `Where the ships loitered, widened by ${best.k} km, the widening calibrated on the 2025-26 season`, method: 'approximate',
      confidence: "An approximation from the ships' positions, not the sonar coverage, about 4 days behind", source: 'Global Fishing Watch API v3, public-global-loitering-events (AIS)', fetched: new Date().toISOString().slice(0, 10), licence: GFW_LICENCE } });
    for (const e of z26) f26.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [+e.position.lon.toFixed(3), +e.position.lat.toFixed(3)] }, properties: {
      layer: 'oi-2026-ship', kind: 'ship-event', what: `${e.ship}: slow movement ${e.start.slice(0, 16).replace('T', ' ')} UTC`, ship: e.ship,
      from_utc: e.start.slice(0, 16).replace('T', ' '), to_utc: e.end.slice(0, 16).replace('T', ' '), hours: +((Date.parse(e.end) - Date.parse(e.start)) / 36e5).toFixed(1),
      method: 'observed', source: 'Global Fishing Watch API v3, loitering event ' + e.id, licence: GFW_LICENCE } }); }
  fs.writeFileSync(path.join(ROOT, 'layers', 'oi-2026-ship.geojson'), JSON.stringify({ type: 'FeatureCollection', features: f26 }) + '\n');
  console.log(`2026-27: ${z26.length} events in the zone${z26.length ? ', ' + f26[0].properties.area_km2 + ' km2' : ''}`);
  console.log(`${z.length} events in the zone (${z[0].start.slice(0, 10)} to ${z[z.length - 1].end.slice(0, 10)}); AUV widening ${best.k} km -> ${Math.round(best.a)} km2 (reported ${REPORTED_KM2})`);
})().catch(e => { console.error(e.message); process.exit(1); });
