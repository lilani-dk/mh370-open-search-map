// Undersea feature names (Map aids, owner 2026-12-07): the official names of the IHO-IOC GEBCO Gazetteer of Undersea
// Feature Names (approved by the GEBCO Sub-Committee on Undersea Feature Names, SCUFN), from its database at NOAA NCEI
// (https://www.ngdc.noaa.gov/gazetteer/, export API /api/v1/feature-export, JSON, 200 a page). The raw export is saved in
// data/gazetteer/ (a dated copy; rerun with --fetch to download again). Approved names inside the map's region
// (index.html REGION: 70°S-62°N, 110°W-280°E) go to layers/undersea-features.geojson: a point for each name (the
// gazetteer's own label point) and the feature's outline or line where the gazetteer has one (from the mid copy on,
// "web_from", src/build-web.js). Nothing is added or renamed; the naming history stays in the raw export.
// GEBCO asks for the citation "IHO-IOC GEBCO Gazetteer of Undersea Feature Names, www.gebco.net" when the data are
// reproduced (www.gebco.net/data-products/undersea-feature-names).
//   node src/undersea-names.js [--fetch]
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), D = path.join(ROOT, 'data', 'gazetteer'), OUT = path.join(ROOT, 'layers', 'undersea-features.geojson');
const API = 'https://www.ngdc.noaa.gov/gazetteer/api/v1/feature-export?format=json&approvalState=APPROVED&itemsPerPage=200&page=';
const REGION = { south: -70, north: 62, west: -110, east: 280 };
const CITE = 'IHO-IOC GEBCO Gazetteer of Undersea Feature Names, www.gebco.net';
// the map's longitudes run from 110°W to 280°E: west of 100°W a place is drawn one turn east (the Pacific east of 180°)
const lonIn = x => x < -100 ? x + 360 : x;

(async () => {
  fs.mkdirSync(D, { recursive: true });
  let raw = fs.readdirSync(D).filter(f => /^gazetteer-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().pop();
  if (!raw || process.argv.includes('--fetch')) {
    const items = []; let page = 1, pages = 1;
    do { const r = await fetch(API + page); if (!r.ok) throw new Error('page ' + page + ': HTTP ' + r.status);
      const j = await r.json(); pages = j.totalPages; items.push(...j.items); console.log('page', page, '/', pages, items.length); } while (++page <= pages);
    raw = `gazetteer-${new Date().toISOString().slice(0, 10)}.json`;
    fs.writeFileSync(path.join(D, raw), JSON.stringify({ source: API + '<page>', fetched: new Date().toISOString(), totalItems: items.length, items }) + '\n');
  }
  const src = JSON.parse(fs.readFileSync(path.join(D, raw), 'utf8')), fetched = src.fetched.slice(0, 10);
  // WKT (the gazetteer's geometries): POINT, LINESTRING, POLYGON, their MULTI forms and GEOMETRYCOLLECTION; a small
  // recursive reader, giving a list of GeoJSON geometries (a collection gives its members)
  const wkt = w => { let i = 0; const ws = () => { while (/\s/.test(w[i])) i++; };
    const word = () => { ws(); const m = /^[A-Z]+/i.exec(w.slice(i)); i += m ? m[0].length : 0; return m ? m[0].toUpperCase() : ''; };
    const nest = () => { ws(); if (w[i] !== '(') { const m = /^[^,()]+/.exec(w.slice(i)); i += m[0].length; const [x, y] = m[0].trim().split(/\s+/).map(Number); return [+lonIn(x).toFixed(5), +y.toFixed(5)]; }
      i++; const out = []; for (;;) { out.push(nest()); ws(); if (w[i] === ',') { i++; continue; } i++; return out; } };
    const geom = () => { const k = word(); ws(); if (w.slice(i, i + 5).toUpperCase() === 'EMPTY') { i += 5; return []; }
      if (k === 'GEOMETRYCOLLECTION') { i++; const out = []; for (;;) { out.push(...geom()); ws(); if (w[i] === ',') { i++; continue; } i++; return out; } }
      const c = nest(), T = { POINT: 'Point', LINESTRING: 'LineString', POLYGON: 'Polygon', MULTIPOINT: 'MultiPoint', MULTILINESTRING: 'MultiLineString', MULTIPOLYGON: 'MultiPolygon' }[k];
      if (!T) return []; return [{ type: T, coordinates: k === 'POINT' ? c[0] : k === 'MULTIPOINT' ? c.map(q => Array.isArray(q[0]) ? q[0] : q) : c }]; };
    return geom(); };
  // a polygon or line that crosses 100°W (lonIn() moves part of it) is kept together on the side of its label point
  const unsplit = (g, lx) => { const fix = c => typeof c[0] === 'number' ? [c[0] - lx > 180 ? c[0] - 360 : lx - c[0] > 180 ? c[0] + 360 : c[0], c[1]] : c.map(fix);
    return { ...g, coordinates: fix(g.coordinates) }; };
  const features = [], terms = {};
  for (const it of src.items) {
    const lat = it.singlePointLatitude, lon0 = it.singlePointLongitude;
    if (lat == null || lon0 == null || !it.name) continue;
    const lon = lonIn(lon0);
    if (lat < REGION.south || lat > REGION.north || lon < REGION.west || lon > REGION.east) continue;
    const name = it.name.trim(), term = it.genericTerm || '';
    terms[term] = (terms[term] || 0) + 1;
    const props = { kind: 'undersea-name', label: term && term !== 'UNKNOWN' ? name + ' ' + term : name, name, generic_term: term, feature_id: it.featureId,
      ...(it.minDepth != null && { min_depth_m: it.minDepth }), ...(it.maxDepth != null && { max_depth_m: it.maxDepth }),
      ...(it.dimension && { dimension: it.dimension }), ...(it.meetings && it.meetings.length && { approved_at: it.meetings.join(', ') }),
      source: 'IHO-IOC GEBCO Gazetteer, feature ' + it.featureId };   // the full citation, licence and date are on the collection
    features.push({ type: 'Feature', properties: props, geometry: { type: 'Point', coordinates: [+lon.toFixed(5), +lat.toFixed(5)] } });
    for (const w of it.geometries || []) for (const g of (() => { try { return wkt(w); } catch { console.warn('WKT not read:', name); return []; } })()) { if (/Point/.test(g.type)) continue;
      features.push({ type: 'Feature', properties: { kind: 'undersea-shape', name, generic_term: term, feature_id: it.featureId, web_from: 'mid' }, geometry: unsplit(g, lon) }); }
  }
  // size_km: the longest side of the box around the feature's outline or line (none: a point only); the map shows the
  // names of the largest features first when they would overlap
  const box = {}; for (const f of features) if (f.properties.kind === 'undersea-shape') { const b = box[f.properties.feature_id] ||= [1e9, 1e9, -1e9, -1e9];
    const w = c => typeof c[0] === 'number' ? (b[0] = Math.min(b[0], c[0]), b[1] = Math.min(b[1], c[1]), b[2] = Math.max(b[2], c[0]), b[3] = Math.max(b[3], c[1])) : c.forEach(w); w(f.geometry.coordinates); }
  for (const f of features) { const b = box[f.properties.feature_id]; if (f.properties.kind !== 'undersea-name' || !b) continue;
    const my = (b[1] + b[3]) / 2; f.properties.size_km = Math.round(Math.max((b[2] - b[0]) * 111.32 * Math.cos(my * Math.PI / 180), (b[3] - b[1]) * 110.6)); }
  fs.writeFileSync(OUT, JSON.stringify({ type: 'FeatureCollection', name: 'undersea-features',
    source: CITE + '; database hosted by NOAA NCEI, https://www.ngdc.noaa.gov/gazetteer/ (export of approved names, ' + fetched + ')',
    licence: 'Reproduced with the citation GEBCO asks for: "' + CITE + '"', method: 'src/undersea-names.js: approved names inside the map region, the gazetteer\'s label point and outline, unchanged',
    features }) + '\n');
  console.log(features.filter(f => f.properties.kind === 'undersea-name').length, 'names,', features.length, 'features,', (fs.statSync(OUT).size / 1024).toFixed(0), 'KB');
  console.log(Object.entries(terms).sort((a, b) => b[1] - a[1]).map(([t, n]) => t + ' ' + n).join(', '));
})();
