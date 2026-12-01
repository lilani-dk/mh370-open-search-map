// Ships near the 7th arc in the days after MH370 came down (8 March 2014, ~00:19 UTC): which vessels were close enough to
// have seen debris, a fuel slick, or anything on radar, and who was never asked. Global Fishing Watch AIS events (fishing,
// loitering) are the only free historical AIS that still answers: GFW's hourly presence service (4wings) has been paused
// since November 2026, so we see ships only where they fished or moved slowly, not their full tracks. AIS coverage of this
// remote ocean in 2014 was thin (few AIS satellites), so an empty stretch does not mean an empty ocean.
//   node src/ships-2014.js   -> layers/ships-2014.geojson, sources/ships-2014.json (all events, with distances)
// Needs the GFW token (../gfw-token.txt or GFW_TOKEN).
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const API = 'https://gateway.api.globalfishingwatch.org/v3';
const token = process.env.GFW_TOKEN || fs.readFileSync(path.join(ROOT, '..', 'gfw-token.txt'), 'utf8').trim();
const H = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };
const CRASH = Date.parse('2014-03-08T00:19:29Z');
const FROM = '2014-03-01', TO = '2014-04-30';           // a week before (who was already there) to the end of the surface search
const NEAR_KM = 600;                                     // keep events this close to the 7th arc
const BOX = { type: 'Polygon', coordinates: [[[78, -45], [115, -45], [115, -15], [78, -15], [78, -45]]] };
const DATASETS = ['public-global-fishing-events:latest', 'public-global-loitering-events:latest', 'public-global-encounters-events:latest',
  'public-global-gaps-events:latest', 'public-global-port-visits-events:latest'];

// distance from a point to the 7th arc (layers/arc7.geojson, the first line: the reference arc)
const R = 6371.0088, rad = Math.PI / 180;
const hav = (a, b) => { const dl = (b[1] - a[1]) * rad, dg = (b[0] - a[0]) * rad, s = Math.sin(dl / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dg / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(s)); };
const arc = JSON.parse(fs.readFileSync(path.join(ROOT, 'layers', 'arc7.geojson'), 'utf8')).features[0].geometry.coordinates;
// densify to ~1 km so the nearest vertex is the nearest point to within a kilometre
const dense = []; for (let i = 1; i < arc.length; i++) { const a = arc[i - 1], b = arc[i], n = Math.max(1, Math.ceil(hav(a, b))); for (let k = 0; k < n; k++) dense.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
const toArc = p => { let best = Infinity, at = null; for (const q of dense) { const d = hav(p, q); if (d < best) { best = d; at = q; } } return { km: best, at }; };
// which side: east (towards Australia, the inside of the ring) or west (outside)
const side = (p, at) => p[0] > at[0] + (at[1] - p[1]) * 0 ? 'east (inside the arc, towards Australia)' : 'west (outside the arc)';

async function all(ds) {
  const out = [];
  for (let offset = 0; ; offset += 100) {
    const r = await fetch(`${API}/events?offset=${offset}&limit=100`, { method: 'POST', headers: H, body: JSON.stringify({ datasets: [ds], startDate: FROM, endDate: TO, geometry: BOX }) });
    if (!r.ok) throw new Error(`${ds} ${r.status}: ${(await r.text()).slice(0, 200)}`);
    const j = await r.json(); out.push(...j.entries);
    if (j.nextOffset == null || !j.entries.length) break;
  }
  return out;
}

(async () => {
  const events = [];
  for (const ds of DATASETS) { const e = await all(ds); console.log(ds, e.length); events.push(...e); }
  const rows = events.map(e => {
    const p = [e.position.lon, e.position.lat], d = toArc(p), v = e.vessel || {};
    return { id: e.id, type: e.type, start_utc: e.start.slice(0, 16).replace('T', ' '), end_utc: e.end.slice(0, 16).replace('T', ' '),
      hours_after_crash: +((Date.parse(e.start) - CRASH) / 36e5).toFixed(1), lat: +e.position.lat.toFixed(3), lon: +e.position.lon.toFixed(3),
      km_to_arc: Math.round(d.km), nearest_arc_lat: +d.at[1].toFixed(2), side: p[0] > d.at[0] ? 'east (inside the arc)' : 'west (outside the arc)',
      vessel_id: v.id, name: v.name || '', mmsi: v.ssvid || '', flag: v.flag || '', vessel_type: v.type || '' };
  }).sort((a, b) => a.start_utc < b.start_utc ? -1 : 1);
  fs.writeFileSync(path.join(ROOT, 'sources', 'ships-2014.json'), JSON.stringify({ built: new Date().toISOString().slice(0, 10), source: 'Global Fishing Watch events API v3 (fishing, loitering, encounters, AIS gaps, port visits)', crash_utc: '2014-03-08 00:19:29', from: FROM, to: TO, box: BOX, rows }, null, 1) + '\n');
  const near = rows.filter(r => r.km_to_arc <= NEAR_KM);
  console.log('events', rows.length, 'within', NEAR_KM, 'km of the arc', near.length);
  const byShip = {};
  for (const r of near) (byShip[r.vessel_id] ??= []).push(r);
  for (const [id, rs] of Object.entries(byShip).sort((a, b) => Math.min(...a[1].map(r => Math.abs(r.hours_after_crash))) - Math.min(...b[1].map(r => Math.abs(r.hours_after_crash))))) {
    const close = rs.reduce((m, r) => r.km_to_arc < m.km_to_arc ? r : m);
    console.log(`${(rs[0].name || '?').padEnd(24)} ${rs[0].flag.padEnd(4)} ${rs[0].vessel_type.padEnd(8)} mmsi ${rs[0].mmsi.padEnd(10)} events ${String(rs.length).padStart(3)}  first ${rs[0].start_utc} (${rs[0].hours_after_crash} h)  closest ${close.km_to_arc} km at ${close.lat},${close.lon} on ${close.start_utc}`);
  }
})().catch(e => { console.error(e.message); process.exit(1); });
