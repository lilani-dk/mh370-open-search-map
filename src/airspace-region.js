// The wider airspace around the MH370 route and the 7th arc (owner 2026-12-03: "add them all"): the Flight Information
// Regions of Ho Chi Minh, Singapore, Jakarta, Yangon, Chennai, Kolkata, Colombo and Melbourne, India's air defence zones
// over the Bay of Bengal, the peninsula and the Andaman and Nicobar Islands, and the airways around the route. The
// coordinates are parsed from the printed AIP text kept in sources/airspace-region.json, not from any re-typed list.
// Stretches the AIPs describe in words (along a coast, a border or an arc) are left out, so the lines have gaps there.
// The Kuala Lumpur and Bangkok FIRs and the Thai ADIZ are in layers/airspace.geojson (src/airspace.js).
//   node src/airspace-region.js   -> layers/airspace-region.geojson
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const SRC = JSON.parse(fs.readFileSync(path.join(ROOT, 'sources', 'airspace-region.json'), 'utf8'));
const licence = 'Boundaries and routes: coordinates as printed in the official AIPs and instruments cited per feature (no reuse licence stated); this layer CC BY 4.0';
const SOUTH_EDGE = -60;   // a line to the South Pole is drawn down its meridian to here

// printed text -> runs of [lon, lat]; a new run starts wherever the text between two points describes a stretch in words
function parse(text) {
  const t = text.replace(/Equator/g, '000000N')
    .replace(/\b(\d{2}) (\d{2}) (\d{2}(?:\.\d+)?)([NS])/g, '$1$2$3$4').replace(/\b(\d{3}) (\d{2}) (\d{2}(?:\.\d+)?)([EW])/g, '$1$2$3$4');
  const re = /(\d{4}|\d{6})(?:\.\d+)?([NS])\s*(\d{5}|\d{7})(?:\.\d+)?([EW])?/g, runs = [[]];
  let m, lastEnd = -1;
  const val = (s, deg) => { const d = +s.slice(0, deg), mm = +s.slice(deg, deg + 2), ss = s.length > deg + 2 ? +s.slice(deg + 2, deg + 4) : 0; return d + mm / 60 + ss / 3600; };
  while ((m = re.exec(t))) {
    if (lastEnd >= 0 && /along|arc|coast|border|boundary/i.test(t.slice(lastEnd, m.index))) runs.push([]);
    const lat = val(m[1], 2) * (m[2] === 'S' ? -1 : 1), lon = val(m[3], 3) * (m[4] === 'W' ? -1 : 1);
    runs.at(-1).push([+lon.toFixed(5), +lat.toFixed(5)]); lastEnd = m.index + m[0].length;
  }
  return runs;
}
// split runs into drawable segments: drop the Jakarta FIR's Riau/Natuna stretch (realigned in 2024), send polar legs down a meridian
const riau = ([x, y]) => y > -1 && y < 5.5 && x >= 102.2 && x <= 110;
function lines(runs, id) {
  const out = [];
  for (const run of runs) { let cur = [];
    for (let i = 0; i < run.length; i++) { const p = run[i], q = run[i + 1];
      if (Math.abs(p[1]) > 89.9) { if (cur.length > 1) out.push(cur); cur = []; continue; }
      cur.push(p);
      if (!q) continue;
      if (Math.abs(q[1]) > 89.9) { out.push(cur.length > 1 ? cur : []); out.push([p, [p[0], SOUTH_EDGE]]); cur = []; continue; }
      if (Math.abs(run[i - 1]?.[1]) > 89.9) { out.push([[p[0], SOUTH_EDGE], p]); }
      if (id === 'WIIF' && riau(p) && riau(q)) { if (cur.length > 1) out.push(cur); cur = []; }
    }
    if (cur.length > 1) out.push(cur);
  }
  return out.filter(l => l.length > 1);
}
const features = [];
for (const f of SRC.firs) {
  const segs = lines(parse(f.boundary_text), f.id);
  features.push({ type: 'Feature', geometry: { type: 'MultiLineString', coordinates: segs }, properties: { layer: 'airspace-region', kind: 'fir',
    what: `${f.name.replace(/ \(.*$/, '')} boundary (${f.id})`, edition: f.edition_or_date, method: 'published',
    note: 'Flight Information Region: the airspace whose air traffic control and alerting service one country provides. Stretches the AIP describes in words (along a coast, a border or an arc) are not drawn' + (f.id === 'WIIF' ? '. The Riau/Natuna stretch, realigned in 2024, is left out: the Singapore FIR line shows the boundary as it was in 2014' : ''),
    source: `${f.source_title}, ${f.section || ''}`.replace(/, $/, '') + ' (' + f.source_url + ')', licence } });
}
for (const a of SRC.adiz) {
  const segs = lines(parse(a.boundary_text), a.id);
  features.push({ type: 'Feature', geometry: { type: 'MultiLineString', coordinates: segs }, properties: { layer: 'airspace-region', kind: 'adiz',
    what: `${a.name.replace(/^India - /, 'India: ')} (air defence identification zone)`, edition: a.edition_or_date, method: 'published',
    note: 'Aircraft entering must be identified to the military. This is the 2023 edition; no 2014 edition was found', source: `${a.source_title}, ${a.section || ''}`.replace(/, $/, '') + ' (' + a.source_url + ')', licence } });
}
for (const w of SRC.airways) {
  const pts = w.waypoints.filter(p => p.lon != null), coords = pts.map(p => [+p.lon.toFixed(5), +p.lat.toFixed(5)]);
  if (coords.length < 2) continue;
  features.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: coords }, properties: { layer: 'airspace-region', kind: 'airway',
    what: `Airway ${w.id}: ${pts.map(p => p.name).join(' - ')}`, edition: w.edition_or_date, method: 'published', source: w.source_title + ' (' + w.source_url + ')', licence } });
}
fs.writeFileSync(path.join(ROOT, 'layers', 'airspace-region.geojson'), JSON.stringify({ type: 'FeatureCollection', features }) + '\n');
for (const f of features) console.log(f.properties.kind.padEnd(7), f.properties.what.slice(0, 60).padEnd(60), f.geometry.type === 'LineString' ? f.geometry.coordinates.length + ' pts' : f.geometry.coordinates.map(l => l.length).join('+'));
