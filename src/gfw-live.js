// The search ship now: last known position (ship icon) and recent route of Ocean Infinity's ARMADA 86 05 (and 78 06),
// from Global Fishing Watch AIS. Uses GFW's hourly AIS presence (public-global-presence, ~96 h behind) when that service
// is up; while GFW has it paused it falls back to the ship's events (port visits, slow movement), which are sparser.
// The layer says which source was used. Legs whose straight line would cross land are drawn as the shortest way by sea
// (src/sea-route.js), marked as estimated in the route's note. Run daily by .github/workflows/ship-track.yml. Needs GFW_TOKEN.
//   node src/gfw-live.js   -> layers/oi-ship-live.geojson, layers/oi-ship-enroute.geojson, web/ship-track.json
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const SHIPS = { 'ARMADA 86 05': '7d9f03ed8-8ec3-1535-0e1f-1f1fdcfc6bef', 'ARMADA 78 06': '0b99187cb-b7cc-256e-c1f4-2ad482594e6b' };
// Route start: the whole 2026-27 deployment, from ARMADA 86 05 leaving Singapore (VesselFinder ATD 22 Nov 2026 04:37 UTC).
// Never shorter than the last DAYS days, so a ship that has not sailed since then keeps its last known position.
const DEPLOYMENT_FROM = '2026-11-22';
const DAYS = 45;
// Hourly CAPTION positions beat GFW's sparser points: a GFW (or hand-read) point is dropped when a CAPTION position of the
// same ship lies within NEAR_H hours of it; GFW still fills the hours CAPTION does not cover.
const NEAR_H = 3;
// Ship playback on the web map (owner 2027-01-01): the route's own positions with their times, from the day before the ship
// left Singapore, in web/ship-track.json. Rows: [unix minutes, lon, lat, AIS speed in knots or null (GFW points have none)],
// plus, on a leg drawn around land, a 5th item: that leg's points between the two positions (the same as on the route).
const PLAYBACK_FROM = '2026-11-21';
const API = 'https://gateway.api.globalfishingwatch.org/v3';
const token = process.env.GFW_TOKEN || fs.readFileSync(path.join(ROOT, '..', 'gfw-token.txt'), 'utf8').trim();
const H = { Authorization: 'Bearer ' + token };
const PHOTO = { 'ARMADA 86 05': { image: 'images/ship/armada-86-05.webp', image_full: 'images/ship/armada-86-05-full.webp',
  image_credit: 'Photo: © Simon Oates, via MarineTraffic (marinetraffic.com/en/ais/details/ships/shipid:9754405). Not covered by this map\'s CC BY licence.' } };
const { seaLine } = require('./sea-route');
const MANUAL =JSON.parse(fs.readFileSync(path.join(ROOT, 'sources', 'manual-positions.json'), 'utf8')).positions;
// Hourly positions read automatically from MH370-CAPTION's Armada tracking map (src/caption-track.js, run every hour)
const CAPTION = (() => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'sources', 'caption-positions.json'), 'utf8')); } catch { return { positions: [] }; } })();
const CAPTION_AUTO = { read_from: "MH370-CAPTION's Armada tracking map (read automatically every hour)", source: CAPTION.source, uncertainty_km: 1, auto: true,
  position_basis: "Coordinates as published in MH370-CAPTION's tracking data (hourly AIS, about 90 minutes behind real time; CAPTION does not name its AIS feed)." };
const iso = d => d.toISOString().slice(0, 10);
const utcMs = t => Date.parse(/Z$|[+-]\d\d:?\d\d$/.test(t) ? t : String(t).replace(' ', 'T') + (t.length <= 16 ? ':00Z' : 'Z'));   // GFW's and our times, all UTC
const VOYAGES = JSON.parse(fs.readFileSync(path.join(ROOT, 'sources', 'ship-voyage.json'), 'utf8')).voyages;
// the 2025-26 search zone: its outer ring and the centre of its points (the assumed end of the en-route line)
const ZONE = (() => { try { const z = JSON.parse(fs.readFileSync(path.join(ROOT, 'layers', 'oi-2025-zone.geojson'), 'utf8')).features[0].geometry;
  const ring = z.type === 'Polygon' ? z.coordinates[0] : z.coordinates[0][0];
  return { ring, centre: [+(ring.reduce((s, p) => s + p[0], 0) / ring.length).toFixed(3), +(ring.reduce((s, p) => s + p[1], 0) / ring.length).toFixed(3)] }; } catch { return null; } })();
const inside = ([x, y], ring) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
const bearing = (a, b) => { const r = Math.PI / 180, y = Math.sin((b[0] - a[0]) * r) * Math.cos(b[1] * r), x = Math.cos(a[1] * r) * Math.sin(b[1] * r) - Math.sin(a[1] * r) * Math.cos(b[1] * r) * Math.cos((b[0] - a[0]) * r); return (Math.atan2(y, x) / r + 360) % 360; };
async function presence(id, from, to) {
  const q = new URLSearchParams({ 'spatial-resolution': 'HIGH', 'temporal-resolution': 'HOURLY', 'datasets[0]': 'public-global-presence:latest', 'filters[0]': `vessel_id in ('${id}')`, 'date-range': `${from},${to}`, format: 'JSON' });
  const r = await fetch(`${API}/4wings/report?${q}`, { method: 'POST', headers: { ...H, 'Content-Type': 'application/json' }, body: JSON.stringify({ geojson: { type: 'Polygon', coordinates: [[[20, -60], [160, -60], [160, 30], [20, 30], [20, -60]]] } }) });
  if (!r.ok) return { error: `${r.status}: ${(await r.text()).slice(0, 160)}` };
  const j = await r.json(), pts = [];
  const walk = o => { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') { if (o.lat != null && o.lon != null && o.date) pts.push({ t: String(o.date), x: +o.lon, y: +o.lat }); else Object.values(o).forEach(walk); } };
  walk(j.entries); pts.sort((a, b) => a.t < b.t ? -1 : 1); return { pts };
}
async function events(id, from, to) {
  const pts = [];
  for (const ds of ['public-global-port-visits-events:latest', 'public-global-loitering-events:latest']) {
    const q = new URLSearchParams({ 'datasets[0]': ds, 'vessels[0]': id, 'start-date': from, 'end-date': to, limit: '200', offset: '0' });
    const r = await fetch(`${API}/events?${q}`, { headers: H }); if (!r.ok) continue;
    for (const e of (await r.json()).entries) pts.push({ t: e.start, x: e.position.lon, y: e.position.lat, what: e.type === 'port_visit' ? 'port visit' : 'slow movement', port: e.port_visit && e.port_visit.intermediateAnchorage ? e.port_visit.intermediateAnchorage.name : undefined });
  }
  pts.sort((a, b) => a.t < b.t ? -1 : 1); return pts;
}
(async () => {
  const now = new Date(), from = iso(new Date(Math.min(Date.parse(DEPLOYMENT_FROM), now - DAYS * 864e5))), to = iso(now), features = [], enroute = [], tracks = {};   // enroute: its own layer (owner: own toggle)
  const licence = 'AIS data: Global Fishing Watch (globalfishingwatch.org), non-commercial use with attribution; this layer CC BY 4.0';
  for (const [name, id] of Object.entries(SHIPS)) {
    let pts, source, note;
    const p = await presence(id, from, to);
    if (p.pts && p.pts.length) { pts = p.pts; source = 'GFW hourly AIS positions (public-global-presence), about 4 days behind'; }
    else { pts = await events(id, from, to); source = 'GFW AIS events only (port visits and slow movement)'; note = `GFW's hourly position service was unavailable${p.error ? ' (' + p.error.split(':')[0] + ')' : ''}, so the route only joins the ship's recorded events and can be days old. It switches to hourly positions automatically when GFW restores them.`; }
    // Positions read by hand (sources/manual-positions.json), only while newer than GFW's last: GFW takes over again by itself
    const lastGfw = pts.length ? pts[pts.length - 1].t : '';
    // CAPTION's hourly positions replace the hand-read ones in the hours they cover (the same public source, read by a script)
    const auto = CAPTION.positions.filter(m => m.ship === name).map(m => ({ ...CAPTION_AUTO, ...m, status: m.speed_kn == null ? undefined : m.speed_kn < 0.5 ? 'Not moving' : 'Underway', t: m.utc.replace(' ', 'T') + ':00Z' }));
    const autoMs = auto.map(m => Date.parse(m.t)).sort((a, b) => a - b);
    const nearAuto = t => { const ms = Date.parse(t); let lo = 0, hi = autoMs.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (autoMs[mid] < ms) lo = mid + 1; else hi = mid; }
      return [autoMs[lo - 1], autoMs[lo]].some(a => a != null && Math.abs(a - ms) <= NEAR_H * 36e5); };
    const gfwCount = pts.length;
    pts = pts.filter(q => !nearAuto(q.t));
    const gfwDropped = gfwCount - pts.length;
    const hand = MANUAL.filter(m => m.ship === name).map(m => ({ ...m, t: m.utc.replace(' ', 'T') + ':00Z' }))
      .filter(m => !nearAuto(m.t) && (!lastGfw || Date.parse(m.t) > Date.parse(lastGfw)));
    const manual = [...hand, ...auto];
    if (auto.length) source = `hourly AIS positions from MH370-CAPTION from ${auto[0].t.slice(0, 10)}; before that and in gaps: ${source.replace('events only', 'events')}`;   // not "events only": that makes the web map dash the route
    if (auto.length) console.log(`${name}: ${auto.length} hourly CAPTION positions; ${gfwDropped} of ${gfwCount} GFW points replaced by them`);
    for (const m of manual) pts.push({ t: m.t, x: m.lon, y: m.lat, what: m.auto ? 'reported position (MH370-CAPTION, hourly AIS)' : 'reported position (read by hand)', manual: m });
    pts.sort((a, b) => Date.parse(a.t) - Date.parse(b.t));
    if (manual.length) note = (note ? note + ' ' : '') + (manual.some(m => m.auto) ? `From ${auto[0].t.slice(0, 10)} the route follows the hourly AIS positions from MH370-CAPTION's public tracking map (read automatically every hour and kept); GFW's sparser points are used only in hours CAPTION does not cover. See the ship's popup.` : 'The newest point was read by hand from a public source because GFW has nothing newer yet; see its own popup for how exact it is.');
    if (!pts.length) { console.log(name, 'no data in the last', DAYS, 'days'); continue; }
    const last = pts[pts.length - 1], prev = pts.length > 1 ? pts[pts.length - 2] : null;
    const common = { layer: 'oi-ship-live', ship: name, source, note, method: 'observed', fetched: iso(now), licence };
    // The AIS positions stay exactly as reported; a leg between two of them whose straight line would cross land is drawn
    // as the shortest way by sea instead (src/sea-route.js), which is an estimate, not a recorded track.
    if (pts.length > 1) {
      const sea = seaLine(pts.map(q => [+q.x.toFixed(3), +q.y.toFixed(3)]));
      const basis = 'Between AIS positions the line is the shortest way by sea (estimated), not a recorded track';
      const est = sea.rerouted ? `${basis}: ${sea.rerouted} of ${sea.legs.length} legs would cross land as straight lines and are drawn around it (${Math.round(sea.straight_km).toLocaleString('en')} km straight, ${Math.round(sea.route_km).toLocaleString('en')} km by sea). The other legs are straight lines.` : `${basis}; here every leg is a straight line at sea.`;
      features.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: sea.coords },
        properties: { ...common, note: (note ? note + ' ' : '') + est, method: sea.rerouted ? 'observed positions, estimated route between them' : 'observed', kind: 'ship-route', what: `${name}: route since ${pts[0].t.slice(0, 10)}`, from_utc: pts[0].t.slice(0, 16).replace('T', ' '), to_utc: last.t.slice(0, 16).replace('T', ' '), points: pts.length,
          route_basis: basis, legs_rerouted: sea.rerouted, legs: sea.legs.length, route_km: Math.round(sea.route_km), straight_km: Math.round(sea.straight_km) } });
      console.log(`${name}: ${sea.rerouted} of ${sea.legs.length} legs rerouted by sea, ${Math.round(sea.straight_km)} km straight -> ${Math.round(sea.route_km)} km`);
      const via = new Map(sea.legs.filter(l => l.via).map(l => [l.from + '|' + l.to, l.via]));
      const rows = pts.filter(q => utcMs(q.t) >= Date.parse(PLAYBACK_FROM)).map(q => [Math.round(utcMs(q.t) / 6e4), +q.x.toFixed(3), +q.y.toFixed(3), q.manual && q.manual.speed_kn != null ? q.manual.speed_kn : null]);
      rows.forEach((r, i) => { const n = rows[i + 1], v = n && via.get(r[1] + ',' + r[2] + '|' + n[1] + ',' + n[2]); if (v) r.push(v); });
      if (rows.length > 1) tracks[name] = rows;
    }
    features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [+last.x.toFixed(3), +last.y.toFixed(3)] }, properties: { ...common, kind: 'ship-now',
      what: `${name}: last known position`, seen_utc: last.t.slice(0, 16).replace('T', ' '), last_event: last.what, port: last.port, heading_deg: prev ? Math.round(bearing([prev.x, prev.y], [last.x, last.y])) : 0,
      mmsi: name === 'ARMADA 86 05' ? '563283200' : '563198900', age_days: Math.floor((now - Date.parse(last.t)) / 864e5),
      live_link: 'https://www.marinetraffic.com/en/ais/details/ships/mmsi:' + (name === 'ARMADA 86 05' ? '563283200' : '563198900'),
      // The ship's photo: © Simon Oates via MarineTraffic, used with credit (owner 2026-12-01); NOT under this repo's CC BY
      // licence, see LICENSE-DATA.md. No freely licensed photo of the ship exists.
      ...(PHOTO[name] || {}),
      ...(last.manual ? { what: `${name}: last reported position`, last_event: last.manual.auto ? 'hourly AIS position from MH370-CAPTION' : 'position read by hand from a public AIS page', source: last.manual.source, method: last.manual.auto ? 'read automatically every hour' : 'read by hand',
        note: last.manual.auto ? `Global Fishing Watch has nothing newer than ${lastGfw ? lastGfw.slice(0, 10) : 'this'}, so this is the newest position on MH370-CAPTION's public Armada tracking map, which this map reads every hour. CAPTION updates hourly, about 90 minutes behind real time, and does not name its AIS feed. GFW takes over again as soon as it has a newer position.`
          : `Global Fishing Watch has nothing newer than ${lastGfw ? lastGfw.slice(0, 10) : 'this'} (its hourly position service is down), so this position was read by hand from ${last.manual.read_from || "MarineTraffic's public page"}. It could be off by up to ${last.manual.uncertainty_km} km. GFW takes over again as soon as it has a newer position.`, heading_deg: last.manual.course_deg, speed_kn: last.manual.speed_kn, status: last.manual.status,
        departed: last.manual.departed, destination: last.manual.destination, eta_utc: last.manual.eta_utc, uncertainty_km: last.manual.uncertainty_km, position_basis: last.manual.position_basis } : {}) } });
    console.log(`${name}: ${pts.length} points from ${source.split(' (')[0]}; last ${last.t.slice(0, 16)} at ${last.y.toFixed(2)}, ${last.x.toFixed(2)}`);
    // En route (owner 2026-12-01): where the ship says it is going (sources/ship-voyage.json). The destination is not a
    // published position, so the line goes to the centre of the 2025-26 search zone and is marked as an assumption; it is
    // dropped once the ETA has passed or the last position is already inside the zone.
    const voy = VOYAGES.find(v => v.ship === name);
    if (voy && ZONE) {
      const etaMs = Date.parse(voy.eta.replace(' ', 'T') + ':00Z'), here = [last.x, last.y];
      if (now < etaMs + 864e5 && !inside(here, ZONE.ring)) {
        const to = ZONE.centre, sea = seaLine([here.map(v => +v.toFixed(3)), to]);
        enroute.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: sea.coords }, properties: { ...common, layer: 'oi-ship-enroute', kind: 'ship-enroute', method: 'estimated',
          what: `${name}: en route (estimated)`, destination: voy.destination + ' (AIS, typed by the crew)', eta_utc: voy.eta, speed_kn: voy.speed_kn,
          note: `The ship reports its destination as "${voy.destination}", due ${voy.eta}. That is not a published position, so this line is an assumption: from the last known position to the middle of the 2025-26 search zone. ${voy.why_assumed} About ${Math.round(sea.route_km).toLocaleString('en')} km, ${Math.round(sea.route_km / 1.852 / voy.speed_kn / 24 * 10) / 10} days at ${voy.speed_kn} kn.`,
          source: voy.sources.join(' | ') } });
        console.log(`${name}: en route to the search zone, ${Math.round(sea.route_km)} km, ETA ${voy.eta}`);
      }
    }
  }
  fs.writeFileSync(path.join(ROOT, 'layers', 'oi-ship-live.geojson'), JSON.stringify({ type: 'FeatureCollection', features }) + '\n');
  // always written (empty once the ship is in the zone or the ETA has passed), so the daily Action can commit it
  fs.writeFileSync(path.join(ROOT, 'layers', 'oi-ship-enroute.geojson'), JSON.stringify({ type: 'FeatureCollection', features: enroute }) + '\n');
  // the ship playback's timed positions: one row per line, so a commit shows the new hours as new lines
  const head = { about: 'Timed positions of the search ship for the map\'s ship playback, made by src/gfw-live.js from the same positions as the route in layers/oi-ship-live.geojson. Rows: [unix time in minutes, lon, lat, AIS speed in knots or null]; a leg drawn around land has a 5th item, its points between the two positions.', source: `${CAPTION.source}; Global Fishing Watch AIS only in hours CAPTION does not cover`, from: PLAYBACK_FROM, fetched: iso(now), licence };
  fs.writeFileSync(path.join(ROOT, 'web', 'ship-track.json'), JSON.stringify({ ...head, tracks: {} }, null, 1).replace('"tracks": {}', '"tracks": {\n' + Object.entries(tracks).map(([k, rows]) => `  ${JSON.stringify(k)}: [\n` + rows.map(r => '   ' + JSON.stringify(r)).join(',\n') + '\n  ]').join(',\n') + '\n }') + '\n');
})().catch(e => { console.error(e.message); process.exit(1); });
