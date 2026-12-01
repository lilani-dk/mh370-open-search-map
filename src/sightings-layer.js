// Map layer for idea 2 (sources/sightings.md): the 2014 satellite "possible debris" sightings with what the forward drift
// from the 7th arc says about each (sources/sightings.json), the French radar area, and the arc stretch the French
// detections point to.
//   node src/sightings.js && node src/sightings-layer.js -> layers/sightings-2014.geojson
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), R = JSON.parse(fs.readFileSync(path.join(ROOT, 'sources', 'sightings.json')));
const S = JSON.parse(fs.readFileSync(path.join(ROOT, 'sources', 'satellite-sightings-2014.json')));
const licence = 'Sighting positions: as published (sources in each popup); drift test: this project; layer CC BY 4.0';
const res = id => R.tests.find(t => t.id === id);
const verdict = t => t.reachable ? `Debris from the 7th arc can be here at this time only if MH370 ended at about ${Math.abs(t.lat_range[0])}-${Math.abs(t.lat_range[1])}°S (best ${Math.abs(t.best_lat)}°S, ${(t.best_share * 100).toFixed(0)} % of particles from there within ${t.radius_km || 'the area'}${t.radius_km ? ' km' : ''}; weighted mean ${Math.abs(t.weighted_mean_lat)}°S).`
  : 'No particle from anywhere on the 7th arc (20-40°S) reaches this place by this date in our drift model: this was almost certainly not MH370 debris.';
const features = [];
const point = (s, t, extra = {}) => features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [s.lon, s.lat] }, properties: {
  layer: 'sightings-2014', kind: 'sighting', what: t.what, reachable: t.reachable, reasoning: verdict(t), position_basis: s.position_quality,
  outcome: s.outcome, source: (s.sources || []).join(' ; '), method: 'observed', licence, ...extra } });
// Published pictures are linked, not hosted (owner 2026-12-01: third-party copyright): picture_link, picture_label, picture_credit
const GA_PDF = 'https://web.archive.org/web/2018id_/https://www.atsb.gov.au/media/5773373/mh370_satellite-imagery-geoscienceaust-report.pdf';
const XINHUA = 'https://web.archive.org/web/20140322194956/http://news.xinhuanet.com/english/china/2014-03/22/c_133206426.htm';
// Australia 16 Mar 2014: two objects at the positions printed on the AGO/Defence sheets (corrected 2026-12-01)
const au = S.find(s => s.id === 'AU-DG-2014-03-16'), auT = res('AU-DG-2014-03-16');
for (const o of au.objects_detail) point({ ...au, lon: o.lon, lat: o.lat }, { ...auT, what: `Australia (DigitalGlobe), 16 Mar 2014 0416Z: object ${o.object} of 2, ${o.size.replace('Approx ', '~').replace('m', ' m')} (printed position ${o.printed})` }, {
  position_basis: `published exact (AGO/Defence sheet ${o.sheet}, released by AMSA 20 Mar 2014)`,
  picture_link: o.sheet_url, picture_label: `See the picture: AMSA/Defence sheet, object ${o.object}`,
  picture_credit: `Australian Government Department of Defence sheet ${o.sheet}, imagery © DigitalGlobe, via AMSA (archived)` });
point(S.find(s => s.id === 'CN-GF1-2014-03-18'), res('CN-GF1-2014-03-18'), {
  picture_link: XINHUA, picture_label: 'See the picture: Xinhua, 22 Mar 2014',
  picture_credit: 'Photo source: Xinhua / SASTIND (Gaofen-1, 18 Mar 2014), via Xinhua (archived)' });
// Pléiades objects (Geoscience Australia 2017, exact positions): probable ones bigger
const phr = res('FR-PHR-probable'), phrAll = res('FR-PHR-all');
for (const s of S.filter(s => s.id.startsWith('FR-PHR'))) for (const o of s.objects_detail) features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [o.lon, o.lat] }, properties: {
  layer: 'sightings-2014', kind: o.origin_rating === 5 ? 'sighting' : 'sighting-minor', reachable: true,
  what: `Pléiades 23 Mar 2014, ${o.image} object ${o.point}: ${o.origin_rating === 5 ? 'probably man-made' : o.origin_rating === 4 ? 'possibly man-made' : 'probably natural or unknown'} (${o.area_m2} m²)`,
  reasoning: o.origin_rating === 5 ? verdict(phr) : verdict(phrAll), position_basis: 'published exact (Geoscience Australia 2017, Tables 1-4)', method: 'observed',
  source: 'Minchin et al., MH370 - Geoscience Australia satellite imagery analysis (ATSB, Aug 2017): ' + GA_PDF, licence,
  picture_link: `${GA_PDF}#page=${o.ga_pdf_page}`, picture_label: `See the satellite picture: GA report, Figure ${o.ga_figure}, p. ${o.ga_printed_page}`,
  picture_credit: '© CNES (French Military Intelligence Service), via Geoscience Australia Record 2017/13' } });
// French radar area (approximate box)
const rad = res('FR-RADAR-2014-03-21');
features.push({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [[[90, -35.5], [92, -35.5], [92, -34], [90, -34], [90, -35.5]]] }, properties: {
  layer: 'sightings-2014', kind: 'sighting-area', what: rad.what, reachable: true, reasoning: verdict(rad) + ' The area is only a published box, so this is coarse.',
  outcome: 'ATSB: the French radar and optical detections of 20-23 March near the 7th arc were "never searched by air" (The Operational Search for MH370, 2017, pp.23-24).',
  position_basis: 'published approximate', method: 'observed', source: (S.find(s => s.id === 'FR-RADAR-2014-03-21').sources || []).join(' ; '), licence } });
// the arc stretch the French detections point to
const arc = JSON.parse(fs.readFileSync(path.join(ROOT, 'layers', 'arc7.geojson'))).features.find(f => f.properties.layer === 'arc7-atsb-reference').geometry.coordinates;
const [n, s] = phr.lat_range, seg = arc.filter(([, y]) => y <= n && y >= s);
features.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: seg }, properties: {
  layer: 'sightings-2014', kind: 'arc-range', what: `Where the French detections point: 7th arc ${Math.abs(n)}-${Math.abs(s)}°S`,
  reasoning: `If the Pléiades objects of 23 March (and the French radar detections of ~21 March) were MH370 debris, our forward drift says the aircraft ended between ${Math.abs(n)} and ${Math.abs(s)}°S on the arc, most likely near ${Math.abs(phr.weighted_mean_lat)}°S. Stable for search radii of 25-100 km and windage of 0.5-2.5 %. CSIRO's 2017 analysis of the same images gave 35.6°S 92.8°E. None of the objects was ever identified.`,
  method: 'derived', source: 'src/sightings.js; data: Geoscience Australia 2017; drift: src/surface-drift.js', licence } });
fs.writeFileSync(path.join(ROOT, 'layers', 'sightings-2014.geojson'), JSON.stringify({ type: 'FeatureCollection', features }) + '\n');
console.log(features.length, 'features');
