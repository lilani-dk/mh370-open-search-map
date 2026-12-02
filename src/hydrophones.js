// Underwater listening stations around the Indian Ocean on 8 March 2014, and what each heard (owner 2026-12-02). The Perth
// Canyon loggers and the Kadri 2024 candidate are in the "Underwater sound" layer (src/hydro-layer.js) and not repeated.
// See sources/hydrophones.md.
//   node src/hydrophones.js   -> layers/hydrophones-2014.geojson
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const licence = 'Station positions: CTBTO IMS metadata via EarthScope, IMOS (CC BY 4.0), Leroy et al. 2016 (CC BY 4.0); findings: ATSB 2017 (CC BY 3.0 AU) and the reports it reproduces; this layer CC BY 4.0';
const ATSB = 'ATSB, The Operational Search for MH370, 3 Oct 2017, pp.114-116 and Appendices H (Curtin CMST report 2014-30, 23 June 2014), I (Curtin, 4 Sept 2014) and J (Los Alamos LA-UR-14-24972, 3 July 2014): https://www.atsb.gov.au/sites/default/files/media/5773565/operational-search-for-mh370_final_3oct2017.pdf';
const FDSN = 'CTBTO IMS station metadata via EarthScope FDSN (network IM): https://service.earthscope.org/fdsnws/station/1/query?net=IM&sta=H01*,H08*&level=channel&format=text&starttime=2014-03-07&endtime=2014-03-09';
const LEROY = 'Leroy et al. 2016, PLoS ONE 11(11): e0163587, Table 1 (nominal site positions): https://pmc.ncbi.nlm.nih.gov/articles/PMC5102468/';
const ROYER = 'Popular Mechanics (J. Wise), 16 July 2026: https://www.yahoo.com/news/science/articles/clue-night-mh370-vanished-may-120000463.html';
const VERDICT = 'The ATSB (2017): hydroacoustic analysis "did not contribute any useful new information to the search."';

// status: 'heard' (recorded a candidate event), 'nothing' (operating, nothing useful), 'off' (not working / no data)
const S = [
  { name: 'HA01 Cape Leeuwin (CTBTO), three hydrophones', lon: 114.1539, lat: -34.892899, status: 'heard', op: 'CTBTO International Monitoring System', depth: 'about 1,050 m (1,046-1,063 m)', basis: 'exact (published station metadata; H01W1 shown, H01W2/W3 within 2 km)',
    found: 'Curtin (2014): an arrival at 01:34:50 UTC ±3 s from bearing 301.6°; with the Perth Canyon logger the most probable source was 5.93°S 77.22°E at about 00:39 UTC, "compatible with the timing of the last satellite handshake ... but incompatible with the satellite to aircraft range" (ATSB); most likely unrelated to MH370. Los Alamos (2014): a weak possible arrival near 00:52 UTC from bearing 246.9°, "rather inconclusive but may point to a more southerly impact location". Kadri (2024) flagged a signal at 00:54:30 UTC from bearing 306.18° (in the "Underwater sound" layer).',
    source: `${FDSN}; ${ATSB}` },
  { name: 'HA08 South, Diego Garcia (CTBTO), three hydrophones', lon: 72.474403, lat: -7.6453, status: 'nothing', op: 'CTBTO International Monitoring System', depth: 'about 1,350-1,410 m', basis: 'exact (published station metadata; H08S1 shown)',
    found: 'Operating, but seismic-survey airgun signals "completely obscure any possible applicable arrival" (Los Alamos); Curtin found no MH370 event there. A University of Washington analysis combining HA08S with HA01 (July 2014) placed a low-frequency event about 400 km north-west of Curtin\'s fix; that report is not public.',
    source: `${FDSN}; ${ATSB}` },
  { name: 'HA08 North, Diego Garcia (CTBTO)', lon: 71.014297, lat: -6.3421, status: 'off', op: 'CTBTO International Monitoring System', depth: 'about 1,180-1,250 m', basis: 'exact (published station metadata; H08N1 shown)',
    found: 'Not working: Curtin wrote that "HA08S and HA01 were the only operational CTBTO hydroacoustic stations in the Indian ocean at the time". The CTBTO reported a cable failure in March 2014; the station was repaired in June 2026.',
    source: `${FDSN}; ${ATSB}; CTBTO news (2026): https://www.ctbto.org/news-and-events/news/ha08-north-repaired-full-hydroacoustic-coverage-achieved-first-ims` },
  { name: 'IMOS Kimberley sea-noise logger (PAKIM; the "Scott Reef" recorder)', lon: 121.251, lat: -15.4834, status: 'heard', op: 'IMOS / Curtin University CMST', depth: 'about 216 m', basis: 'exact (report: 15°29.002\'S 121°15.060\'E; IMOS deployment 3250)',
    found: 'Recording 5 minutes in every 15. A low-frequency arrival at 01:32:49 UTC matched the HA01 and Perth Canyon event; the three together gave a source near 2.11°N 69.31°E on the Carlsberg Ridge at 00:25:13 UTC, "likely that the event is of geological origin". The ATSB adopted that view.',
    source: `${ATSB} (Appendix I); IMOS/AODN: https://data.gov.au/data/dataset/07523610-ea3d-4227-a406-e2460e2161a7` },
  { name: 'IMOS Pilbara sea-noise logger (PAPIL, west of Dampier)', lon: 115 + 54.92 / 60, lat: -(19 + 23.06 / 60), status: 'off', op: 'IMOS / Curtin University CMST', depth: 'not stated', basis: 'exact position as published (Curtin report); status uncertain',
    found: 'Listed by Curtin as deployed and due for recovery in August 2014; no result from it was published, and no 2013-14 deployment appears in the IMOS catalogue. Status uncertain.',
    source: `${ATSB} (Appendix H section 7)` },
  ...[['MAD', -26.0833, 58.1333, 'nothing'], ['NEAMS', -31.5833, 83.2333, 'off'], ['SWAMS', -42.9583, 74.5833, 'nothing'], ['SSEIR', -33.5, 70.8667, 'nothing'], ['NCRO', -41.2333, 52.9833, 'nothing'], ['WKER', -46.5667, 60.5167, 'nothing']]
    .map(([site, lat, lon, status]) => ({ name: `OHASISBIO ${site} (French hydrophone network)`, lon, lat, status, op: 'CNRS / Université de Brest (J.-Y. Royer)', depth: 'in the SOFAR channel, 500-1,300 m', basis: 'approximate (nominal site position; 2014 mooring positions not published)' + (site === 'SWAMS' ? '; centre of the SWAMS triad' : '') + (['NCRO', 'WKER'].includes(site) ? '; whether this site recorded in March 2014 is uncertain' : ''),
      found: site === 'NEAMS' ? 'The site nearest the 7th arc. Deployed February 2014, but the hydrophone was lost during recovery: no data.' : 'Royer "tentatively identified five acoustic events" early on 8 March 2014 across the network, two already known from the CTBTO data, and sent an unpublished analysis to French and Australian officials in 2016: "It didn\'t bring any new information relative to the CTBTO data."',
      source: `${LEROY}; ${ROYER}` })),
];
const SAY = { heard: 'Recorded a candidate event (judged not MH370)', nothing: 'Operating; nothing useful for MH370', off: 'Not working or no data' };
const F = S.map(s => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [+s.lon.toFixed(4), +s.lat.toFixed(4)] }, properties: {
  layer: 'hydrophones-2014', kind: 'hydrophone', status: s.status, method: /^exact/.test(s.basis) ? 'published' : 'approximate', what: s.name, result: SAY[s.status],
  operator: s.op, depth: s.depth, note: s.found + ' ' + VERDICT, position_basis: s.basis, source: s.source, licence } }));
// the two published source fixes of the 01:3x UTC event (Curtin), both judged not MH370
F.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [77.22, -5.93] }, properties: { layer: 'hydrophones-2014', kind: 'hydro-fix', method: 'published',
  what: 'Curtin 2014: most probable source of the HA01 + Perth Canyon event', note: 'About 00:39 UTC, 4,962 km from HA01 on bearing 301.6°; uncertainty boxes run from about 16.8°N 53.3°E to 19.5°S 92.0°E. Far from the 7th arc; most likely unrelated to MH370. ' + VERDICT, source: ATSB + ' (Appendix H)', licence } });
F.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [69.31, 2.11] }, properties: { layer: 'hydrophones-2014', kind: 'hydro-fix', method: 'published',
  what: 'Curtin 2014: the same event with the Kimberley logger added (Carlsberg Ridge)', note: 'Least-squares fix 2.11°N 69.31°E (s.d. 0.67° / 0.96°) at 00:25:13 UTC, on the Carlsberg Ridge: "likely that the event is of geological origin". ' + VERDICT, source: ATSB + ' (Appendix I)', licence } });
fs.writeFileSync(path.join(ROOT, 'layers', 'hydrophones-2014.geojson'), JSON.stringify({ type: 'FeatureCollection', features: F }) + '\n');
console.log('hydrophones:', S.length, 'stations + 2 fixes');
