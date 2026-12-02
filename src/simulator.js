// The captain's home flight simulator: the six positions recovered from deleted files (owner 2026-12-02). Facts only, from
// the published sources; the points are drawn, and a dotted line joins them in the order the researchers put them, marked
// as NOT a flown route (the simulated aircraft was moved by hand between points). See sources/simulator.md.
//   node src/simulator.js   -> layers/simulator.geojson
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const licence = 'Values: Royal Malaysia Police forensic data as published by Iannello & Guillaume (2016) and the MH370 Independent Group; descriptions: ATSB (CC BY 3.0 AU); this layer CC BY 4.0';
const dms = (d, m, s, neg) => (neg ? -1 : 1) * (d + m / 60 + s / 3600);

// Iannello & Guillaume, "Further Analysis of Simulator Data Related to MH370", 29 Nov 2016, Tables 1-3 (in their order)
const P = [
  { id: '2N', rmp: 6, lat: dms(2, 44, 52.6561), lon: dms(101, 43, 20.3843), pub: 'N2°44\'52.6561" E101°43\'20.3843"', alt: 70, hdg: 326.2, gs: 0.0, fuel: '68,424 kg (derived)', where: 'On runway 32R at Kuala Lumpur International Airport' },
  { id: '3N', rmp: 1, lat: dms(3, 24, 54.5139), lon: dms(100, 53, 8.0655), pub: 'N3°24\'54.5139" E100°53\'8.0655"', alt: 23247, hdg: 305.3, gs: 403.1, fuel: '65,129 kg', where: 'Over the Strait of Malacca' },
  { id: '5N', rmp: 2, lat: dms(5, 6, 41.8671), lon: dms(98, 35, 16.6071), pub: 'N5°6\'41.8671" E98°35\'16.6071"', alt: 32246, hdg: 314.8, gs: 433.6, fuel: '64,440 kg', where: 'Over the northern Strait of Malacca' },
  { id: '10N', rmp: 3, lat: dms(10, 10, 59.2526), lon: dms(90, 13, 28.2634), pub: 'N10°10\'59.2526" E90°13\'28.2634"', alt: 40003, hdg: 255.5, gs: 469.5, fuel: '62,700 kg', where: 'Over the Bay of Bengal, west of the Andaman Sea; banked left 20° and turning towards the south (ATSB: "20° left bank, 4° nose down, on a heading of 255°")' },
  { id: '45S1', rmp: 4, lat: dms(45, 5, 6.8357, true), lon: dms(104, 8, 43.9576), pub: 'S45°5\'6.8357" E104°8\'43.9576"', alt: 37651, hdg: 178.2, gs: 363.8, fuel: '0 kg', where: 'Far southern Indian Ocean, about 820 NM south-west of Cape Leeuwin (ATSB); no fuel left' },
  { id: '45S2', rmp: 5, lat: dms(45, 7, 39.5993, true), lon: dms(104, 8, 26.9998), pub: 'S45°7\'39.5993" E104°8\'26.9998"', alt: 4000, hdg: 193.0, gs: 195.1, fuel: '0 kg', where: '2.5 NM after 45S1; the altitude was changed by hand from 37,654 ft to 4,000 ft ("a user input of an altitude of 4,000 ft", ATSB)' },
];

const SRC = [
  'Iannello & Guillaume, Further Analysis of Simulator Data Related to MH370, 29 Nov 2016, Tables 1-3: https://www.dropbox.com/s/lvcz1fsxvphxob4/2016-11-29%20Further%20Analysis%20of%20Simulator%20Data.pdf?dl=0',
  'MH370 Independent Group, Preliminary Assessment of Simulator Data, 14 Aug 2016: https://www.dropbox.com/s/07kwlf9znxmjn6x/2016-08-14%20Prelim%20Assessment%20of%20IG%20on%20Simulator%20Data.pdf?dl=0',
  'ATSB, The Operational Search for MH370, 3 Oct 2017, pp.98-100: https://www.atsb.gov.au/sites/default/files/media/5773565/operational-search-for-mh370_final_3oct2017.pdf',
  'Safety Investigation Report MH370/01/2018, section 1.5.3(2), p.27 (PDF p.73) and Figure 1.5A',
].join('; ');
const OFFICIAL = 'Malaysia\'s 2018 Safety Investigation Report: the police found more than 2,700 coordinates, mostly default game positions, and seven "manually programmed" waypoints that, connected, "create a flight path from KLIA to an area south of the Indian Ocean through the Andaman Sea"; they were stored in a shadow-copy file dated 3 February 2014, so the police "could not determine if the waypoints came from one or more files", and concluded "there were no unusual activities other than game-related flight simulations". The ATSB (2017): the session was from 2 February 2014 (a Boeing 777-200LR); the first points were "consistent with the route from Kuala Lumpur to Jeddah", which the captain was rostered to fly on 4 February; the simulated flight was longer than MH370\'s fuel allowed and "not consistent with the aircraft tracks modelled using the MH370 satellite communications metadata", but there were "enough similarities to the flight path of MH370 for the ATSB to carefully consider the possible implications for the underwater search area".';
const VIEWS = 'Independent researchers (Iannello & Guillaume 2016, the Independent Group) found shared markers in the data and consider the points "almost certain" to be from one session; Jeff Wise (2016-2017) argued they could come from two or three separate flights. All agree the simulated aircraft was moved by hand between points: no route between them was flown. Malaysia\'s transport minister (Aug 2016): it was "one of thousands of simulations to many parts of the world"; "We cannot, just based on this, confirm he did it."';
const SOFT = 'Software: reported as Microsoft Flight Simulator X; later analysis of the aircraft model (PSS 777-200LR) points to Flight Simulator 2004.';

const F = P.map((p, i) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [+p.lon.toFixed(5), +p.lat.toFixed(5)] }, properties: {
  layer: 'simulator', kind: 'sim-point', method: 'published', what: `Simulator point ${p.id} (${i + 1} of 6 in the researchers' order)`, place: p.where,
  position_published: p.pub, altitude_ft: p.alt, heading_deg: p.hdg, speed_kn: p.gs, fuel_kg: p.fuel, rmp_number: p.rmp,
  note: 'One of six positions recovered by the Royal Malaysia Police from deleted files of the captain\'s home flight simulator (session of 2 February 2014). The police could not determine whether the points came from one or more files.',
  official: OFFICIAL, researchers: VIEWS + ' ' + SOFT,
  caveats: 'Speed is ground speed in the simulator; fuel in kg (Iannello & Guillaume Table 3). The points are what the simulator saved, not a record of the night of 8 March 2014.',
  source: SRC, licence } }));

// great-circle points between two [lon, lat]
function gc(a, b, n) {
  const r = Math.PI / 180, [l1, p1, l2, p2] = [a[0] * r, a[1] * r, b[0] * r, b[1] * r];
  const d = 2 * Math.asin(Math.sqrt(Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin((l2 - l1) / 2) ** 2));
  return Array.from({ length: n + 1 }, (_, i) => { const f = i / n, A = Math.sin((1 - f) * d) / Math.sin(d), B = Math.sin(f * d) / Math.sin(d);
    const x = A * Math.cos(p1) * Math.cos(l1) + B * Math.cos(p2) * Math.cos(l2), y = A * Math.cos(p1) * Math.sin(l1) + B * Math.cos(p2) * Math.sin(l2), z = A * Math.sin(p1) + B * Math.sin(p2);
    return [+(Math.atan2(y, x) / r).toFixed(4), +(Math.atan2(z, Math.hypot(x, y)) / r).toFixed(4)]; });
}
const c = p => [p.lon, p.lat];
const lineNote = 'Joins the recovered points in the order the researchers put them. It is NOT a flown route: the simulated aircraft was moved by hand between points, and fuel was changed between some of them (Iannello & Guillaume 2016).';
F.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: [0, 1, 2, 3].map(i => c(P[i]).map(v => +v.toFixed(4))) }, properties: {
  layer: 'simulator', kind: 'sim-line', method: 'derived', what: 'Simulator points joined in order (not a flown route)', note: lineNote, source: SRC, licence } });
F.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: gc(c(P[3]), c(P[4]), 80) }, properties: {
  layer: 'simulator', kind: 'sim-gap', method: 'derived', what: 'Gap: no data between 10N and 45S1',
  note: lineNote + ' Nothing was recovered between 10N and 45S1 (about 3,300 NM); the line is only the shortest way (great circle) between the two and shows where the gap is, not where the simulated aircraft went.', source: SRC, licence } });
F.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: [c(P[4]), c(P[5])].map(p => p.map(v => +v.toFixed(5))) }, properties: {
  layer: 'simulator', kind: 'sim-line', method: 'derived', what: 'Simulator points 45S1 to 45S2 (2.5 NM)', note: lineNote, source: SRC, licence } });

fs.writeFileSync(path.join(ROOT, 'layers', 'simulator.geojson'), JSON.stringify({ type: 'FeatureCollection', features: F }) + '\n');
console.log('simulator:', F.length, 'features;', P.map(p => `${p.id} ${p.lat.toFixed(4)},${p.lon.toFixed(4)}`).join(' | '));
