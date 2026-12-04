// The timeline page (timeline/index.html, owner 2026-12-02): everything from the first data to today, newest first.
// Merges, each with its source: sources/timeline-milestones.json (searches, reports, releases), the night of 7-8 March 2014
// (sources/flight-events.json, one block in flight order), the debris finds and the published estimates
// (sources/likely-estimates.json) and the map's own changelog (web/changelog.json, category "This map").
//   node src/timeline.js   -> web/timeline.json
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const J = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const MS = J('sources/timeline-milestones.json').milestones, EV = J('sources/flight-events.json').events, LE = J('sources/likely-estimates.json'), CL = J('web/changelog.json').entries;
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
// the first "d Month yyyy" in a source string, else the year (sorted mid-year, shown as the year only)
function dateOf(src, year) {
  const m = /(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+(\d{4})/i.exec(src || '');
  if (m && +m[3] === +year) return { date: `${m[3]}-${String(MONTHS[m[2].toLowerCase().slice(0, 3)]).padStart(2, '0')}-${m[1].padStart(2, '0')}`, precision: 'day' };
  return { date: `${year}-07-01`, precision: 'year' };
}
const out = [];
for (const m of MS) out.push({ date: m.date, end: m.end, precision: 'day', cat: m.cat, title: m.title, text: m.text, source: m.source, map: m.map || '' });

// the night: one block, events in flight order; key moments shown first
const KEY = ['E01', 'E12', 'E13', 'E17', 'E28', 'E32', 'E33', 'E36T', 'E46'];
out.push({ date: '2014-03-07', precision: 'day', cat: 'flight', kind: 'night', title: 'The night of 7-8 March 2014: MH370 disappears',
  text: 'Malaysia Airlines flight MH370, a Boeing 777-200ER with 239 people on board, leaves Kuala Lumpur for Beijing at 16:42 UTC. At 17:21 it vanishes from air traffic radar near waypoint IGARI, turns back across the Malay peninsula and is last seen on military radar at 18:22 over the Andaman Sea. Hourly satellite handshakes continue until 00:19 UTC on 8 March, when the aircraft probably ran out of fuel over the southern Indian Ocean.',
  source: 'Safety Investigation Report MH370/01/2018; ATSB; DSTG; Inmarsat (this map: sources/flight-events.json)', map: '4/-10/97/l=fl.hs.a7',
  events: EV.map(e => ({ id: e.id, t: e.time_utc.slice(0, 16).replace('T', ' '), title: e.title, by: e.tracked_by, key: KEY.includes(e.id), audio: e.audio || undefined })) });

// debris finds
for (const d of LE.debris) if (d.found) out.push({ date: d.found_precision === 'year' ? d.found.slice(0, 4) + '-07-01' : d.found, precision: d.found_precision || 'day', cat: 'debris', title: `Debris found: ${d.item}`,
  text: `${d.place}, ${d.country}.${d.found_text ? ' Found: ' + d.found_text.split(' (')[0].toLowerCase() + '.' : ''} ${d.classification ? 'Classified by the investigation as ' + String(d.classification).toLowerCase() + '.' : ''}`.trim(), source: d.source + (d.page ? ', ' + d.page : ''),
  map: d.lat != null ? `6/${d.lat}/${d.lon}/l=db.dp` : '3/-20/60/l=db' });

// published estimates, one entry per publication
const TIERS = { official: 'eo', independent: 'ei', disputed: 'ed' };
const tierOf = id => (/^(atsb|csiro|inmarsat)/.test(id) ? 'official' : /(wspr|lyne|kristensen)/.test(id) ? 'disputed' : 'independent');
const pubs = {};
for (const e of LE.estimates) { const k = e.source.split(';')[0].trim(); (pubs[k] = pubs[k] || []).push(e); }
for (const [k, list] of Object.entries(pubs)) {
  const e = list[0], d = dateOf(e.source, e.year), tier = tierOf(e.id);
  out.push({ ...d, cat: 'report', title: `${tier === 'official' ? 'Official' : tier === 'disputed' ? 'Disputed' : 'Independent'} estimate: ${list.length > 1 ? list.map(x => x.name).join('; ') : e.name}`,
    text: `${e.by}. ${e.basis}`, source: k, map: `4/-33/95/l=a7.${TIERS[tier]}`, tier });
}
// the map's own research (owner 2026-12-04): analyses, layers and data updates only; site changes (features, fixes, navigation...)
// stay on the Updates page. An entry can opt in or out with "timeline": true / false
const ON_TIMELINE = new Set(['analysis', 'layer', 'update']);
for (const c of CL.filter(c => c.timeline ?? ON_TIMELINE.has(c.type))) out.push({ date: c.date, precision: 'day', cat: c.type === 'analysis' ? 'analysis' : 'map', title: c.title, text: c.text, source: c.type === 'analysis' ? 'My analysis (Updates)' : 'This map (Updates)', map: (c.layers || []).length ? `4/-25/95/l=${c.layers.join('.')}` : '',
  link: c.link && String(c.link.url).startsWith('https://') ? { url: c.link.url, label: c.link.label || 'Open' } : undefined });

// newest first; on the same day: map changes last, so MH370 events lead
const rank = { analysis: 1, map: 1 };   // the owner's analyses (owner 2026-12-04) under their own label, not "This map"
out.sort((a, b) => (b.date + (b.end || '')).localeCompare(a.date + (a.end || '')) || (rank[a.cat] || 0) - (rank[b.cat] || 0));
fs.writeFileSync(path.join(ROOT, 'web', 'timeline.json'), JSON.stringify({ generated: new Date().toISOString().slice(0, 10), entries: out }) + '\n');
const by = out.reduce((a, e) => (a[e.cat] = (a[e.cat] || 0) + 1, a), {});
console.log('timeline:', out.length, 'entries', JSON.stringify(by), '| first', out[out.length - 1].date, '| newest', out[0].date);
