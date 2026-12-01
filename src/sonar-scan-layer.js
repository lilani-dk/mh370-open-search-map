// Map layer for the automated re-scan of GA's public 5 m MH370 sonar mosaics (sources/sonar-scan.md).
//   node src/sonar-scan-layer.js draft  -> data/sonar-scan-layer-draft.geojson, from sources/sonar-scan.json (full run)
//                                          and sources/sonar-scan-triage.json (the top flags, labelled by eye)
//   node src/sonar-scan-layer.js        -> layers/sonar-scan.geojson, from the draft (checks kinds and size)
// Kinds: sonar-tile (0.1-degree tiles scanned; neighbouring tiles in a row with the same flag band, 0 / 1-3 / 4-9 / 10+,
// are merged to keep the file under 300 KB; flags is the sum), sonar-wreck (the two shipwrecks found in 2015, the controls), sonar-flag (triaged top flags only).
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), DRAFT = path.join(ROOT, 'data', 'sonar-scan-layer-draft.geojson'), OUT = path.join(ROOT, 'layers', 'sonar-scan.geojson');
const LAYER = 'sonar-scan', licence = 'Sonar: Governments of Australia, Malaysia and the PRC 2018, MH370 Phase 2 data (Geoscience Australia, CC BY 4.0); scan and layer: this project, CC BY 4.0';
const source = 'Geoscience Australia MH370 Phase 2 5 m sonar mosaics (ga/120969); automated scan src/sonar-scan.js; method and limits in sources/sonar-scan.md';
const SONAR = { deeptow: 'deep-tow side-scan', auv: 'AUV side-scan', gophoenix: 'Go Phoenix SAS', dhj: 'DHJ SAS' };
const r4 = x => +x.toFixed(4);

function draft() {
  const J = JSON.parse(fs.readFileSync(path.join(ROOT, 'sources', 'sonar-scan.json')));
  const T = JSON.parse(fs.readFileSync(path.join(ROOT, 'sources', 'sonar-scan-triage.json')));
  const feats = [];
  // tiles: merge runs of neighbouring tiles along each 0.1-degree row that fall in the same flag band (0, 1-3, 4-9, 10+)
  const rows = {}; for (const t of J.tiles) (rows[t.bbox[1].toFixed(1)] = rows[t.bbox[1].toFixed(1)] || []).push(t);
  const tileFeat = (ts) => {
    const w = Math.min(...ts.map(t => t.bbox[0])), e = Math.max(...ts.map(t => t.bbox[2])), s = ts[0].bbox[1], n = ts[0].bbox[3];
    const km2 = ts.reduce((a, t) => a + Math.max(...Object.values(t.sonarKm2)), 0), flags = ts.reduce((a, t) => a + t.flags, 0);
    const sonars = [...new Set(ts.flatMap(t => Object.keys(t.sonarKm2)))].join(',');
    return { type: 'Feature', geometry: { type: 'Polygon', coordinates: [[[w, s], [e, s], [e, n], [w, n], [w, s]]] },
      properties: { layer: LAYER, kind: 'sonar-tile', label: flags ? `scanned, ${flags} flag${flags > 1 ? 's' : ''}` : 'scanned, nothing flagged', sonar_km2: Math.round(km2), flags, tiles: ts.length, sonar: sonars } };   // sonar_km2: largest single-sonar area per tile, summed
  };
  for (const ts of Object.values(rows)) {
    ts.sort((a, b) => a.bbox[0] - b.bbox[0]); let run = []; const band = t => t.flags === 0 ? 0 : t.flags <= 3 ? 1 : t.flags <= 9 ? 2 : 3;
    const flush = () => { if (run.length) feats.push(tileFeat(run)); run = []; };
    for (const t of ts) {
      const adj = run.length && Math.abs(run[run.length - 1].bbox[2] - t.bbox[0]) < 1e-6;
      if (!adj || band(run[run.length - 1]) !== band(t)) flush(); run.push(t);
    }
    flush();
  }
  // the two known wrecks (positive controls)
  for (const c of J.controls) feats.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [r4(c.lon), r4(c.lat)] }, properties: {
    layer: LAYER, kind: 'sonar-wreck', label: `${c.id}: 19th-century shipwreck (known)`, note: `${c.what}. The scan finds it in the 5 m deep-tow mosaic${c.best ? ` (score ${c.best.score}, ${c.best.kind === 'patch' ? 'a ' + c.best.maxDim_m + ' m patch' : 'an ' + c.best.maxDim_m + ' m target'})` : ''}.`,
    source: 'Position: WA Museum Report 322 (Anderson 2018); ' + source } });
  // triaged top flags; the nearest official 2014-17 contact (src/sonar-contacts.js) is added to the note only within 2 km
  const CM = path.join(ROOT, 'data', 'sonar-scan', 'contacts-match.json'), match = fs.existsSync(CM) ? JSON.parse(fs.readFileSync(CM)).flags : [];
  for (const t of T.flags) {
    const c = J.candidates.find(x => x.rank === t.rank); if (!c) throw new Error('rank not in top list: ' + t.rank);
    const m = match.find(x => x.rank === t.rank && x.km <= 2);
    const nearest = m ? ` Nearest 2014-17 search contact: ${m.nearest.split('_')[0]} (Class ${m.cls}), ${m.km} km away.` : '';
    feats.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [r4(c.lon), r4(c.lat)] }, properties: {
      layer: LAYER, kind: 'sonar-flag', label: t.label, rank: c.rank, score: c.score, size_m: c.maxDim_m, sonar: SONAR[c.mosaic] + (c.alsoIn ? ' (also ' + c.alsoIn.join(', ') + ')' : ''), note: t.note + nearest,
      ...(m ? { nearest_contact: `${m.nearest} (Class ${m.cls}), ${m.km} km` } : {}) } });
  }
  feats[0].properties = { ...feats[0].properties, method: 'derived', confidence: 'Automated flags on 5 m mosaics, labelled by eye by non-experts. A 5 m pixel cannot show aircraft debris pieces; "unexplained" only means the 5 m picture cannot tell. Nothing here is a detection of MH370.', source, licence };
  const fc = { type: 'FeatureCollection', meta: { layer: LAYER, source, licence, confidence: feats[0].properties.confidence }, features: feats };
  fs.writeFileSync(DRAFT, JSON.stringify(fc));
  const k = {}; feats.forEach(f => k[f.properties.kind] = (k[f.properties.kind] || 0) + 1);
  console.log('draft', DRAFT, (fs.statSync(DRAFT).size / 1024).toFixed(0), 'KB', JSON.stringify(k));
}

function build() {
  const fc = JSON.parse(fs.readFileSync(DRAFT));
  for (const f of fc.features) if (!['sonar-tile', 'sonar-wreck', 'sonar-flag'].includes(f.properties.kind) || !f.properties.label) throw new Error('bad feature ' + JSON.stringify(f.properties));
  // the popup's title (index.html shows p.what): what the shape is, in plain words
  for (const f of fc.features) { const p = f.properties;
    p.what = p.kind === 'sonar-tile' ? `Sonar re-scan: ${p.label}` : p.kind === 'sonar-wreck' ? p.label : `Flag #${p.rank}: ${p.label}`;
    // the sonar picture (src/sonar-images.js): 2 km view in the popup, a 1 km close-up when opened full size
    const img = p.kind === 'sonar-flag' ? 'flag-' + p.rank : p.kind === 'sonar-wreck' ? 'wreck-' + String(p.label).split(':')[0].toLowerCase() : null;
    if (img && fs.existsSync(path.join(__dirname, '..', 'images', 'sonar', img + '.webp'))) {
      p.image = 'images/sonar/' + img + '.webp'; p.image_full = 'images/sonar/' + img + '-full.webp';
      p.image_credit = 'Sonar: Geoscience Australia, MH370 Phase 2 5 m mosaic (CC BY 4.0). 2 km across; full size: a 1 km close-up, each small square one 5 m pixel. Bright = strong echo; the ring marks the flag.'; }
    if (p.kind === 'sonar-flag' && p.label === 'unexplained') p.caveats = 'Unexplained only means the 5 m picture cannot tell: a small knoll or rock block with its shadow looks the same. It is not a possible aircraft. The full-resolution sonar lines (from Geoscience Australia, on request) and the 2014-17 contact list would settle it.'; }
  fs.writeFileSync(OUT, JSON.stringify(fc) + '\n');
  const kb = fs.statSync(OUT).size / 1024; if (kb > 300) console.warn('warning: layer is', kb.toFixed(0), 'KB');
  console.log(OUT, kb.toFixed(0), 'KB', fc.features.length, 'features');
}

if (process.argv[2] === 'draft') draft(); else build();
