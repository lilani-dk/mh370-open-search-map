// Downloads the official 2014-2017 MH370 search coverage that Geoscience Australia publishes as vector data (AusSeabed WFS),
// and writes one GeoJSON layer per product to layers/, each feature tagged with where it came from.
//   node src/fetch-official.js
// Source: https://warehouse.ausseabed.gov.au/geoserver/wfs (the "_L0_Coverage" layers). Licence: CC BY 4.0, Governments of
// Australia, Malaysia and the People's Republic of China (see SOURCES.md for what was checked and what wasn't).
'use strict';
const fs = require('fs'), path = require('path');
const WFS = 'https://warehouse.ausseabed.gov.au/geoserver/wfs';
const OUT = path.join(__dirname, '..', 'layers');

// what each product really is: the deep-tow layer outlines the sonar swaths; the SAS layers are only the outer boundary of
// the survey (a few points), not what the sonar covered; the 2017 layer is the extent of the ship-based bathymetry survey.
const LAYERS = [
  { id: 'atsb-2014-2017-deeptow-sss', type: 'MH370_Phase_2_Sonar_Imagery_Backscatter_Inverse_Deep_Tow__SSS__5m_2018_L0_Coverage',
    kind: 'coverage', what: 'Deep-tow side-scan sonar swaths, phase 2 underwater search (2014-2017)', confidence: 'official outline of the swaths' },
  { id: 'atsb-2014-2017-sas-dhj-extent', type: 'MH370_Phase_2_Sonar_Imagery_Backscatter_Wide_DHJ__SAS__5m_2018_L0_Coverage',
    kind: 'extent', what: 'Synthetic aperture sonar survey (DHJ), phase 2', confidence: 'official outer boundary only: not the covered area' },
  { id: 'atsb-2014-2017-sas-gophoenix-extent', type: 'MH370_Phase_2_Sonar_Imagery_Backscatter_Wide_GoPhoenix__SAS__5m_2018_L0_Coverage',
    kind: 'extent', what: 'Synthetic aperture sonar survey (Go Phoenix), phase 2', confidence: 'official outer boundary only: not the covered area' },
  { id: 'atsb-2017-bathymetry-extent', type: 'Southern_Indian_Ocean__MH370__Bathymetry__150m_2017_L0_Coverage',
    kind: 'extent', what: 'Ship-based bathymetry survey, phase 1 (150 m grid)', confidence: 'official survey extent: mapping, not a search for debris' },
];

// area on the sphere (km2) for the README's figures
const R = 6371.0088, rad = Math.PI / 180;
const ring = r => { let s = 0; for (let i = 0; i < r.length - 1; i++) { const [a, b] = r[i], [c, d] = r[i + 1]; s += (c - a) * rad * (2 + Math.sin(b * rad) + Math.sin(d * rad)); } return Math.abs(s * R * R / 2); };
const area = g => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).reduce((s, p) => s + p.reduce((t, r, i) => t + (i ? -1 : 1) * ring(r), 0), 0);
const round = g => JSON.parse(JSON.stringify(g, (k, v) => typeof v === 'number' ? Math.round(v * 1e5) / 1e5 : v));   // ~1 m

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const fetched = new Date().toISOString().slice(0, 10);
  for (const L of LAYERS) {
    const url = `${WFS}?service=WFS&version=2.0.0&request=GetFeature&typeNames=ausseabed:${L.type}&outputFormat=application/json`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${L.type}: HTTP ${res.status}`);
    const j = await res.json();
    const features = j.features.map(f => ({ type: 'Feature', geometry: round(f.geometry), properties: {
      layer: L.id, search: 'ATSB-led underwater search 2014-2017', kind: L.kind, what: L.what,
      method: 'official', confidence: L.confidence, area_km2: Math.round(area(f.geometry)),
      source: 'Geoscience Australia, AusSeabed WFS layer ausseabed:' + L.type, source_url: WFS, fetched,
      licence: 'CC BY 4.0, Governments of Australia, Malaysia and the People\'s Republic of China' } }));
    fs.writeFileSync(path.join(OUT, L.id + '.geojson'), JSON.stringify({ type: 'FeatureCollection', features }) + '\n');
    console.log(L.id, features.length, 'feature(s),', features.reduce((s, f) => s + f.properties.area_km2, 0).toLocaleString('en'), 'km2');
  }
})().catch(e => { console.error(e); process.exit(1); });
