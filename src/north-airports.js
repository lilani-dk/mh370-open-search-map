// "If it went north": the airports and landing strips along the northern routes (owner's question 2026-12-04).
// Data: OurAirports (public domain, https://ourairports.com/data/), airports.csv + runways.csv, fetched each run.
// Kept: open airports and strips with a runway of at least MIN_FT (a Boeing 777-200ER can just about land on 6,000 ft,
// lightly loaded; 8,000 ft and longer is comfortable), within CORRIDOR_KM of any of the northern fits after the turn,
// or within GLIDE_KM (about 100 NM, a glide from FL350 with no engines) of the best fit's end of flight at 00:19 UTC.
// The time each one is passed is read off the best fit (linear between its handshake positions).
//   node src/north-airports.js   (after src/north-paths.js) -> layers/north-airports.geojson
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const BASE = 'https://davidmegginson.github.io/ourairports-data/';
const UA = { 'User-Agent': 'mh370-open-search-map (github.com/lilani-dk/mh370-open-search-map)' };
const MIN_FT = 6000, CORRIDOR_KM = 100, GLIDE_KM = 185, COL = '#e64980';
const rad = Math.PI / 180;

function csv(text) {   // RFC 4180-ish: quoted fields, commas inside quotes
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) { const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; } else if (c !== '\r') f += c; }
  if (f || row.length) { row.push(f); rows.push(row); }
  const [h, ...rest] = rows; return rest.map(r => Object.fromEntries(h.map((k, i) => [k, r[i]])));
}
const km = (a, b) => { const dp = (b[1] - a[1]) * rad, dl = (b[0] - a[0]) * rad, x = Math.sin(dp / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dl / 2) ** 2; return 2 * 6371.0088 * Math.asin(Math.sqrt(x)); };
/** Distance (km) from p to a polyline, and the nearest point on it (local flat projection per segment). */
function toLine(p, line) {
  let best = { d: Infinity, q: null };
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], k = Math.cos(((a[1] + b[1]) / 2) * rad);
    const ax = a[0] * k, ay = a[1], bx = b[0] * k, by = b[1], px = p[0] * k, py = p[1];
    const L2 = (bx - ax) ** 2 + (by - ay) ** 2, t = L2 ? Math.max(0, Math.min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / L2)) : 0;
    const q = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])], d = km(p, q);
    if (d < best.d) best = { d, q };
  }
  return best;
}
const secs = t => { const [h, m, s] = t.split(':').map(Number); return ((h < 12 ? h + 24 : h) * 3600) + m * 60 + (s || 0); };
const hhmm = s => { s = Math.round(s) % 86400; return `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}`; };

(async () => {
  const get = async f => { const r = await fetch(BASE + f, { headers: UA }); if (!r.ok) throw new Error(`${f}: HTTP ${r.status}`); return csv(await r.text()); };
  const [airports, runways] = [await get('airports.csv'), await get('runways.csv')];
  const np = JSON.parse(fs.readFileSync(path.join(ROOT, 'layers', 'north-paths.geojson'), 'utf8'));
  const lines = np.features.filter(f => f.properties.kind === 'np-path').map(f => ({ best: f.properties.best, pts: f.geometry.coordinates.filter(c => c[1] > 8) }));   // after the turn
  const bestLine = lines.find(l => l.best).pts;
  const fits = JSON.parse(fs.readFileSync(path.join(ROOT, 'sources', 'north-paths.json'), 'utf8')).fits;
  const arcs = fits[0].at_arcs.filter(r => r.t >= '19' || r.t < '18').map(r => ({ s: secs(r.t), lat: r.lat }));
  const end = [fits[0].end_0019.lon, fits[0].end_0019.lat];
  const timeAt = lat => { for (let i = 1; i < arcs.length; i++) if (lat <= arcs[i].lat) { const a = arcs[i - 1], b = arcs[i], f = Math.max(0, (lat - a.lat) / (b.lat - a.lat)); return hhmm(a.s + f * (b.s - a.s)); } return null; };
  const rw = {};
  for (const r of runways) {
    if (r.closed === '1') continue; const ft = +r.length_ft; if (!(ft >= MIN_FT)) continue;
    const cur = rw[r.airport_ref]; if (!cur || ft > cur.ft) rw[r.airport_ref] = { ft, surface: (r.surface || '').toLowerCase(), ids: [r.le_ident, r.he_ident].filter(Boolean).join('/') };
  }
  const feats = [];
  for (const a of airports) {
    if (!/^(large|medium|small)_airport$/.test(a.type) || !rw[a.id]) continue;
    const p = [+a.longitude_deg, +a.latitude_deg]; if (!(p[1] > 8 && p[1] < 50 && p[0] > 60 && p[0] < 100)) continue;
    const dLine = Math.min(...lines.map(l => toLine(p, l.pts).d)), onBest = toLine(p, bestLine), dEnd = km(p, end);
    if (dLine > CORRIDOR_KM && dEnd > GLIDE_KM) continue;
    const r = rw[a.id], m = Math.round(r.ft * 0.3048), paved = /asp|con|bit|pem|tar|paved|cement/.test(r.surface);
    const nearEnd = dEnd <= GLIDE_KM, t = timeAt(onBest.q[1]), elev = a.elevation_ft ? Math.round(+a.elevation_ft * 0.3048) : null;
    const codes = [a.icao_code || a.gps_code, a.iata_code].filter(Boolean).join(' / ');
    feats.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [+p[0].toFixed(4), +p[1].toFixed(4)] }, properties: {
      layer: 'north-airports', kind: 'np-airport', colour: COL, big: r.ft >= 8000, near_end: nearEnd,
      what: `If it went north: ${a.name}${codes ? ` (${codes})` : ''}`,
      note: `${a.municipality ? a.municipality + ', ' : ''}${a.iso_country}. Longest runway ${m.toLocaleString('en')} m (${r.ft.toLocaleString('en')} ft)${r.surface ? ', ' + (paved ? 'paved' : r.surface) : ''}${elev != null ? `, at ${elev.toLocaleString('en')} m above sea level` : ''}. `
        + `${Math.round(onBest.d)} km from the best northern route${t ? `, which would pass it about ${t} UTC` : ''}${nearEnd ? `; ${Math.round(dEnd)} km from where it runs out of fuel (00:19 UTC), within gliding range` : ''}. `
        + `${a.type === 'large_airport' ? 'A large airport.' : a.type === 'medium_airport' ? 'A medium airport.' : 'A small airport or strip.'}`,
      runway_m: m, elevation_m: elev, km_from_route: Math.round(onBest.d), km_from_end: Math.round(dEnd), passed_utc: t, airport_type: a.type,
      method: 'derived', source: `OurAirports (${a.ident}), https://ourairports.com/airports/${a.ident}/; distances to my northern fit (src/north-paths.js)`, licence: 'OurAirports data: public domain; this layer CC BY 4.0' } });
  }
  feats.sort((x, y) => x.geometry.coordinates[1] - y.geometry.coordinates[1]);
  fs.writeFileSync(path.join(ROOT, 'layers', 'north-airports.geojson'), JSON.stringify({ type: 'FeatureCollection', features: feats }) + '\n');
  const by = k => feats.filter(f => f.properties.airport_type === k).length;
  console.log(`north-airports: ${feats.length} (large ${by('large_airport')}, medium ${by('medium_airport')}, small ${by('small_airport')}; ${feats.filter(f => f.properties.near_end).length} within glide of the end)`);
  for (const f of feats) console.log(`${String(f.properties.passed_utc).padEnd(6)} ${String(f.properties.km_from_route).padStart(4)} km  ${String(f.properties.runway_m).padStart(5)} m  ${f.properties.near_end ? 'END ' : '    '}${f.properties.what.replace('If it went north: ', '')}`);
})().catch(e => { console.error('north-airports:', e.message); process.exit(1); });
