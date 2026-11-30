// The sensitivity cases: one assumption changed at a time from sources/residual-config.json.
// Used by src/sensitivity.js and src/suggestion.js.
'use strict';
const comp = (c, id) => c.components.find(x => x.id === id);
const CASES = [
  ['Default (as published)', c => c],
  ['Satellite analysis only (no drift, no independent points)', c => { c.components = c.components.filter(x => x.id.startsWith('dstg')); return c; }],
  ['Drift (CSIRO) only', c => { c.components = c.components.filter(x => x.id === 'csiro-drift'); return c; }],
  ['Without Blelly & Marchand', c => { c.components = c.components.filter(x => x.id !== 'blelly-marchand-2023'); return c; }],
  ['Without Nesterov (2018)', c => { c.components = c.components.filter(x => x.id !== 'nesterov-2018'); return c; }],
  ['Without the Independent Group point', c => { c.components = c.components.filter(x => x.id !== 'ulich-2020'); return c; }],
  ['Satellite analysis counts double', c => { comp(c, 'dstg-satellite-south').weight *= 2; comp(c, 'dstg-satellite-north').weight *= 2; return c; }],
  ['Wider arc band (sigma 15 NM)', c => { comp(c, 'dstg-satellite-south').sigma_nm = 15; comp(c, 'dstg-satellite-north').sigma_nm = 15; return c; }],
  ['2014-17 detection 80% instead of 95%', c => { c.searches[0].pod = 0.8; return c; }],
  ['2018 detection 95% instead of 80%', c => { c.searches[1].pod = 0.95; return c; }],
  ['2018 detection 50% instead of 80%', c => { c.searches[1].pod = 0.5; return c; }],
  ['Without the 2025-26 ship footprint', c => { c.searches = c.searches.filter(s => s.file !== 'oi-2025-ship.geojson'); return c; }],
];
// Terrain cases (sensitivity only; not used for the suggestion's vote so the vote keeps the same 10 cases)
const TERRAIN_CASES = [
  ['Terrain: no adjustment (95% everywhere in the 2014-17 coverage)', c => { delete c.searches[0].terrain; return c; }],
  ['Terrain: steep-seabed detection 50% (ATSB range low end)', c => { c.searches[0].terrain.pod_lpd = 0.5; return c; }],
  ['Terrain: steep-seabed detection 90% (ATSB range high end)', c => { c.searches[0].terrain.pod_lpd = 0.9; return c; }],
  ['Terrain: steep-seabed area doubled (5,020 km2)', c => { c.searches[0].terrain.lpd_km2 *= 2; return c; }],
];
module.exports = { CASES, TERRAIN_CASES };
