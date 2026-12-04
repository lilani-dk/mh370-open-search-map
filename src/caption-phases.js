// The search ships' past trips as hourly AIS tracks, from MH370-CAPTION's public tracking data
// (https://www.mh370-caption.net/index.php/2025-armada-78-06-paths/; data files on trise5631.github.io, listed in the
// "phases" of tracking.js): Seabed Constructor 2018 (phases 1-4), ARMADA 78 06 2025 (phases 1-2), TAN SUO YI HAO (April
// 2025), ARMADA 86 05 2025-26 (phase 3). These are finished trips, so this runs by hand (owner 2026-12-04), not hourly.
// CAPTION does not name its AIS feed; the positions are shown with credit and are not covered by this map's CC BY licence.
//   node src/caption-phases.js   -> sources/caption-phases.json (the positions), layers/caption-tracks.geojson (the lines)
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const BASE = 'https://trise5631.github.io/';
const PAGE = 'https://www.mh370-caption.net/index.php/2025-armada-78-06-paths/';
const UA = { 'User-Agent': 'mh370-open-search-map (github.com/lilani-dk/mh370-open-search-map)' };
const { slowSegments, inZone, tms } = require('./ship-footprint');
const unwrap = s => JSON.parse(s.trim().replace(/^parse\(/, '').replace(/,\s*\d+\s*\)\s*;?\s*$/, '').replace(/\)\s*;?\s*$/, ''));
const CREDIT = 'Positions: MH370-CAPTION (mh370-caption.net), hourly AIS; CAPTION does not name its AIS feed. Shown with credit; not covered by this map\'s CC BY licence';
const COLOUR = { 'SEABED CONSTRUCTOR': '#da77f2', 'ARMADA 78 06': '#ff6b6b', 'ARMADA 86 05': '#fab005', 'TAN SUO YI HAO': '#4dabf7' };

(async () => {
  const get = async f => { const r = await fetch(BASE + f, { headers: UA }); if (!r.ok) throw new Error(`${f}: HTTP ${r.status}`); return unwrap(await r.text()); };
  const phases = (await get('tracking.js')).phases;   // [label, file, ?, description]
  const trips = [];
  for (const [label, file, , desc] of phases) {
    const j = await get(file);
    for (const [ship, rows] of Object.entries(j.data || {})) {
      const points = rows.filter(r => typeof r[1] === 'number' && typeof r[2] === 'number')
        .map(r => ({ utc: String(r[0]).replace(/Z$/, ''), lat: +r[1].toFixed(5), lon: +r[2].toFixed(5), course_deg: typeof r[3] === 'number' ? r[3] : null, speed_kn: typeof r[4] === 'number' ? r[4] : null }));
      trips.push({ ship, phase: label, about: desc, file: BASE + file, points });
      console.log(`${label}: ${ship} ${points.length} points ${points[0].utc} to ${points[points.length - 1].utc}`);
    }
  }
  // the positions, one per line
  const head = { about: 'Hourly AIS positions of the search ships on their finished trips, from MH370-CAPTION\'s public tracking data. Used for the "Search ship tracks" layer and the probably-searched footprint of 2025-26 (src/gfw-track.js).', source: `MH370-CAPTION, ${PAGE} (data files on ${BASE})`, licence: CREDIT, fetched: new Date().toISOString().slice(0, 10), trips: [] };
  const txt = JSON.stringify(head, null, 1).replace('"trips": []', '"trips": [\n' + trips.map(t => '  ' + JSON.stringify({ ...t, points: [] }).replace('"points":[]', '"points":[\n' + t.points.map(p => '   ' + JSON.stringify(p)).join(',\n') + '\n  ]')).join(',\n') + '\n ]');
  fs.writeFileSync(path.join(ROOT, 'sources', 'caption-phases.json'), txt + '\n');
  // the lines: one per trip, split where AIS has a gap over 6 hours
  const features = [];
  for (const t of trips) {
    const parts = [[]];
    t.points.forEach((p, i) => { if (i && tms(p.utc) - tms(t.points[i - 1].utc) > 6 * 36e5) parts.push([]); parts[parts.length - 1].push([p.lon, p.lat]); });
    const zoneH = t.points.filter(inZone).length, slowH = slowSegments(t.points).length;
    features.push({ type: 'Feature', geometry: { type: 'MultiLineString', coordinates: parts.filter(p => p.length > 1).map(p => p.map(([x, y]) => [+x.toFixed(4), +y.toFixed(4)])) }, properties: {
      layer: 'caption-tracks', kind: 'ship-hourly', ship: t.ship, colour: COLOUR[t.ship] || '#adb5bd', what: `${t.ship}: ${t.about || t.phase}`,
      from_utc: t.points[0].utc, to_utc: t.points[t.points.length - 1].utc, points: t.points.length, hours_in_zone: zoneH, slow_hours_in_zone: slowH,
      note: `Hourly AIS positions joined by straight lines. ${zoneH} hours inside the 7th-arc search region (30-40°S, 88-100°E), ${slowH} of them moving under 5 knots, as a ship does while its AUVs search.${t.ship === 'TAN SUO YI HAO' ? ' TAN SUO YI HAO is a Chinese deep-sea research ship, not part of Ocean Infinity\'s search; no published statement says what it did there.' : ''}`,
      method: 'observed', source: `MH370-CAPTION, ${PAGE} (${t.file})`, licence: CREDIT } });
  }
  fs.writeFileSync(path.join(ROOT, 'layers', 'caption-tracks.geojson'), JSON.stringify({ type: 'FeatureCollection', features }) + '\n');
  console.log(`caption-tracks: ${features.length} trips`);
})().catch(e => { console.error('caption-phases:', e.message); process.exit(1); });
