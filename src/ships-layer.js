// Map layer: ships near the 7th arc from 8 March to 30 April 2014 (Global Fishing Watch AIS events, sources/ships-2014.json)
// with the drift test (sources/ships-drift*.json): for each event, which arc latitudes' modelled debris was near the ship.
//   node src/ships-2014.js && node src/ships-drift.js (+ the R_KM 10/50 runs) && node src/ships-layer.js -> layers/ships-2014.geojson
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), S = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'sources', f), 'utf8'));
const ships = S('ships-2014.json'), runs = { 20: S('ships-drift.json'), 10: S('ships-drift-r10.json'), 50: S('ships-drift-r50.json') };
const NEAR_KM = 600, CRASH = Date.parse('2014-03-08T00:19:29Z');
const licence = 'AIS events: Global Fishing Watch (globalfishingwatch.org), non-commercial use with attribution; drift: this project (OSCAR currents, MERRA-2 wind); layer CC BY 4.0';
// what we found out about a ship (registries and news), with sources
const ABOUT = {
  'ORYONG NO801': 'Korean tuna longliner, 47.5 m, call sign DTBU7, built 1989; owner Sajo Industries Co., Ltd., Seoul (WCPFC vessel record 2165; CCSBT vessel record 4493). Longliners haul lines for hours a day with crew on deck. I know of no report from this ship about MH370 and no sign it was ever asked.',
  'XUE LONG': 'Chinese research icebreaker (Snow Dragon). In the Antarctic early in 2014, in Fremantle by about 21 March, when it was sent to join the MH370 search (China Daily, 21 March 2014). On 12 March it was on its way from the Antarctic and moved slowly for about 25 hours right next to the 7th arc, before anyone was searching the southern Indian Ocean. Why it went slowly there is not known to me.',
};
const key = r => `${r.vessel_id}|${r.start_utc}|${r.type}`;
const drift = {}; for (const [R, j] of Object.entries(runs)) for (const e of j.events) (drift[key(e)] ??= {})[R] = e;
const match = r => {
  const d = drift[key(r)]; if (!d || !d[20] || !d[20].max_share) return null;
  const best = d[20].debris_from.reduce((m, b) => b.share > m.share ? b : m), at = (R, lat) => { const b = (d[R] && d[R].debris_from.find(x => x.lat === lat)); return b ? (b.share * 100).toFixed(1) + ' %' : '0 %'; };
  return { lat: best.lat, share: best.share, text: `If MH370 ended at ${Math.abs(best.lat)}°S: ${(best.share * 100).toFixed(1)} % of the modelled floating debris was within 20 km of the ship (within 10 km: ${at(10, best.lat)}, within 50 km: ${at(50, best.lat)}). Debris from ${Math.abs(Math.max(...d[20].debris_from.map(b => b.lat)))} to ${Math.abs(Math.min(...d[20].debris_from.map(b => b.lat)))}°S reached it at all.` };
};
const rows = ships.rows.filter(r => r.km_to_arc <= NEAR_KM && r.type !== 'port_visit' && Date.parse(r.start_utc.replace(' ', 'T') + ':00Z') >= CRASH && r.start_utc < '2014-05-01');
const features = [];
const byShip = {}; for (const r of rows) (byShip[r.vessel_id] ??= []).push(r);
for (const rs of Object.values(byShip)) {
  rs.sort((a, b) => a.start_utc < b.start_utc ? -1 : 1);
  const r0 = rs[0];
  if (rs.length > 1 && ABOUT[r0.name]) features.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: rs.map(r => [r.lon, r.lat]) }, properties: {
    layer: 'ships-2014', kind: 'ship-path', ship: r0.name, what: `${r0.name}: AIS events in order, ${r0.start_utc.slice(0, 10)} to ${rs[rs.length - 1].start_utc.slice(0, 10)}`,
    note: 'The line only joins the places where Global Fishing Watch recorded fishing or slow movement; the real route between them is not known (GFW\'s full-position service is paused).',
    method: 'observed', points: rs.length, source: ships.source, licence } });
  for (const r of rs) {
    const m = match(r), hrs = (Date.parse(r.start_utc.replace(' ', 'T') + ':00Z') - CRASH) / 36e5;
    features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [r.lon, r.lat] }, properties: {
      layer: 'ships-2014', kind: 'ship-event', ship: r.name, what: `${r.name}: ${r.type === 'loitering' ? 'slow movement' : r.type}, ${r.start_utc.slice(0, 10)}`,
      flag: r.flag, vessel_type: r.vessel_type.replace(/_/g, ' '), mmsi: r.mmsi, from_utc: r.start_utc, to_utc: r.end_utc,
      days_after_crash: +(hrs / 24).toFixed(1), distance_to_arc_km: r.km_to_arc, debris_match: m ? m.text : 'No modelled debris from 30-40°S came within 20 km of the ship during this event.',
      debris_share: m ? +m.share.toFixed(4) : 0, note: ABOUT[r.name], method: 'observed', source: `${ships.source}; drift test src/ships-drift.js`, licence } });
  }
}
// two labelled callouts for the ships that crossed the modelled debris early (sources/ships-2014.md)
const ev = (r, title, detail) => ({ time_utc: `${r.start_utc.slice(11)} (${r.start_utc.slice(0, 10)})`, time_myt: null, title, tracked_by: `AIS via Global Fishing Watch: ${r.name}, ${r.flag}, MMSI ${r.mmsi}`,
  detail, confidence: 'observed position; the drift share is a model', position_basis: 'GFW event position', page: 'sources/ships-2014.md' });
const find = (n, t) => rows.find(r => r.name === n && r.start_utc.startsWith(t));
const xl = find('XUE LONG', '2014-03-12 04:14'), oy = find('ORYONG NO801', '2014-03-14 09:01'), mx = match(xl), mo = match(oy);
features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [xl.lon, xl.lat] }, properties: { layer: 'ships-2014', kind: 'event', id: 'xuelong', time: '12-13 Mar 2014',
  title: 'XUE LONG slows for 25 h, 10 km from the arc', tracked_by: 'Day 4. In the modelled debris if MH370 ended at ~35°S', type: 'ship', dx: 140, dy: -130, prio: 1, method: 'observed',
  position: 'GFW loitering event position', events: [ev(xl, 'XUE LONG moves slowly for about 25 hours (12 Mar 04:14 to 13 Mar 05:11 UTC)', `${ABOUT['XUE LONG']} ${mx.text}`)],
  sources: [ships.source, 'China Daily, 21 March 2014', 'drift test: src/ships-drift.js'], licence } });
features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [oy.lon, oy.lat] }, properties: { layer: 'ships-2014', kind: 'event', id: 'oryong', time: '13-19 Mar 2014',
  title: 'ORYONG NO801 fishes in my suggested area', tracked_by: 'Day 5-11. In the modelled debris if MH370 ended at ~35.75°S', type: 'ship', dx: 170, dy: 230, prio: 1, method: 'observed',
  position: 'GFW fishing event position (14 March)', events: [ev(oy, 'ORYONG NO801 fishing, 6 km from the 7th arc (14 Mar 09:01 UTC)', `${ABOUT['ORYONG NO801']} ${mo.text}`)],
  sources: [ships.source, 'WCPFC vessel record 2165; CCSBT vessel record 4493', 'drift test: src/ships-drift.js'], licence } });
// a possible witness from AMSA's anonymised vessel archive (GitHub issue #7; src/amsa-2014.mjs -> sources/amsa-2014-ship.json):
// a loaded bulk carrier sailing west across the 7th arc around 00:19 UTC. Its reports, and the 00:19 position interpolated
// between the two reports either side (21:23 and 03:15), clearly marked as interpolated
{
  const A = S('amsa-2014-ship.json'), R = 6371.0088, rad = Math.PI / 180, ship = `AMSA craft ${A.craft_id}`;
  const hav = (a, b) => { const s = Math.sin((b[1] - a[1]) * rad / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin((b[0] - a[0]) * rad / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(s)); };
  const arc = JSON.parse(fs.readFileSync(path.join(ROOT, 'layers', 'arc7.geojson'), 'utf8')).features.find(f => f.properties.layer === 'arc7-atsb-reference').geometry.coordinates;
  const toArc = p => { let best = Infinity; for (let i = 1; i < arc.length; i++) { const a = arc[i - 1], b = arc[i], n = Math.max(1, Math.ceil(hav(a, b) / 0.2)); for (let k = 0; k <= n; k++) best = Math.min(best, hav(p, [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n])); } return best; };
  const T = r => Date.parse(r.utc.replace(' ', 'T') + 'Z'), before = A.reports.filter(r => T(r) <= CRASH).pop(), after = A.reports.find(r => T(r) > CRASH);
  const f = (CRASH + 29e3 - T(before)) / (T(after) - T(before)), at = [before.lon + f * (after.lon - before.lon), before.lat + f * (after.lat - before.lat)];
  const gapH = ((T(after) - T(before)) / 36e5).toFixed(1), kmAt = +toArc(at).toFixed(1);
  const lic = `${A.licence}; layer CC BY 4.0`, src = `${A.source} (${A.record})`, size = `${A.length_m} x ${A.beam_m} m, draught ${A.draught_m} m (loaded)`;
  const why = 'A possible witness, not evidence: it was never asked. The archive is anonymised on purpose, so the ship\'s name is not known; AMSA could forward one question to the owner (any log entry of a flash, noise, low aircraft, splash, smoke, floating objects or oil between 23:30 and 03:00 UTC). Found by GitHub issue #7 (Nekoo1107); checked against the AMSA file by me.';
  features.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: A.reports.map(r => [r.lon, r.lat]) }, properties: { layer: 'ships-2014', kind: 'ship-path', ship, amsa: true,
    what: `${ship}: possible witness, never asked (7-8 March 2014)`, vessel_type: 'Cargo ship (AMSA type "Cargo ship - All"); its size fits a large bulk carrier', size,
    note: `${why} The line joins its reported positions; between 21:23 and 03:15 UTC there is a ${gapH}-hour gap with no report.`, method: 'observed', points: A.reports.length, source: src, licence: lic } });
  for (const r of A.reports) features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [r.lon, r.lat] }, properties: { layer: 'ships-2014', kind: 'ship-event', ship, amsa: true,
    what: `${ship}: reported position, ${r.utc.slice(0, 16)} UTC`, vessel_type: 'Cargo ship', size, from_utc: r.utc.slice(0, 16), speed_kn: r.speed_kn, heading_deg: r.course_deg,
    distance_to_arc_km: +toArc([r.lon, r.lat]).toFixed(1), note: why, method: 'observed', source: src, licence: lic } });
  features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [+at[0].toFixed(4), +at[1].toFixed(4)] }, properties: { layer: 'ships-2014', kind: 'ship-event', ship, amsa: true, interpolated: true,
    what: `${ship}: at 00:19 UTC, 8 March 2014 (interpolated)`, vessel_type: 'Cargo ship', size, from_utc: '2014-03-08 00:19',
    position_basis: `Interpolated, not reported: a straight line at steady speed between the reports at ${before.utc.slice(11, 16)} (${before.speed_kn} kn) and ${after.utc.slice(11, 16)} UTC (${after.speed_kn} kn), ${gapH} hours apart`,
    distance_to_arc_km: kmAt, note: `${why} At the time of the last satellite signal it was about ${Math.round(kmAt)} km from the 7th arc, if it held its course and speed through the gap. A ship this close to some point of the arc is not unusual (issue #7 puts the median nearest ship on other March days at about 45 km).`,
    method: 'derived', source: src, licence: lic } });
  console.log(`AMSA craft ${A.craft_id}: 00:19:29 interpolated ${(-at[1]).toFixed(3)}S ${at[0].toFixed(3)}E, ${kmAt} km from the arc (gap ${gapH} h)`);
}
fs.writeFileSync(path.join(ROOT, 'layers', 'ships-2014.geojson'), JSON.stringify({ type: 'FeatureCollection', features }) + '\n');
console.log('ships', Object.keys(byShip).length, 'events', rows.length, 'features', features.length);
