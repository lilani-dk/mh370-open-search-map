// "Where it might be": the published end-point estimates and the debris finds, from sources/likely-estimates.json (see
// sources/likely-estimates-notes.md for what is solid and what is approximate).
//   node src/likely.js  -> layers/estimates-official.geojson, estimates-independent.geojson, estimates-disputed.geojson,
//                          debris.geojson
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'layers');
const SRC = JSON.parse(fs.readFileSync(path.join(ROOT, 'sources', 'likely-estimates.json'), 'utf8'));
const rad = Math.PI / 180, NM = 1.852, licence = 'CC BY 4.0';
const arc = JSON.parse(fs.readFileSync(path.join(OUT, 'arc7.geojson'))).features.find(f => f.properties.layer === 'arc7-atsb-reference').geometry.coordinates;
const dest = ([lon, lat], brg, km) => { const d = km / 6371.0088, b = brg * rad, p1 = lat * rad, l1 = lon * rad;
  const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(b));
  return [+((l1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2))) / rad).toFixed(4), +(p2 / rad).toFixed(4)]; };
const bearing = ([lo1, la1], [lo2, la2]) => { const p1 = la1 * rad, p2 = la2 * rad, dl = (lo2 - lo1) * rad; return Math.atan2(Math.sin(dl) * Math.cos(p2), Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl)) / rad; };
const arcPart = ([s, n]) => arc.filter(([, la]) => la >= s - 1e-6 && la <= n + 1e-6);
const band = (range, nm) => { const ref = arcPart(range), e = [], w = [];
  for (let i = 0; i < ref.length; i++) { const b = bearing(ref[Math.max(0, i - 1)], ref[Math.min(ref.length - 1, i + 1)]); e.push(dest(ref[i], b + 90, nm * NM)); w.push(dest(ref[i], b - 90, nm * NM)); }
  return [[...w.reverse(), ...e, w[0]].reverse()]; };
// ellipse with semi-axes (km) along and across the arc, centred on a point
const ellipse = ([lon, lat], alongKm, acrossKm) => {
  const near = arc.reduce((b, p) => Math.hypot(p[0] - lon, p[1] - lat) < Math.hypot(b[0] - lon, b[1] - lat) ? p : b);
  const i = arc.indexOf(near), brg = bearing(arc[Math.max(0, i - 1)], arc[Math.min(arc.length - 1, i + 1)]), ring = [];
  for (let t = 0; t <= 360; t += 6) { const a = alongKm * Math.cos(t * rad), c = acrossKm * Math.sin(t * rad); ring.push(dest([lon, lat], brg + Math.atan2(c, a) / rad, Math.hypot(a, c))); }
  return [ring];
};
const TIER = { // which layer each estimate goes to, and how it is drawn
  'atsb-2014-oct-arc-range': 'official', 'atsb-dstg-2015-indicative': 'official', 'atsb-fpr-2016-new-area': 'official', 'csiro-2016-near-35s': 'official',
  'csiro-2017-part3-best': 'official', 'csiro-2017-part3-west-a': 'official', 'csiro-2017-part3-west-b': 'official', 'inmarsat-2015-example-path': 'official',
  'ulich-2020-lep': 'independent', 'blelly-marchand-2023': 'independent',
  'godfrey-2021-wspr': 'disputed', 'godfrey-2023-wspr': 'disputed', 'lyne-2024-penang-longitude': 'disputed', 'kristensen-2018-christmas-island': 'disputed', 'nesterov-2018-drift': 'independent', 'hardy-2015-refined': 'independent', 'lyne-2024-cloud-trail': 'disputed' };
const WSPR_TEST = 'My pre-registered blind test of WSPR aircraft detection (github.com/lilani-dk/wspr-aircraft-blind-test, 2026) found no signal: AUC 0.5011 over 2.06 million Boeing 777 crossings, 0.4915 in a follow-up on the stations that were on the air on the MH370 nights, and 0.4925 on QTR901, the flight the authors published as proof (real ADS-B track, their own measure), against 0.57-0.60 claimed. Not supported. Weighted zero in the residual model.';
const out = { official: [], independent: [], disputed: [] };
for (const e of SRC.estimates) {
  const tier = TIER[e.id]; if (!tier) throw new Error('no tier for ' + e.id);
  const props = { layer: 'estimates-' + tier, id: e.id, what: e.name, by: e.by, year: e.year, tier, uncertainty: e.uncertainty, basis: e.basis,
    confidence: e.confidence, notes: e.notes, source: e.source, page: e.page, licence };
  if (/wspr/.test(e.id)) props.notes = (props.notes ? props.notes + ' ' : '') + WSPR_TEST;
  if (e.type === 'point') {
    out[tier].push({ type: 'Feature', geometry: { type: 'Point', coordinates: [e.lon, e.lat] }, properties: { ...props, kind: 'estimate', method: e.method === 'published' ? 'published' : 'approximate' } });
    if (e.id === 'ulich-2020-lep')   // their stated 1-sigma: 19.2 NM along the arc, 16.3 NM across it
      out[tier].push({ type: 'Feature', geometry: { type: 'Polygon', coordinates: ellipse([e.lon, e.lat], 19.2 * NM, 16.3 * NM) }, properties: { ...props, kind: 'estimate-zone', method: 'derived', what: e.name + ': 1-sigma ellipse (19.2 NM along, 16.3 NM across the arc)' } });
  } else if (e.type === 'lat_range') {
    if (e.id === 'atsb-fpr-2016-new-area') {   // the FPR gives the width too (within ~25 NM); its ~25,000 km2 is what was NOT yet searched
      out[tier].push({ type: 'Feature', geometry: { type: 'Polygon', coordinates: band(e.lat_range, 25) }, properties: { ...props, kind: 'estimate-zone', method: 'derived',
        what: e.name + ` (${-e.lat_range[1]}-${-e.lat_range[0]} S, 25 NM either side of the arc, minus the 2014-17 coverage)` }, minusCoverage: true });
    } else {                                   // latitudes only: drawn as the stretch of the 7th arc
      out[tier].push({ type: 'Feature', geometry: { type: 'LineString', coordinates: arcPart(e.lat_range) }, properties: { ...props, kind: 'arc-range', method: 'derived',
        what: e.name + ` (${-e.lat_range[1]}-${-e.lat_range[0]} S along the 7th arc)` } });
    }
  } else if (e.type === 'lines') {         // claimed lines (e.g. digitised from an author's figures), each its own feature
    for (const l of e.lines) out[tier].push({ type: 'Feature', geometry: { type: 'LineString', coordinates: l.coords }, properties: { ...props, kind: 'claim-line', line: l.line, method: e.method === 'traced' ? 'traced' : 'approximate', what: l.what } });
  } else throw new Error('type ' + e.type);
}
// photos (src/debris-images.js): hosted only when freely licensed (image, image_full, image_credit), else a link to the
// archived source page (picture_link, picture_label, picture_credit)
const PIC = JSON.parse(fs.readFileSync(path.join(ROOT, 'sources', 'debris-images.json'), 'utf8')).items;
const pic = id => { const x = PIC[id]; if (!x) return {};
  return x.hosted ? { image: x.image, image_full: x.image_full, image_credit: x.image_credit } : { picture_link: x.picture_link, picture_label: x.picture_label, picture_credit: x.picture_credit }; };
const debris = SRC.debris.filter(d => d.lat != null).map(d => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [d.lon, d.lat] }, properties: {
  layer: 'debris', kind: 'debris', what: `Debris: ${d.item}`, item: d.item, found: d.found, place: `${d.place}, ${d.country}`, classification: d.classification,
  class: /^Confirmed/.test(d.classification) ? 'confirmed' : /^Almost/.test(d.classification) ? 'almost' : /^Highly/.test(d.classification) ? 'highly' : 'likely',
  method: 'approximate', ...pic(d.id), uncertainty_km: d.uncertainty_km, position_basis: d.position_basis, position_sources: d.position_sources, notes: d.notes, source: d.source, page: d.page, licence } }));
// the other examined or reported pieces (sources/debris-other.json): officially not identifiable, ruled out, or claimed but
// never assessed. Drawn small and hollow, and never used by the drift fit
const OTHER = JSON.parse(fs.readFileSync(path.join(ROOT, 'sources', 'debris-other.json'), 'utf8')).items;
// the earliest date a rough find date allows ("2016/2017" -> 2016-01-01, "2016-10" -> 2016-10-01), for the time slider
const foundFrom = f => { const m = /(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/.exec(f || ''); return m ? `${m[1]}-${m[2] || '01'}-${m[3] || '01'}` : null; };
const otherClass = d => d.status === 'ruled out' ? 'ruled out' : d.status === 'officially assessed' ? 'not identifiable' : 'claimed, not assessed';
for (const d of OTHER) if (d.lat != null) debris.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [d.lon, d.lat] }, properties: {
  layer: 'debris', kind: 'debris-other', class: otherClass(d), what: `${otherClass(d) === 'ruled out' ? 'Ruled out' : otherClass(d) === 'not identifiable' ? 'Not identifiable' : 'Claimed'}: ${d.item}${d.official_item ? ` (item ${d.official_item})` : ''}`,
  found: d.found, found_from: foundFrom(d.found), place: `${d.place}, ${d.country}`, classification: d.classification + (d.classified_by ? ` (${d.classified_by})` : ''), method: 'approximate',
  position_basis: d.position_basis, notes: d.notes, source: d.sources.map(s => s.title + (s.page && s.page !== 'web' ? ', ' + s.page : '')).join('; '), licence } });
// a rough position (uncertainty_km) also gets a circle showing how far off it may be
for (const d of SRC.debris) if (d.lat != null && d.uncertainty_km) {
  const ring = [];
  for (let k = 0; k <= 64; k++) { const b = 2 * Math.PI * k / 64;
    ring.push([+(d.lon + d.uncertainty_km / (111.2 * Math.cos(d.lat * Math.PI / 180)) * Math.sin(b)).toFixed(4), +(d.lat + d.uncertainty_km / 111.2 * Math.cos(b)).toFixed(4)]); }
  debris.unshift({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [ring] }, properties: { layer: 'debris', kind: 'debris-uncertainty',
    what: `Rough position (within ~${d.uncertainty_km} km): ${d.item}`, place: `${d.place}, ${d.country}`, method: 'approximate',
    position_basis: d.position_basis, position_sources: d.position_sources, source: d.source, licence } });
}
const missing = SRC.debris.filter(d => d.lat == null).map(d => `${d.id} ${d.item} (${d.place})`);
(async () => {
const { difference } = await import('@turf/difference'), { area } = await import('@turf/area');
const cov = JSON.parse(fs.readFileSync(path.join(OUT, 'atsb-2014-2017-all-coverage.geojson'))).features[0];
for (const f of Object.values(out).flat()) if (f.minusCoverage) {
  delete f.minusCoverage; const full = Math.round(area(f) / 1e6), d = difference({ type: 'FeatureCollection', features: [f, cov] });
  f.geometry = d.geometry; f.properties.area_km2 = Math.round(area(f) / 1e6);
  console.log(`FPR area: band ${full.toLocaleString('en')} km2, minus 2014-17 coverage ${f.properties.area_km2.toLocaleString('en')} km2 (FPR p.23: approximately 25,000 km2)`);
}
for (const [k, f] of Object.entries(out)) fs.writeFileSync(path.join(OUT, `estimates-${k}.geojson`), JSON.stringify({ type: 'FeatureCollection', features: f }) + '\n');
fs.writeFileSync(path.join(OUT, 'debris.geojson'), JSON.stringify({ type: 'FeatureCollection', features: debris }) + '\n');
console.log(Object.entries(out).map(([k, f]) => `${k}: ${f.length}`).join(', '), `| debris: ${debris.filter(f => f.geometry.type === 'Point').length} placed, ${missing.length} without a findable place: ${missing.join('; ')}`);
})().catch(e => { console.error(e); process.exit(1); });
