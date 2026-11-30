// Sensitivity of the "what's left" model: reruns src/residual.js with one assumption changed at a time and reports how
// the headline numbers move (share of the prior removed by the searches, the 50% area and where its centre is).
// Writes sources/sensitivity.md. Does not change the published layers (the default config is rerun last).
//   node src/sensitivity.js
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), BASE = JSON.parse(fs.readFileSync(path.join(ROOT, 'sources', 'residual-config.json'), 'utf8'));
const TMP = path.join(ROOT, 'data', 'sensitivity'); fs.mkdirSync(TMP, { recursive: true });
const clone = o => JSON.parse(JSON.stringify(o));
const comp = (c, id) => c.components.find(x => x.id === id);
const CASES = [
  ['Default (as published)', c => c],
  ['Satellite analysis only (no drift, no independent points)', c => { c.components = c.components.filter(x => x.id.startsWith('dstg')); return c; }],
  ['Drift (CSIRO) only', c => { c.components = c.components.filter(x => x.id === 'csiro-drift'); return c; }],
  ['Without Blelly & Marchand', c => { c.components = c.components.filter(x => x.id !== 'blelly-marchand-2023'); return c; }],
  ['Without the Independent Group point', c => { c.components = c.components.filter(x => x.id !== 'ulich-2020'); return c; }],
  ['Satellite analysis counts double', c => { comp(c, 'dstg-satellite-south').weight *= 2; comp(c, 'dstg-satellite-north').weight *= 2; return c; }],
  ['Wider arc band (sigma 15 NM)', c => { comp(c, 'dstg-satellite-south').sigma_nm = 15; comp(c, 'dstg-satellite-north').sigma_nm = 15; return c; }],
  ['2014-17 detection 80% instead of 95%', c => { c.searches[0].pod = 0.8; return c; }],
  ['2018 detection 95% instead of 80%', c => { c.searches[1].pod = 0.95; return c; }],
  ['2018 detection 50% instead of 80%', c => { c.searches[1].pod = 0.5; return c; }],
];
const rows = [];
for (const [name, f] of CASES) {
  const cfg = f(clone(BASE)); cfg.name = 'sensitivity: ' + name;
  const file = path.join(TMP, 'cfg.json'); fs.writeFileSync(file, JSON.stringify(cfg));
  execFileSync(process.execPath, [path.join(ROOT, 'src', 'residual.js'), file], { cwd: ROOT, stdio: 'pipe' });
  const sum = JSON.parse(fs.readFileSync(path.join(ROOT, 'web', 'residual.json')));
  const hpd = JSON.parse(fs.readFileSync(path.join(ROOT, 'layers', 'residual-hpd.geojson'))).features.find(x => x.properties.level === 0.5);
  // centre of the largest 50% piece
  const big = hpd.geometry.coordinates.map(p => p[0]).sort((a, b) => b.length - a.length)[0] || [];
  const ctr = big.length ? [big.reduce((s, p) => s + p[0], 0) / big.length, big.reduce((s, p) => s + p[1], 0) / big.length] : [NaN, NaN];
  rows.push({ name, removed: sum.probability_searched_area_held, a50: sum.hpd_km2['0.5'], a80: sum.hpd_km2['0.8'], ctr });
  console.log(`${name.padEnd(58)} removed ${(100 * sum.probability_searched_area_held).toFixed(0)}%  50%: ${sum.hpd_km2['0.5'].toLocaleString('en')} km2 around ${(-ctr[1]).toFixed(2)} S ${ctr[0].toFixed(2)} E`);
}
// restore the published outputs
execFileSync(process.execPath, [path.join(ROOT, 'src', 'residual.js')], { cwd: ROOT, stdio: 'pipe' });
const md = ['# Sensitivity of the "what\'s left" model', '', `Run ${new Date().toISOString().slice(0, 10)} with \`node src/sensitivity.js\`. One assumption changed at a time from \`sources/residual-config.json\`.`, '',
  '| Case | Prior removed by the searches | Area holding 50% of what is left | Centre of its largest piece | Area holding 80% |', '|---|---|---|---|---|',
  ...rows.map(r => `| ${r.name} | ${(100 * r.removed).toFixed(0)}% | ${r.a50.toLocaleString('en')} km² | ${(-r.ctr[1]).toFixed(2)}°S ${r.ctr[0].toFixed(2)}°E | ${r.a80.toLocaleString('en')} km² |`), ''];
fs.writeFileSync(path.join(ROOT, 'sources', 'sensitivity.md'), md.join('\n'));
