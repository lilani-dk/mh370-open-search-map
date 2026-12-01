// The 2014-17 search's own sonar contacts, as Geoscience Australia publishes them: the ArcGIS layer "MH370 Phase 2 contacts"
// (43 points: Class 1 and Class 2; the 618 Class 3 contacts are not public). Writes layers/sonar-contacts-2014-17.geojson
// with plain properties, and compares the contacts with our automated sonar re-scan (sources/sonar-scan.md):
//   - for each triaged top flag (sources/sonar-scan-triage.json), the nearest official contact -> data/sonar-scan/contacts-match.json
//     (read by src/sonar-scan-layer.js, which adds a note when a contact is within 2 km);
//   - for each official contact, the nearest flag of the full run (data/sonar-scan/flags-full.json, if present).
//   node src/sonar-contacts.js
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const URL = 'https://services1.arcgis.com/wfNKYeHsOyaFyPw3/arcgis/rest/services/MH370_Phase_2_contacts/FeatureServer/0';
const ITEM = 'https://www.arcgis.com/home/item.html?id=53b12c81b3024726936859b84fa6692a';
const licence = '© Commonwealth of Australia (Geoscience Australia) 2018, Creative Commons Attribution 4.0 International (as stated on the GA ArcGIS item)';
const km = (la1, lo1, la2, lo2) => Math.hypot((lo2 - lo1) * 111.32 * Math.cos((la1 + la2) / 2 * Math.PI / 180), (la2 - la1) * 110.95);

// vessel and sonar from the source file name (e.g. ..._Discovery_Dragon_GA4428_..., ..._HH_HuginES7_...)
function system(src) {
  const f = String(src).split(/[\\/]/).pop();
  const tests = [
    [/Discovery_(Dragon|Intrepid)/, m => `Fugro Discovery, deep-tow side-scan (towfish ${m[1]})`],
    [/Equator_Spero/, () => 'Fugro Equator, deep-tow side-scan (towfish Spero)'],
    [/Supporter_HuginES7/, () => 'Fugro Supporter, Hugin AUV Echo Surveyor VII side-scan'],
    [/HH_HuginES7/, () => 'Havila Harmony, Hugin AUV Echo Surveyor VII side-scan'],
    [/Eq_HuginES7/, () => 'Fugro Equator, Hugin AUV Echo Surveyor VII side-scan'],
    [/Line (Z\d+L\w+)/, m => `Go Phoenix, synthetic aperture sonar (line ${m[1]})`],
  ];
  for (const [re, fn] of tests) { const m = f.match(re); if (m) return { system: fn(m), file: f }; }
  return { system: 'not stated', file: f };
}
// date: from the file name (YYYYMMDD) when there is one; the TIME field mixes month/day and day/month orders
function date(p) {
  const m = String(p.ACOUSTIC_S).match(/_(20\d{2})(\d{2})(\d{2})_/); if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  const t = String(p.TIME).match(/^(\d{2})\/(\d{2})\/(\d{4})/); if (t && +t[1] > 12) return `${t[3]}-${t[2]}-${t[1]}`;
  return `as given: ${p.TIME}`;
}
function followUp(r) {
  r = String(r || '').trim(); if (!r || r === '<Null>') return 'none listed';
  const out = []; const rov = r.match(/ROV_DIVE_([\d_]+)/); if (rov) out.push('ROV dive ' + rov[1].replace(/_/g, ', '));
  const auv = r.match(/(\d)R_(?:DT_)?AUV2?/); if (auv) out.push(`AUV re-survey (re-acquisition round ${auv[1]})`);
  return out.length ? out.join('; ') : r;
}

(async () => {
  const res = await fetch(`${URL}/query?where=1%3D1&outFields=*&outSR=4326&f=geojson`); if (!res.ok) throw new Error('fetch ' + res.status);
  const src = await res.json(); const n = src.features.length;
  const features = src.features.map(f => {
    const p = f.properties, s = system(p.ACOUSTIC_S), cls = +p.CONTACT_CL;
    const size = [['width', p.CONTACT_WI], ['length', p.CONTACT_LE], ['height', p.CONTACT_HE], ['shadow', p.CONTACT_SH]].filter(([, v]) => v > 0).map(([k, v]) => `${k} ${(+v).toFixed(1)} m`).join(', ');
    return { type: 'Feature', geometry: { type: 'Point', coordinates: f.geometry.coordinates.map(v => +v.toFixed(5)) }, properties: {
      layer: 'sonar-contacts-2014-17', kind: 'sonar-contact', what: `2014-17 search contact ${p.CONTACT_RE.split('_')[0]}: Class ${cls}`,
      class: cls, contact_id: p.CONTACT_RE, contact_name: p.CONTACT_NA, description: String(p.CONTACT_DE || '').replace(/\s+/g, ' ').trim(),
      size: size || 'not given', system: s.system, date: date(p), range_m: p.RANGE_CONT ? Math.round(p.RANGE_CONT) : null, fish_height_m: p.FISH_HEIGH ? Math.round(p.FISH_HEIGH) : null,
      block: p.BLOCK_NO, follow_up: followUp(p.Reacquisit), reacquisition_as_given: String(p.Reacquisit || '').trim(), source_file: s.file,
      position_basis: 'GA: "Positions are indicative only."', method: 'official', source: `${URL} (GA ArcGIS layer "MH370 Phase 2 contacts", item ${ITEM}); fetched ${new Date().toISOString().slice(0, 10)}`, licence } };
  });
  fs.writeFileSync(path.join(ROOT, 'layers', 'sonar-contacts-2014-17.geojson'), JSON.stringify({ type: 'FeatureCollection', features }) + '\n');
  const cls = features.reduce((o, f) => (o[f.properties.class] = (o[f.properties.class] || 0) + 1, o), {});
  console.log('contacts', n, JSON.stringify(cls));

  // our triaged flags -> nearest official contact
  const J = JSON.parse(fs.readFileSync(path.join(ROOT, 'sources', 'sonar-scan.json')));
  const T = JSON.parse(fs.readFileSync(path.join(ROOT, 'sources', 'sonar-scan-triage.json')));
  const near = (la, lo) => features.map(f => ({ f, d: km(la, lo, f.geometry.coordinates[1], f.geometry.coordinates[0]) })).sort((a, b) => a.d - b.d)[0];
  const flags = T.flags.map(t => { const c = J.candidates.find(x => x.rank === t.rank); const m = near(c.lat, c.lon); return { rank: t.rank, label: t.label, lat: c.lat, lon: c.lon, nearest: m.f.properties.contact_id, cls: m.f.properties.class, km: +m.d.toFixed(2), description: m.f.properties.description }; });
  const controls = J.controls.map(k => { const m = near(k.lat, k.lon); return { id: k.id, nearest: m.f.properties.contact_id, km: +m.d.toFixed(2), description: m.f.properties.description }; });
  // official contacts -> nearest flag of the full run (all scores >= 12) and its score
  let byContact = null; const FF = path.join(ROOT, 'data', 'sonar-scan', 'flags-full.json');
  if (fs.existsSync(FF)) { const all = JSON.parse(fs.readFileSync(FF)); byContact = features.map(f => { const [lo, la] = f.geometry.coordinates; let b = null; for (const c of all) { const d = km(la, lo, c.lat, c.lon); if (!b || d < b.d) b = { d, c }; } return { contact: f.properties.contact_id, class: f.properties.class, km: +b.d.toFixed(2), flagRank: b.c.rank, flagScore: b.c.score, flagSonar: b.c.mosaic }; }); }
  const out = { generated: new Date().toISOString().slice(0, 10), contacts: n, byClass: cls, flags, controls, byContact };
  fs.writeFileSync(path.join(ROOT, 'data', 'sonar-scan', 'contacts-match.json'), JSON.stringify(out, null, 1));
  for (const f of flags.filter(f => f.km <= 2)) console.log('flag', f.rank, f.label, '->', f.nearest, `Class ${f.cls}`, f.km, 'km');
  console.log('nearest contact to any triaged flag:', Math.min(...flags.map(f => f.km)), 'km; controls:', JSON.stringify(controls.map(c => [c.id, c.nearest, c.km])));
  if (byContact) for (const r of [0.25, 0.5, 1, 2]) console.log(`contacts with a flag (score >= 12) within ${r} km:`, byContact.filter(b => b.km <= r).length, 'of', n);
})();
