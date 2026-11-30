// The whole 2014-2017 sonar coverage as one shape: the union of the deep-tow (official), AUV and the two SAS (traced) layers.
// Its area checks the layers against the ATSB's figure of "over 120,000 km2" searched.   node src/union-2014-2017.js
'use strict';
const fs = require('fs'), path = require('path');
const { union } = require('@turf/union'), { featureCollection } = require('@turf/helpers'), { area } = require('@turf/area');
const DIR = path.join(__dirname, '..', 'layers');
const PARTS = ['atsb-2014-2017-deeptow-sss', 'atsb-2014-2017-auv-sss-traced', 'atsb-2014-2017-sas-dhj-traced', 'atsb-2014-2017-sas-gophoenix-traced'];
const fs_ = PARTS.map(n => JSON.parse(fs.readFileSync(path.join(DIR, n + '.geojson'), 'utf8')).features[0]);
let u = fs_[0]; for (const f of fs_.slice(1)) u = union(featureCollection([u, f]));
const km2 = Math.round(area(u) / 1e6);
u.properties = { layer: 'atsb-2014-2017-all-coverage', search: 'ATSB-led underwater search 2014-2017', kind: 'coverage',
  what: 'All sonar coverage of the 2014-2017 search (deep-tow, AUV and SAS together, overlaps counted once)', method: 'derived',
  confidence: 'union of one official and three traced layers; compare the ATSB figure of over 120,000 km2', derived_from: PARTS,
  area_km2: km2, licence: 'CC BY 4.0 (derived from data CC BY 4.0, Governments of Australia, Malaysia and the People\'s Republic of China)' };
fs.writeFileSync(path.join(DIR, 'atsb-2014-2017-all-coverage.geojson'), JSON.stringify({ type: 'FeatureCollection', features: [u] }) + '\n');
console.log('2014-2017 coverage, union:', km2.toLocaleString('en'), 'km2');
