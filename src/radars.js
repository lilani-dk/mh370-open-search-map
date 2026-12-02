// Radar sites around the route and what each country or operator said it saw (owner 2026-12-02). Site positions are
// APPROXIMATE (town or island; no authority publishes radar coordinates). Range circles only where a range is officially
// published (SIR 2018). Sources per site; see sources/radars.md.
//   node src/radars.js   -> layers/radars-2014.geojson
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const licence = 'Facts with citations (SIR 2018, official statements, press as marked); positions approximate; this layer CC BY 4.0';
const SIR = 'Safety Investigation Report MH370/01/2018 (Malaysian ICAO Annex 13 Safety Investigation Team, 2 July 2018): http://web.archive.org/web/20210620063136/http://mh370.mot.gov.my/MH370SafetyInvestigationReport.pdf';

// saw: 'yes' (recorded MH370 or its transponder), 'no' (said it saw nothing), 'unclear'
const SITES = [
  { name: 'Malaysian military air defence radar (RMAF)', lon: 100.27, lat: 5.42, saw: 'yes', country: 'Malaysia', type: 'Military long-range air defence radar, primary (PSR)',
    position_basis: 'approximate; the SIR does not name the site. Placed at Western Hill (Bukit Bendera), Penang, the attribution independent analysts give (unofficial)',
    seen: 'The turn-back across the peninsula from 17:21, the track past Penang (17:52:31) and Pulau Perak (18:01:59), then from 18:15:25 to the last point at 18:22:12 UTC, "10 nm after waypoint MEKAR", about 195 nm from Butterworth. The military "did not pursue to intercept the aircraft since it was \'friendly\'". The SIR: altitude and speed values were unreliable; "The only useful information obtained from the Military radar was the latitude and longitude position."',
    source: `${SIR}, pp.3-6, 19, Figure 1.1C p.9; DSTG (Davey et al. 2016) ch.4` },
  { name: 'Kota Bharu terminal approach radar (DCA)', lon: 102.29, lat: 6.16, saw: 'yes', country: 'Malaysia', type: 'Civil: 60 nm terminal primary approach radar with 200 nm monopulse SSR',
    position_basis: 'approximate; "located to the south of the Kota Bharu - Sultan Ismail Petra Airport runway" (SIR)', ranges_nm: [60, 200], range_labels: ['primary radar, 60 nm (AIP Malaysia ENR 1.6, quoted in the SIR)', 'secondary radar (SSR), 200 nm; needs the transponder, which was off after 17:21'],
    seen: 'Primary targets from 17:30:37 to 17:44:52 UTC, shown on the KL ACC display as tracks P3362 and P3401, "consistent with those of the military data". Later KL ACC tracks near Penang (P3415, P3426) lie beyond 60 nm from Kota Bharu; independent analysts suggest another radar fed them (unofficial).',
    source: `${SIR}, pp.6-7, 12-13, 17-18` },
  { name: 'Medan ATC radar', lon: 98.7, lat: 3.6, saw: 'no', country: 'Indonesia', type: 'Civil air traffic control radar', ranges_nm: [240], range_labels: ['240 nm (SIR)'],
    position_basis: 'approximate (Medan)',
    seen: 'SIR: "The Medan ATC Radar has a range of 240 nm, but for unknown reasons, did not pick up any radar return bearing the SSR transponder code A2157 of MH370. The Indonesian Military however stated that they picked up MH370 earlier as it was heading towards waypoint IGARI. No other information was made available." (After 17:21 the transponder was off, so no SSR could show code A2157.)',
    source: `${SIR}, p.18` },
  { name: 'Indonesian Air Force radar, Lhokseumawe (Aceh)', lon: 97.15, lat: 5.18, saw: 'no', country: 'Indonesia', type: 'Military air defence radar',
    position_basis: 'approximate (Lhokseumawe)',
    seen: 'Air Force spokesman Air Cdre Hadi Tjahjanto (14 March 2014, press): the radar "did not detect the missing aircraft around the time and place where Malaysian Air Force claims the plane to be"; range "up to 240 nautical miles". No data were published. Claims that the radar was switched off are speculation; no official source.',
    source: 'The Jakarta Post, 14 March 2014 (via reposts): https://www.thejakartapost.com/news/2014/03/14/ri-radar-did-not-detect-mh370-malacca-strait-air-force' },
  { name: 'Indonesian air defence radar, Sabang (Pulau Weh)', lon: 95.32, lat: 5.87, saw: 'no', country: 'Indonesia', type: 'Military air defence radar',
    position_basis: 'approximate (Sabang, Pulau Weh)',
    seen: 'Defence Minister Purnomo Yusgiantoro (19 March 2014): "our air defense radar system in Sabang is strong and it did not detect an airplane".',
    source: 'Antara, 19 March 2014: https://en.antaranews.com/news/93270/homepage-v2.html' },
  { name: 'Andaman and Nicobar Command radars (Port Blair)', lon: 92.73, lat: 11.65, saw: 'unclear', country: 'India', type: 'Military radars (specific sites not named)',
    position_basis: 'approximate; the statement does not name sites (placed at Port Blair)',
    seen: 'Rear Adm. Sudhir Pillai, chief of staff of the Andaman and Nicobar Command (15 March 2014, Reuters): "We have many radar systems operating in this area, but nothing was picked up." "It\'s possible that the military radars were switched off as we operate on an \'as required\' basis."',
    source: 'Reuters via DNA India, 15 March 2014: https://www.dnaindia.com/world/report-missing-malaysian-plane-mh370-saga-highlights-air-defence-gaps-1969781' },
  { name: 'Andaman and Nicobar Command radars (Car Nicobar)', lon: 92.82, lat: 9.15, saw: 'unclear', country: 'India', type: 'Military radars (specific sites not named)',
    position_basis: 'approximate; the statement does not name sites (placed at Car Nicobar)',
    seen: 'Same statement as Port Blair: "nothing was picked up"; the radars may have been switched off ("as required" operation).',
    source: 'Reuters via DNA India, 15 March 2014: https://www.dnaindia.com/world/report-missing-malaysian-plane-mh370-saga-highlights-air-defence-gaps-1969781' },
  { name: 'Royal Thai Air Force radar, Surat Thani', lon: 99.1, lat: 9.1, saw: 'unclear', country: 'Thailand', type: 'Military air defence radar',
    position_basis: 'approximate (Surat Thani)',
    seen: 'Air Chief Marshal Prajin Juntong (18 March 2014): the Surat Thani radar station "apparently detected a passenger aircraft" that "went past the Malaysian port of Butterworth"; "yet to be confirmed" it was MH370. RTAF spokesman (AFP): an unknown aircraft from 00:28 Thai time (17:28 UTC) heading south-west, later "swinging north and disappearing over the Andaman Sea"; not reported because it was not a threat ("We did not pay any attention to it"). Times are uncertain. Separately, Bangkok civil ATC (AEROTHAI) saw transponder code A2157 from 17:11 until 17:21:13 UTC (SIR pp.18-19).',
    source: 'The Nation, 18 March 2014: https://www.nationthailand.com/national/30229556; AFP via Dawn, 19 March 2014: https://www.dawn.com/news/1094176; ' + SIR + ', pp.18-19' },
  { name: 'Ho Chi Minh SSR, Tan Son Nhat', lon: 106.66, lat: 10.82, saw: 'yes', country: 'Viet Nam', type: 'Civil secondary radar (SSR)', position_basis: 'approximate (Tan Son Nhat airport)',
    seen: 'Captured MH370 from 17:11:59 UTC; "At 1720:59 UTC ... the \'blip\' ... from both SSR and ADS-B ... disappeared".', source: `${SIR}, pp.3, 15` },
  { name: 'Ho Chi Minh SSR, Ca Mau', lon: 105.15, lat: 9.18, saw: 'yes', country: 'Viet Nam', type: 'Civil secondary radar (SSR)', position_basis: 'approximate (Ca Mau province)',
    seen: 'Captured MH370 from 17:11:59 UTC until the blip disappeared at 17:20:59 UTC.', source: `${SIR}, p.15` },
  { name: 'ADS-B ground station, Con Son island', lon: 106.63, lat: 8.73, saw: 'yes', country: 'Viet Nam', type: 'Civil ADS-B receiver', ranges_nm: [270], range_labels: ['270 nm (SIR); ADS-B needs the transponder'],
    position_basis: 'approximate (Con Son island)',
    seen: 'Received MH370\'s ADS-B from 17:11:59 UTC until it disappeared at 17:20:59 UTC.', source: `${SIR}, p.15` },
  { name: 'Maldives airport and military radars', lon: 73.53, lat: 4.19, saw: 'no', country: 'Maldives', type: 'Airport and military radars', position_basis: 'approximate (Malé)',
    seen: 'Maldives National Defence Force (18-19 March 2014): "no trace of the MH 70 Airline [sic] has been found from the data scrutinized thus far from radars stationed at the airports in the Maldives", and its military radars did not detect it. Reports of a low-flying jet over Kuda Huvadhoo were not confirmed.',
    source: 'Maldives Ministry of Foreign Affairs, MNDF statement: https://foreign.gov.mv/index.php/en/media-center/news/mndf-issues-statement-in-connection-to-the-missing-malaysian-airline; Malay Mail, 19 March 2014: https://www.malaymail.com/news/malaysia/2014/03/19/maldives-defence-says-did-not-catch-mh370-on-radar/637965' },
];

function circle([lon, lat], nm, n = 128) {
  const R = 6371.0088, d = nm * 1.852 / R, p1 = lat * Math.PI / 180, l1 = lon * Math.PI / 180;
  return Array.from({ length: n + 1 }, (_, i) => { const b = 2 * Math.PI * i / n, p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(b));
    const l2 = l1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2)); return [+(l2 * 180 / Math.PI).toFixed(4), +(p2 * 180 / Math.PI).toFixed(4)]; });
}
const SAW = { yes: 'Recorded MH370 (or its transponder)', no: 'Said it saw nothing', unclear: 'Unclear: possibly saw it, or possibly switched off' };
const F = [];
for (const s of SITES) {
  F.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [s.lon, s.lat] }, properties: { layer: 'radars-2014', kind: 'radar-site', saw: s.saw, method: 'approximate',
    what: `${s.name} (${s.country})`, result: SAW[s.saw], radar_type: s.type, note: s.seen, position_basis: s.position_basis, source: s.source, licence } });
  (s.ranges_nm || []).forEach((nm, i) => F.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: circle([s.lon, s.lat], nm) }, properties: { layer: 'radars-2014', kind: 'radar-range', saw: s.saw, method: 'published',
    what: `${s.name}: published range ${nm} nm`, note: `${s.range_labels[i]}. A published nominal range, not a measured coverage: terrain, altitude and settings change what a radar sees.`, source: s.source, licence } }));
}
fs.writeFileSync(path.join(ROOT, 'layers', 'radars-2014.geojson'), JSON.stringify({ type: 'FeatureCollection', features: F }) + '\n');
console.log('radars:', SITES.length, 'sites,', F.length - SITES.length, 'range circles');
