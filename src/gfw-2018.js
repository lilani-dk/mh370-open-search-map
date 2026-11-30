// Where Seabed Constructor (Ocean Infinity, 2018 search) moved slowly, from AIS: Global Fishing Watch loitering events,
// January to June 2018. For reference next to the official 2018 site boxes (the model keeps the boxes: Malaysia's weekly
// updates say Sites 1-3 were completed, and the AUVs ranged too far from the ship for AIS to show gaps inside the boxes).
// Shows that the ship also worked at 24.9-25.9 S from 30 May to 7 June 2018, after the official end.
//   node src/gfw-2018.js   (needs GFW_TOKEN or ../gfw-token.txt) -> layers/oi-2018-ship.geojson
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), ID = 'f9ce50d33-3fe4-4e42-389d-12993dce6b36';
const token = process.env.GFW_TOKEN || fs.readFileSync(path.join(ROOT, '..', 'gfw-token.txt'), 'utf8').trim();
(async () => {
  const ev = []; let off = 0;
  for (;;) { const q = new URLSearchParams({ 'datasets[0]': 'public-global-loitering-events:latest', 'vessels[0]': ID, 'start-date': '2018-01-01', 'end-date': '2018-06-30', limit: '200', offset: String(off) });
    const r = await fetch('https://gateway.api.globalfishingwatch.org/v3/events?' + q, { headers: { Authorization: 'Bearer ' + token } }); if (!r.ok) throw new Error('GFW ' + r.status);
    const j = await r.json(); ev.push(...j.entries); if (j.nextOffset == null) break; off = j.nextOffset; }
  const z = ev.filter(e => e.position.lat < -24 && e.position.lat > -38 && e.position.lon > 88 && e.position.lon < 103);
  const licence = 'AIS data: Global Fishing Watch (globalfishingwatch.org), non-commercial use with attribution; this layer CC BY 4.0';
  const features = z.map(e => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [+e.position.lon.toFixed(3), +e.position.lat.toFixed(3)] }, properties: {
    layer: 'oi-2018-ship', kind: 'ship-event', ship: 'SEABED CONSTRUCTOR', what: `Seabed Constructor: slow movement ${e.start.slice(0, 16).replace('T', ' ')} UTC`,
    from_utc: e.start.slice(0, 16).replace('T', ' '), to_utc: e.end.slice(0, 16).replace('T', ' '), hours: +((Date.parse(e.end) - Date.parse(e.start)) / 36e5).toFixed(1),
    after_official_end: e.start >= '2018-05-30', method: 'observed', source: 'Global Fishing Watch API v3, loitering event ' + e.id, licence } }));
  fs.writeFileSync(path.join(ROOT, 'layers', 'oi-2018-ship.geojson'), JSON.stringify({ type: 'FeatureCollection', features }) + '\n');
  console.log(features.length, 'events;', features.filter(f => f.properties.after_official_end).length, 'after 29 May 2018');
})().catch(e => { console.error(e.message); process.exit(1); });
