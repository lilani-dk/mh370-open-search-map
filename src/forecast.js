// A dated forecast for the 2026-27 Ocean Infinity search season, fixed before any result of it is known
// (sources/forecast-2026-12.md). It reads the combined model's posterior (what is left after every search, including the
// 2025-26 AIS proxy) and states, now:
//   - the chance the wreck lies in the zone Ocean Infinity described, and in its best 7,428.54 km2 (the area left under the
//     contract), and so an upper bound on the chance this season finds it;
//   - the share of the probability by arc latitude, with the range over the model's 34 sensitivity runs;
//   - the share in my suggestion area.
// And it fixes how a find will be scored: `--score lat,lon` gives the model's highest-density level at that point (the
// smallest share of the probability that must be searched, best first, to reach it), its arc latitude band, and the
// distance to every published estimate and to my suggestion.
//   node src/combined.js --dump=data/forecast           (writes the posterior grid)
//   node src/forecast.js                                (writes sources/forecast-2026-12.json)
//   node src/forecast.js --score -35.10,92.80           (after a find)
'use strict';
const fs = require('fs'), path = require('path');
const { rasterise } = require('./raster');
const ROOT = path.join(__dirname, '..'), J = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const DIR = path.join(ROOT, 'data', 'forecast');
const M = JSON.parse(fs.readFileSync(path.join(DIR, 'combined-post.json'), 'utf8'));
const post = new Float32Array(fs.readFileSync(path.join(DIR, 'combined-post.f32')).buffer.slice(0));
const { W, H, N0, W0, STEP } = M, N = W * H, rad = Math.PI / 180, KY = 111.195;
const LAT = r => N0 - (r + 0.5) * STEP, LON = c => W0 + (c + 0.5) * STEP;
const AREA = Array.from({ length: H }, (_, r) => (STEP * KY) ** 2 * Math.cos(LAT(r) * rad));
const BOX = [W0, N0 - H * STEP, W0 + W * STEP, N0];
const mask = f => rasterise(J(f).features.filter(x => /Polygon/.test(x.geometry.type)).map(x => x.geometry), BOX, STEP).grid;
const CONTRACT_LEFT_KM2 = 7428.54;          // Malaysia's Minister of Transport, 29 June 2026 (layers/oi-2025-zone.geojson)
const POD = J('sources/combined.json').config.searches.oi2025.pod;   // the detection rate the model gives Ocean Infinity's sonar
let tot = 0; for (let i = 0; i < N; i++) tot += post[i];
const dens = i => post[i] / AREA[(i / W) | 0];

// highest-density order (best first) for levels and for "the best X km2 inside a region"
const order = []; for (let i = 0; i < N; i++) if (post[i] > 0) order.push(i); order.sort((a, b) => dens(b) - dens(a));
function bestArea(m, km2) { let a = 0, p = 0; for (const i of order) { if (!m[i]) continue; if (a >= km2) break; a += AREA[(i / W) | 0]; p += post[i]; } return p / tot; }
const share = m => { let p = 0, a = 0; for (let i = 0; i < N; i++) if (m[i]) { p += post[i]; a += AREA[(i / W) | 0]; } return { share: p / tot, km2: a }; };
const R = 6371.0088, hav = (a, b, c, d) => 2 * R * Math.asin(Math.sqrt(Math.sin((c - a) * rad / 2) ** 2 + Math.cos(a * rad) * Math.cos(c * rad) * Math.sin((d - b) * rad / 2) ** 2));
const BANDS = [[-20, -30], [-30, -33], [-33, -36], [-36, -39], [-39, -41.5]];
const bandOf = (along, [a, b]) => M.lat_bin_north_edge.reduce((s, e, k) => s + (e <= a && e > b ? along[k] : 0), 0);

const scoreArg = process.argv.indexOf('--score');
if (scoreArg > 0) {
  const [lat, lon] = process.argv[scoreArg + 1].split(',').map(Number);
  const r = Math.floor((N0 - lat) / STEP), c = Math.floor((lon - W0) / STEP), i = r * W + c, d = dens(i);
  let above = 0; for (const j of order) { if (dens(j) <= d) break; above += post[j]; }
  const L = M.arc_lat_cell[i];
  const est = J('sources/likely-estimates.json').estimates.map(e => {
    if (e.type === 'point') return { id: e.id, km: +hav(lat, lon, e.lat, e.lon).toFixed(1) };
    if (e.type === 'lat_range' && L !== null) { const [s, n] = e.lat_range; return { id: e.id, arc_lat_inside: L >= s && L <= n, km_outside_range: +(L > n ? (L - n) * KY : L < s ? (s - L) * KY : 0).toFixed(1) }; }
    return { id: e.id, note: 'not scored (' + e.type + ')' };
  });
  const sug = J('layers/our-suggestion.geojson').features, sp = sug.find(f => f.geometry.type === 'Point').geometry.coordinates, sm = mask('layers/our-suggestion.geojson');
  console.log(JSON.stringify({ find: { lat, lon }, arc_lat: L, model_level: +(above / tot).toFixed(4), model_level_meaning: 'share of the probability with a higher density than the find (0 = the best cell; lower is better)',
    in_my_suggestion_area: !!sm[i], km_to_my_suggested_point: +hav(lat, lon, sp[1], sp[0]).toFixed(1),
    km_to_nearest_top10_lead: +Math.min(...J('sources/combined.json').leads.map(l => hav(lat, lon, l.centre.lat, l.centre.lon))).toFixed(1), estimates: est }, null, 1));
  process.exit(0);
}

const zone = mask('layers/oi-2025-zone.geojson'), sugg = mask('layers/our-suggestion.geojson');
const Z = share(zone), best = bestArea(zone, CONTRACT_LEFT_KM2), S = share(sugg);
const def = M.runs.find(r => r.id === 'default');
const bands = BANDS.map(b => { const v = M.runs.map(r => bandOf(r.along, b)); return { band: `${-b[0]}-${-b[1]} S`, default: +bandOf(def.along, b).toFixed(4), min: +Math.min(...v).toFixed(4), max: +Math.max(...v).toFixed(4) }; });
const out = {
  forecast: 'MH370: dated forecast for the 2026-27 Ocean Infinity season',
  written: '2026-12-02', model: 'src/combined.js default (sources/combined.json, built ' + J('sources/combined.json').meta.built + '), posterior after every search including the 2025-26 AIS proxy',
  ocean_infinity_zone: { as_described: 'layers/oi-2025-zone.geojson (+-45 NM about the 7th arc, 33-36 S)', zone_km2: Math.round(Z.km2), share: +Z.share.toFixed(4),
    best_contract_area_km2: CONTRACT_LEFT_KM2, share_in_best_contract_area: +best.toFixed(4), sonar_pod_assumed: POD,
    p_found_this_season_upper_bound: +(POD * best).toFixed(4), p_found_if_whole_zone_searched: +(POD * Z.share).toFixed(4) },
  my_suggestion_area: { km2: Math.round(S.km2), share: +S.share.toFixed(4) },
  by_arc_latitude: bands, sensitivity_runs: M.runs.length,
  top10_leads: J('sources/combined.json').leads.map(l => ({ rank: l.rank, lat: l.centre.lat, lon: l.centre.lon, share: l.share_of_posterior })),
  scoring: 'node src/forecast.js --score <lat>,<lon> on the announced position, unchanged'
};
fs.writeFileSync(path.join(ROOT, 'sources', 'forecast-2026-12.json'), JSON.stringify(out, null, 1) + '\n');
console.log(JSON.stringify(out, null, 1));
