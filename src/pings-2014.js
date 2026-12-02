// April 2014 acoustic "ping" detections and the Bluefin-21 seabed search (owner 2026-12-02). Signals once thought to come
// from MH370's flight recorder beacons; the area was searched and discounted on 29 May 2014. See sources/pings-2014.md.
//   node src/pings-2014.js   -> layers/pings-2014.geojson
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const licence = 'Positions and facts: ATSB (CC BY 3.0 AU) and JACC; this layer CC BY 4.0';
const ATSB17 = 'ATSB, The Operational Search for MH370, 3 Oct 2017, pp.36-42: https://www.atsb.gov.au/sites/default/files/media/5773565/operational-search-for-mh370_final_3oct2017.pdf';
const ATSB14 = 'ATSB, MH370 - Definition of Underwater Search Areas, 26 June 2014 (updated 18 Aug 2014), pp.11-14';
const JPC9 = 'JACC press conference, 9 April 2014: http://web.archive.org/web/2014/http://www.jacc.gov.au/media/interviews/2014/april/tr008.aspx';
const MR48 = 'JACC media release, 29 May 2014: http://web.archive.org/web/2014/http://www.jacc.gov.au/media/releases/2014/may/mr048.aspx';
const OUTCOME = 'Not from MH370. The Bluefin-21 side-scan search of about 860 km² around the detections (14 April to 28 May 2014) found no aircraft debris; on 29 May 2014 the ATSB advised that "the area can now be discounted as the final resting place of MH370".';
const TPL_LATER = 'Later tests by Phoenix International found a faulty self-test cable that made the locator\'s own test beacon emit about 33 kHz with similar characteristics (ATSB 2017 p.40). A US Navy official said in May 2014 the pings were likely from another man-made source; the Navy called that comment "speculative and premature".';
const DIG = 'digitised from ATSB 2017 Figure 23 / 25 (lat/lon grid); about ±0.5 km';

const F = [];
const add = (geometry, p) => F.push({ type: 'Feature', geometry, properties: { layer: 'pings-2014', licence, ...p } });
add({ type: 'Point', coordinates: [101.461, -25.975] }, { kind: 'ping', who: 'haixun', method: 'published', what: 'Haixun 01 detection, 4 April 2014 (China)',
  detail: 'A 37.5 kHz pulse once per second for about 15 minutes, heard with a hand-held hydrophone from a rescue boat; depth about 4,500 m. A second, much weaker 90-second detection on 5 April was 2-3 km to the west (sources differ: "3 km west", ATSB 2017; "within just two kilometres", JACC). HMS Echo could not find the signal again on 6 and 8 April.',
  time: 'evening of 4 April (Perth time, about 36 hours before the 6 April press conference); no exact time published', position_basis: 'official text coordinate (ATSB 2017 p.38); a hand-held hydrophone, so approximate in practice',
  note: OUTCOME + ' The ATSB judged these detections unlikely to be MH370: the depth, surface noise and the equipment\'s practical range of about 2,000 m.', source: `${ATSB17}; Xinhua via The Star, 5 April 2014: https://www.thestar.com.my/news/nation/2014/04/05/mh370-search-cnn-quotes-xinhua-frequency-detected` });
const OS = [
  { n: 1, t: '5 April 08:45 UTC (16:45 Perth)', d: 'about 2 h 20 min, while the locator was still descending', line: [[104.0588, -20.9649], [104.0477, -20.9886]] },
  { n: 2, t: '5 April 13:27 UTC (21:27 Perth)', d: 'about 13 min, two distinct pinger returns', at: [104.0050, -21.0721] },
  { n: 3, t: '8 April 08:27 UTC (16:27 Perth)', d: 'about 5 min 32 s', at: [103.9704, -21.1653] },
  { n: 4, t: '8 April 14:17 UTC (22:17 Perth)', d: 'about 7 min', at: [104.1419, -21.1960] },
];
for (const o of OS) add(o.line ? { type: 'LineString', coordinates: o.line } : { type: 'Point', coordinates: o.at }, { kind: o.line ? 'ping-track' : 'ping', who: 'oceanshield', method: 'traced',
  what: `Ocean Shield detection ${o.n}, ${o.t.split(' (')[0]}`, time: o.t, duration: o.d,
  detail: 'US Navy Towed Pinger Locator (TPL-25) towed by ADV Ocean Shield. The Australian analysts found "a very stable, distinct, and clear signal ... at 33.331 kilohertz ... pulsed at a 1.106 second interval" (9 April); detections 2-4 each showed two frequencies, about 33 and 42 kHz. A flight recorder beacon transmits at 37.5 kHz.',
  position_basis: DIG + (o.line ? '; start and end of the detection' : ''), note: OUTCOME + ' ' + TPL_LATER, source: `${JPC9}; ${ATSB17}` });
add({ type: 'LineString', coordinates: [[103.8659, -20.9804], [103.8345, -20.9219], [103.8020, -20.8605]] }, { kind: 'ping-fault', who: 'oceanshield', method: 'traced',
  what: 'Ocean Shield "detection 5", 10 April 2014 (suspected locator fault)', time: '10 April 2014 (time not published)', duration: 'three intermittent detections over about 4 hours',
  detail: 'A 32-35 kHz broadband signal "suspected of originating from a malfunction within the TPL"; not reported at the time (ATSB 2017 p.39, footnote 22). The 2014 ATSB report labels a point here as a sonobuoy detection of different frequency instead; the two reports differ. The RAAF sonobuoy detection of 10 April was assessed on 11 April as not related to a beacon.',
  position_basis: DIG, note: OUTCOME, source: `${ATSB17}; ${ATSB14}, Figure 14` });
// official Bluefin-21 tasking (ATSB 2017): 10 km radius around detection 2 and 3 km around detections 1, 3 and 4
const circle = ([lon, lat], km, n = 96) => { const d = km / 6371.0088, p1 = lat * Math.PI / 180, l1 = lon * Math.PI / 180;
  return Array.from({ length: n + 1 }, (_, i) => { const b = 2 * Math.PI * i / n, p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(b));
    return [+((l1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2))) * 180 / Math.PI).toFixed(4), +(p2 * 180 / Math.PI).toFixed(4)]; }); };
const mid1 = [(104.0588 + 104.0477) / 2, (-20.9649 + -20.9886) / 2];
for (const [c, km, n] of [[OS[1].at, 10, 2], [mid1, 3, 1], [OS[2].at, 3, 3], [OS[3].at, 3, 4]])
  add({ type: 'Polygon', coordinates: [circle(c, km)] }, { kind: 'auv-task', method: 'derived', what: `Bluefin-21 tasking: ${km} km around detection ${n} (tasking, not coverage)`,
    detail: 'The Bluefin-21 (Phoenix International Artemis) AUV was tasked to search 10 km around detection 2 and 3 km around detections 1, 3 and 4, with 120 kHz side-scan sonar (400 m range, 45 m above the seabed), 30 missions at 3,800 to about 5,000 m, 14 April to 28 May 2014. Its actual coverage, about 860 km², is shown in ATSB 2017 Figure 25 (linked, not copied); this circle is the tasking, not the coverage.',
    note: OUTCOME, source: `${ATSB17}, p.41 and Figure 25; ${MR48}` });

fs.writeFileSync(path.join(ROOT, 'layers', 'pings-2014.geojson'), JSON.stringify({ type: 'FeatureCollection', features: F }) + '\n');
console.log('pings-2014:', F.length, 'features');
