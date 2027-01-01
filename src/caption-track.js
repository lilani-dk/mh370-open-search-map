// The search ship's hourly AIS positions from MH370-CAPTION's public Armada tracking map
// (https://www.mh370-caption.net/index.php/armada-tracking/). That page draws its ship from a public data file,
// https://trise5631.github.io/tracking.js (JSONP: parse({...})), updated every hour and about 90 minutes behind real time;
// CAPTION does not name its AIS feed. Run every 15 minutes by .github/workflows/ship-hourly.yml, before src/gfw-live.js, which
// prefers these hourly positions to Global Fishing Watch's sparser ones wherever they exist.
// tracking.js only holds the last ~12 days, so every run MERGES into the existing file: positions are never dropped, and a
// newer reading of the same ship and hour replaces the older one (CAPTION sometimes revises speed, course or a few metres).
// The file was seeded on 2027-01-01 with every position in its own git history (from 2026-11-21).
//   node src/caption-track.js   -> sources/caption-positions.json (only rewritten when a position changed)
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const URL = 'https://trise5631.github.io/tracking.js';
const PAGE = 'https://www.mh370-caption.net/index.php/armada-tracking/';
const OUT = path.join(ROOT, 'sources', 'caption-positions.json');

(async () => {
  const r = await fetch(URL, { headers: { 'User-Agent': 'mh370-open-search-map (github.com/lilani-dk/mh370-open-search-map)' } });
  if (!r.ok) throw new Error(`${URL}: HTTP ${r.status}`);
  const text = (await r.text()).trim();
  const m = text.match(/^parse\(([\s\S]*)\)\s*;?$/);
  if (!m) throw new Error('tracking.js is not parse({...}) any more; check the page by hand');
  const j = JSON.parse(m[1]);
  const num = v => (typeof v === 'number' && isFinite(v) ? v : null);
  const fresh = [];
  for (const [ship, rows] of Object.entries(j.data || {})) {
    for (const row of rows) {
      const [t, lat, lon, course, speed] = row;
      const ms = Date.parse(String(t).replace(' ', 'T').replace(/Z?$/, ':00Z'));
      if (!isFinite(ms) || num(lat) === null || num(lon) === null || Math.abs(lat) > 90 || Math.abs(lon) > 180) continue;
      fresh.push({ ship, utc: new Date(ms).toISOString().slice(0, 16).replace('T', ' '), lat: +lat.toFixed(5), lon: +lon.toFixed(5), course_deg: num(course), speed_kn: num(speed) });
    }
  }
  if (!fresh.length) throw new Error('no positions in tracking.js');
  // keep every position already in the file; the feed's reading of the same ship and hour wins
  const old = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  const kept = new Map();
  if (old) for (const p of JSON.parse(old).positions || []) kept.set(p.ship + '|' + p.utc, p);
  for (const p of fresh) kept.set(p.ship + '|' + p.utc, p);
  const positions = [...kept.values()];
  positions.sort((a, b) => a.ship < b.ship ? -1 : a.ship > b.ship ? 1 : a.utc < b.utc ? -1 : 1);
  // CAPTION's note on the ship ("dest.: SURVEY SITE ... ETA"), as plain text
  const said = String(j.txt || '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  const doc = {
    about: 'Hourly AIS positions of the search ship, read automatically every hour from MH370-CAPTION\'s public Armada tracking map and kept (CAPTION\'s own file only holds about 12 days). src/gfw-live.js prefers them to Global Fishing Watch\'s sparser positions wherever they exist. CAPTION says its position is updated every hour, about 90 minutes behind real time; it does not name its AIS feed.',
    source: `MH370-CAPTION, Armada tracking: ${PAGE} (data file ${URL})`,
    caption_note: said,
    positions,
  };
  // one position per line, so a commit shows the new hours as new lines
  const out = JSON.stringify({ ...doc, positions: [] }, null, 1).replace('"positions": []', '"positions": [\n' + positions.map(p => '  ' + JSON.stringify(p)).join(',\n') + '\n ]') + '\n';
  if (old === out) { console.log('caption-track: no new position'); return; }
  fs.writeFileSync(OUT, out);
  const last = positions[positions.length - 1];
  console.log(`caption-track: ${positions.length} positions; last ${last.ship} ${last.utc} at ${last.lat}, ${last.lon} (${last.speed_kn} kn, ${last.course_deg} deg)`);
})().catch(e => { console.error('caption-track:', e.message); process.exit(1); });
