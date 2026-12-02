// Airspace boundaries near the flight (owner 2026-12-02): the Kuala Lumpur and Bangkok FIR boundaries and the Thailand Air
// Defense Identification Zone (TADIZ), drawn from the coordinates printed in the official AIPs, plus the airway N571
// waypoints. The land parts follow the Thailand-Malaysia border (Natural Earth 1:10m, public domain); the TADIZ and Bangkok
// FIR parts along Thailand's borders with Myanmar, Laos and Cambodia are far from the flight and are not drawn.
// No radar coverage is drawn: no range for the Thai military radar is published. See sources/airspace.md.
//   node src/airspace.js   -> layers/airspace.geojson   (needs sources/airspace-th-my-border.json)
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const licence = 'Boundaries: coordinates from AIP Thailand (CAAT) and AIP Malaysia (CAAM), official publications cited as sources, no reuse licence stated; land border: Natural Earth (public domain); this layer CC BY 4.0';

// "063014.04N" / "0962927.96E" / "0450N" / "10344E" -> decimal degrees
function dms(s) {
  const m = /^(\d+(?:\.\d+)?)([NSEW])$/.exec(s); if (!m) throw new Error('bad coordinate ' + s);
  const [num, hemi] = [m[1], m[2]], lon = hemi === 'E' || hemi === 'W', deg = lon ? 3 : 2, [int, frac = ''] = num.split('.');
  const d = +int.slice(0, deg), mm = +(int.slice(deg, deg + 2) || 0), ss = +((int.slice(deg + 2) || '0') + (frac ? '.' + frac : ''));
  const v = d + mm / 60 + ss / 3600; return hemi === 'S' || hemi === 'W' ? -v : v;
}
const pt = s => { const m = /^(\d+(?:\.\d+)?[NS])\s*(\d+(?:\.\d+)?[EW])$/.exec(s.trim()); if (!m) throw new Error('bad point ' + s); return [dms(m[2]), dms(m[1])]; };
const pts = list => list.trim().split(/\s+(?=\d+(?:\.\d+)?[NS])/).map(pt);

// The Thailand-Malaysia land border, west coast (Perlis) to east coast (Golok river mouth): Natural Earth 10m boundary lines
const border = JSON.parse(fs.readFileSync(path.join(ROOT, 'sources', 'airspace-th-my-border.json'), 'utf8')).coordinates;
const near = (a, b) => Math.hypot(a[0] - b[0], (a[1] - b[1])) ;
// the border between two printed points: from the border vertex nearest the first to the one nearest the second
function borderBetween(a, b) {
  const ia = border.reduce((bi, p, i) => near(p, a) < near(border[bi], a) ? i : bi, 0), ib = border.reduce((bi, p, i) => near(p, b) < near(border[bi], b) ? i : bi, 0);
  const seg = ia <= ib ? border.slice(ia, ib + 1) : border.slice(ib, ia + 1).reverse();
  return [a, ...seg, b];
}
const r4 = c => c.map(p => p.map(v => +v.toFixed(4)));

// ---- AIP texts, verbatim coordinates ----
// AIP Thailand GEN 3.3 section 8.1 (AIRAC 30 Nov 2023; the text stood from at least 2020 until AMDT 12/25, 27 Nov 2025)
const TADIZ_GULF = pts('113900N1025500E 094830N1014630E 085200N1021300E 082900N1024300E 074930N1030530E 072200N1034230E 072000N1033900E 070300N1030600E 065300N1023400E 065000N1022112E 062748N1020936E 062730N1021000E 061430N1020536E');
// "062524N100000E" is printed with a 6-digit longitude; read as 100 deg 00' 00" E (see sources/airspace.md)
const TADIZ_WEST_START = [100, dms('062524N')];
const TADIZ_ANDAMAN = pts('063200N0995300E 062830N0993912E 063012N0993324E 062854N0993042E 061824N0992730E 061618N0991918E 061800N0990642E 071500N0980000E 094500N0963830E 094035N0972636E 093215N0975620E 093015N0980600E 093520N0981300E 094300N0981610E 094910N0981950E 095400N0982430E 095700N0982730E 095510N0983200E 095610N0983305E');
// AIP Malaysia ENR 2.1, Kuala Lumpur FIR (issue 19 May 2026)
const KL_EAST = pts('064500N 1024000E 0450N 10344E 0340N 10340E 0236N 10445E 0120N 10420E 012000N 1041224E');
const KL_WEST = pts('011300N 1033000E 013900N 1021000E 060000N 0973000E 060000N 0942500E 100000N 0942500E 100000N 0963000E 071500N 0980000E 0630N 09930E');
const KL_BORDER_END = pts('061500N 1021500E 064500N 1024000E');
// AIP Thailand ENR 2.1, Bangkok FIR (AIRAC 26 Nov 2026): the Gulf of Thailand part (its Andaman part is the KL FIR line)
const BKK_GULF = pts('100007N 1021448E 070000N 1030000E 064500N 1024000E 061500N 1021500E');

const SRC_TH_GEN = 'AIP Thailand (CAAT), GEN 3.3 section 8 "Thailand Air Defense Identification Zone (TADIZ)", AIRAC 30 Nov 2023: https://aip.caat.or.th/2023-11-30-AIRAC/html/eAIP/VT-GEN-3.3-en-GB.html';
const SRC_TH_ENR52 = 'AIP Thailand (CAAT), ENR 5.2 section 2 (the TADIZ since AMDT 12/25, 27 Nov 2025): https://aip.caat.or.th/2026-11-26-AIRAC/html/eAIP/VT-ENR-5.2-en-GB.html';
const SRC_TH_FIR = 'AIP Thailand (CAAT), ENR 2.1 Bangkok FIR, AIRAC 26 Nov 2026: https://aip.caat.or.th/2026-11-26-AIRAC/html/eAIP/VT-ENR-2.1-en-GB.html';
const SRC_MY_FIR = 'AIP Malaysia (CAAM), ENR 2.1 Kuala Lumpur FIR, 19 May 2026: https://aip.caam.gov.my/aip/eAIP/2026-05-19/html/eAIP/WM-ENR-2.1-en-MS.html';
const SRC_MY_WP = 'AIP Malaysia (CAAM), ENR 4.4 name-code designators, 19 May 2026: https://aip.caam.gov.my/aip/eAIP/2026-05-19/html/eAIP/WM-ENR-4.4-en-MS.html';
const SRC_BORDER = 'Thailand-Malaysia land border: Natural Earth 1:10m admin-0 boundary lines (public domain), https://www.naturalearthdata.com';

// ---- distances from the flight's radar points to the TADIZ line (Andaman side) ----
const R = 6371.0088, rad = Math.PI / 180;
function distToLineNm(p, line) {   // local equirectangular projection around p; good to well under 1 % at these scales
  const k = Math.cos(p[1] * rad); let best = Infinity;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], ax = (a[0] - p[0]) * k, ay = a[1] - p[1], dx = (b[0] - a[0]) * k, dy = b[1] - a[1];
    const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy) * rad * R / 1.852);
  }
  return best;
}
const EV = JSON.parse(fs.readFileSync(path.join(ROOT, 'sources', 'flight-events.json'), 'utf8')).events;
const at = id => { const e = EV.find(x => x.id === id); return [e.lon, e.lat]; };
const WP = { VAMPI: pt('061056N 0973508E'), MEKAR: pt('063014.04N 0962927.96E'), NILAM: pt('064523.04N 0955835.04E') };
const tadizWest = [TADIZ_WEST_START, ...TADIZ_ANDAMAN];
const checks = [['Pulau Perak (18:02 UTC)', at('E28')], ['VAMPI', WP.VAMPI], ['MEKAR', WP.MEKAR], ['last radar point (18:22 UTC)', at('E32')]]
  .map(([n, p]) => `${n}: ${Math.round(distToLineNm(p, tadizWest))} NM`);

// ---- features ----
const F = [];
const line = (coords, props) => F.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: r4(coords) }, properties: { layer: 'airspace', licence, ...props } });
const tadizNote = `The Thai air defence zone as printed in AIP Thailand before November 2025. Aircraft inside it must file flight plans and stay on their airways; the Royal Thai Air Force intercepts aircraft that stray from them. Shortest distance from MH370's radar track to this line, west of the peninsula: ${checks.join('; ')}. Over the peninsula, at the turn-back near Kota Bharu, the track ran close to the Thai border. No official investigation report says the route was chosen to avoid this zone; that idea comes from independent writers. The Royal Thai Air Force said on 18 March 2014 that its radar saw an unidentified aircraft from 00:28 Thai time (17:28 UTC) heading south-west towards the Strait of Malacca and later turning north over the Andaman Sea, outside Thai airspace, and that it was not reported because it was not a threat.`;
const tadizCav = 'The online AIP archive starts in 2020, so the exact text in force in March 2014 is not verified (likely the same). Only the sea parts and the Thailand-Malaysia border are drawn; the parts along Myanmar, Laos and Cambodia are far from the flight. The zone was redrawn on 27 Nov 2025 much further west into the Andaman Sea; that newer line did not exist in 2014 and is not drawn.';
line(TADIZ_GULF, { kind: 'adiz', what: 'Thailand Air Defense Identification Zone (TADIZ): Gulf of Thailand edge', note: tadizNote, caveats: tadizCav, method: 'published', source: `${SRC_TH_GEN}; later version: ${SRC_TH_ENR52}` });
line(borderBetween(TADIZ_GULF[TADIZ_GULF.length - 1], TADIZ_WEST_START), { kind: 'adiz', what: 'Thailand Air Defense Identification Zone (TADIZ): along the Thailand-Malaysia border', note: tadizNote, caveats: tadizCav, method: 'published', source: `${SRC_TH_GEN}; ${SRC_BORDER}` });
line(tadizWest, { kind: 'adiz', what: 'Thailand Air Defense Identification Zone (TADIZ): Andaman Sea edge', note: tadizNote, caveats: tadizCav, method: 'published', source: `${SRC_TH_GEN}; later version: ${SRC_TH_ENR52}` });
const firNote = 'Flight Information Region: the airspace in which one country\'s air traffic control serves flights. MH370 flew in the Kuala Lumpur FIR until IGARI, where it was to be handed to Ho Chi Minh, and again over the Strait of Malacca and the Andaman Sea up to its last radar point. The Bangkok FIR lies north of the line from the Thai-Malaysian border into the Andaman Sea; it is the same line seen from the Thai side (the two AIPs differ by up to 10 arc-seconds).';
line(KL_WEST, { kind: 'fir', what: 'Kuala Lumpur FIR boundary (west: Jakarta, Chennai, Yangon and Bangkok FIRs beyond)', note: firNote, method: 'published', source: SRC_MY_FIR });
line(borderBetween(KL_WEST[KL_WEST.length - 1], KL_BORDER_END[0]).concat([KL_BORDER_END[1]]), { kind: 'fir', what: 'Kuala Lumpur / Bangkok FIR boundary along the Thailand-Malaysia border', note: firNote, method: 'published', source: `${SRC_MY_FIR}; ${SRC_TH_FIR}; ${SRC_BORDER}` });
line(KL_EAST, { kind: 'fir', what: 'Kuala Lumpur FIR boundary (east: Singapore FIR beyond)', note: firNote, method: 'published', source: SRC_MY_FIR });
line(BKK_GULF, { kind: 'fir', what: 'Bangkok FIR boundary, Gulf of Thailand', note: firNote, method: 'published', source: SRC_TH_FIR });
for (const [name, p] of Object.entries(WP))
  F.push({ type: 'Feature', geometry: { type: 'Point', coordinates: r4([p])[0] }, properties: { layer: 'airspace', kind: 'waypoint', what: `Waypoint ${name} (airway N571)`,
    note: name === 'VAMPI' ? 'The military radar track joined airway N571 here (SIR Figure 1.1B).' : name === 'MEKAR' ? 'The last radar point, 18:22:12 UTC, was about 10 NM past MEKAR on N571 (SIR p.3).' : 'The next waypoint on N571 after MEKAR.',
    method: 'published', source: SRC_MY_WP, licence } });

fs.writeFileSync(path.join(ROOT, 'layers', 'airspace.geojson'), JSON.stringify({ type: 'FeatureCollection', features: F }) + '\n');
console.log('airspace:', F.length, 'features |', checks.join(' | '));
