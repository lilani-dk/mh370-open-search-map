// The search ship's hourly AIS positions from MH370-CAPTION's public Armada tracking map
// (https://www.mh370-caption.net/index.php/armada-tracking/). That page draws its ship from a public data file,
// https://trise5631.github.io/tracking.js (JSONP: parse({...})), updated every hour and about 90 minutes behind real time;
// CAPTION does not name its AIS feed. Run every 15 minutes by .github/workflows/ship-hourly.yml, before src/gfw-live.js, which
// uses a position only while it is newer than Global Fishing Watch's last (GFW takes over again by itself).
//   node src/caption-track.js   -> sources/caption-positions.json (only rewritten when a position changed)
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const URL = 'https://trise5631.github.io/tracking.js';
const PAGE = 'https://www.mh370-caption.net/index.php/armada-tracking/';
const OUT = path.join(ROOT, 'sources', 'caption-positions.json');
const DAYS = 45;   // the same route length as gfw-live.js

(async () => {
  const r = await fetch(URL, { headers: { 'User-Agent': 'mh370-open-search-map (github.com/lilani-dk/mh370-open-search-map)' } });
  if (!r.ok) throw new Error(`${URL}: HTTP ${r.status}`);
  const text = (await r.text()).trim();
  const m = text.match(/^parse\(([\s\S]*)\)\s*;?$/);
  if (!m) throw new Error('tracking.js is not parse({...}) any more; check the page by hand');
  const j = JSON.parse(m[1]);
  const since = Date.now() - DAYS * 864e5;
  const num = v => (typeof v === 'number' && isFinite(v) ? v : null);
  const positions = [];
  for (const [ship, rows] of Object.entries(j.data || {})) {
    for (const row of rows) {
      const [t, lat, lon, course, speed] = row;
      const ms = Date.parse(String(t).replace(' ', 'T').replace(/Z?$/, ':00Z'));
      if (!isFinite(ms) || ms < since || num(lat) === null || num(lon) === null || Math.abs(lat) > 90 || Math.abs(lon) > 180) continue;
      positions.push({ ship, utc: new Date(ms).toISOString().slice(0, 16).replace('T', ' '), lat: +lat.toFixed(5), lon: +lon.toFixed(5), course_deg: num(course), speed_kn: num(speed) });
    }
  }
  if (!positions.length) throw new Error('no positions in tracking.js');
  positions.sort((a, b) => a.ship < b.ship ? -1 : a.ship > b.ship ? 1 : a.utc < b.utc ? -1 : 1);
  // CAPTION's note on the ship ("dest.: SURVEY SITE ... ETA"), as plain text
  const said = String(j.txt || '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  const doc = {
    about: 'Hourly AIS positions of the search ship, read automatically every hour from MH370-CAPTION\'s public Armada tracking map. src/gfw-live.js uses them only while they are newer than Global Fishing Watch\'s last position. CAPTION says its position is updated every hour, about 90 minutes behind real time; it does not name its AIS feed.',
    source: `MH370-CAPTION, Armada tracking: ${PAGE} (data file ${URL})`,
    caption_note: said,
    positions,
  };
  // one position per line, so a commit shows the new hours as new lines
  const out = JSON.stringify({ ...doc, positions: [] }, null, 1).replace('"positions": []', '"positions": [\n' + positions.map(p => '  ' + JSON.stringify(p)).join(',\n') + '\n ]') + '\n';
  const old = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if (old === out) { console.log('caption-track: no new position'); return; }
  fs.writeFileSync(OUT, out);
  const last = positions[positions.length - 1];
  console.log(`caption-track: ${positions.length} positions; last ${last.ship} ${last.utc} at ${last.lat}, ${last.lon} (${last.speed_kn} kn, ${last.course_deg} deg)`);
})().catch(e => { console.error('caption-track:', e.message); process.exit(1); });
