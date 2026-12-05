// The Debris page's data (debris/debris.json), joined from the same sources the map's debris layer is built from:
//   sources/likely-estimates.json  the 21 pieces the investigation rated (find date, place, classification, source, page)
//   sources/debris-other.json      the pieces rated not identifiable, ruled out, or only claimed (never assessed)
//   sources/debris-catalogue.json  per piece: confidence tier, side, part, fouling, damage, earliest sighting
//   sources/debris-images.json     photos: hosted only when freely licensed, else a link to the archived source page
// Nothing is typed in by hand here. Run after any of those change:  node tools/debris-page.js
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), J = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'sources', f), 'utf8'));
const LE = J('likely-estimates.json').debris, OTHER = J('debris-other.json').items, CAT = J('debris-catalogue.json'), PIC = J('debris-images.json').items;
const tierOf = {}; for (const [t, ids] of Object.entries(CAT.tiers)) for (const id of ids) tierOf[id] = t;
const catOf = Object.fromEntries(CAT.pieces.map(p => [p.id, p]));
const SRC = CAT.sources;
// the catalogue's source keys, as readable titles with a link where there is one ("Title - https://...")
const srcRef = k => { const s = SRC[k] || k, m = /^(.*?) - (https?:\/\/\S+)$/.exec(s); return m ? { title: m[1], url: m[2] } : { title: s }; };
const year = f => { const m = /(\d{4})/.exec(f || ''); return m ? +m[1] : null; };
// country as a filter value: "France (Reunion)" -> "Réunion"
const region = c => /reunion/i.test(c) ? 'Réunion' : c;
const num = id => { const m = /^item-(\d+)$/.exec(id); return m ? +m[1] : null; };

const items = [];
for (const d of LE) {
  const c = catOf[d.id] || {}, p = PIC[d.id] || {}, tier = tierOf[d.id] || 'likely';
  items.push({
    id: d.id, no: num(d.id), item: d.item, status: tier, classification: d.classification,
    found: d.found, found_text: d.found_text || null, year: year(d.found), place: d.place, country: region(d.country),
    lat: d.lat, lon: d.lon, uncertainty_km: d.uncertainty_km || null, position_basis: d.position_basis,
    earliest_seen: c.earliest_seen || null, earliest_seen_src: c.earliest_seen_src || null,
    side: c.side && c.side !== '?' ? c.side : null, part: c.part || null, fouling: c.fouling || null, failure: c.failure && c.failure !== 'not described' ? c.failure : null,
    afloat_min_days: c.afloat_min_days || null,
    notes: d.notes || null,
    source: d.source + (d.page ? ', ' + d.page : ''),
    refs: (c.sources || []).map(srcRef),
    image: p.hosted ? p.image || `images/debris/${d.id}.webp` : null, image_full: p.hosted ? p.image_full || `images/debris/${d.id}-full.webp` : null,
    image_credit: p.hosted ? p.image_credit || null : null, image_source: p.hosted ? p.image_source || null : null, image_caption: p.hosted ? p.caption || null : null,
    picture_link: p.picture_link || null, picture_label: p.picture_label || null, picture_credit: p.picture_credit || null,
  });
}
const otherStatus = d => d.status === 'ruled out' ? 'ruled out' : d.status === 'officially assessed' ? 'not identifiable' : 'claimed';
for (const d of OTHER) items.push({
  id: d.id, no: d.official_item || null, item: d.item, status: otherStatus(d), classification: d.classification + (d.classified_by ? ` (${d.classified_by})` : ''),
  found: d.found, year: year(d.found), place: d.place, country: region(d.country), lat: d.lat, lon: d.lon, uncertainty_km: d.uncertainty_km || null,
  position_basis: d.position_basis, notes: d.notes || null,
  source: d.sources.map(s => s.title + (s.page && s.page !== 'web' ? ', ' + s.page : '')).join('; '),
  refs: d.sources.filter(s => s.url).map(s => ({ title: s.title + (s.page && s.page !== 'web' ? ', ' + s.page : ''), url: s.url })),
});
for (const it of items) if (it.image && !fs.existsSync(path.join(ROOT, it.image))) throw new Error('missing photo ' + it.image);

const out = { built: new Date().toISOString().slice(0, 10), script: 'tools/debris-page.js', note: 'Built from sources/likely-estimates.json, debris-other.json, debris-catalogue.json and debris-images.json; see those files for every source.', items };
fs.writeFileSync(path.join(ROOT, 'debris', 'debris.json'), JSON.stringify(out) + '\n');
const tally = {}; for (const i of items) tally[i.status] = (tally[i.status] || 0) + 1;
console.log(items.length, 'pieces', tally, '| hosted photos:', items.filter(i => i.image).length, '| linked photos:', items.filter(i => i.picture_link).length);
