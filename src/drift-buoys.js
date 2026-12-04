// Model-free drift test: the same question as src/drift.js (which part of the 7th arc best explains where and when MH370
// debris was found?), answered from real drifting buoys only, with no ocean or wind model.
//   data      every NOAA Global Drifter Program buoy in the Indian Ocean, 1979-2023, 6-hourly (src/fetch-drifters-all.mjs)
//   method    a transition matrix (a "Markov chain" of the ocean, as in van Sebille et al. 2012 and Maximenko et al. 2012):
//             1° cells; for every buoy position, the cell it is in DT days later. Buoys that have lost their drogue (sea
//             anchor) float like debris and drive with the wind, so the main matrix uses them; a cell with too few of them
//             falls back to all buoys, then counts as "no data" (mass lost there, reported).
//   test      for each find (same 19 finds, dates and 120-day flaperon window as drift.js): the probability that debris from
//             a start on the arc reaches the cells within R km of the find by its find date, by backward iteration
//             (first-passage probabilities). WA term and scoring as drift.js (wa_report 1, eps 1e-3, starts pooled ±0.5°).
//   also      a direct count: real buoys that passed near the 7th arc, by latitude band, and where they went within 2 years.
//   BUOY_DT=5 BUOY_CELL=1 BUOY_SET=undrogued|all  node src/drift-buoys.js  -> sources/drift-buoys[-<variant>].json
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), S = f => path.join(ROOT, 'sources', f);
const CFG = { dt_days: +(process.env.BUOY_DT || 5), cell_deg: +(process.env.BUOY_CELL || 1), set: process.env.BUOY_SET || 'undrogued', min_obs: 10,
  R_km: +(process.env.BUOY_R || 150), flaperon_window_days: 120, eps: 1e-3, wa_report: 1, smooth_deg: 0.5, offsets_km: [-60, -30, 0, 30, 60],
  lat_from: -40, lat_to: -20, lat_step: 0.25, start: '2014-03-08T00:19:00Z', end: '2016-12-31T00:00:00Z' };
const OUTNAME = process.env.BUOY_OUT || 'drift-buoys.json';
const rad = Math.PI / 180, DAY = 864e5;
const WA = [[113.6, -21.8], [113.4, -23.0], [113.7, -24.2], [113.2, -25.6], [113.9, -26.8], [114.2, -28.4], [114.9, -29.8], [115.0, -30.9], [115.6, -32.6], [115.0, -33.6], [115.0, -34.3], [116.0, -35.0]];
const G = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'gdp', 'drifters-io-all.json')));
const { west: X0, east: X1, south: Y0, north: Y1 } = G.box, C = CFG.cell_deg, NX = Math.round((X1 - X0) / C), NY = Math.round((Y1 - Y0) / C), N = NX * NY;
const cellOf = (x, y) => { const i = Math.floor((x - X0) / C), j = Math.floor((y - Y0) / C); return i < 0 || j < 0 || i >= NX || j >= NY ? -1 : j * NX + i; };
const centre = c => [X0 + (c % NX + .5) * C, Y0 + (Math.floor(c / NX) + .5) * C];
const kmTo = (x, y, a, b) => Math.hypot((x - a) * 111.32 * Math.cos((y + b) / 2 * rad), (y - b) * 110.57);

// ---- transition counts: position k -> position DT days later, same buoy, no gap
const STEP = CFG.dt_days * 4, cntU = new Map(), cntA = new Map(), nU = new Float64Array(N), nA = new Float64Array(N);
const addTo = (M, n, a, b) => { let r = M.get(a); if (!r) M.set(a, r = new Map()); r.set(b, (r.get(b) || 0) + 1); n[a]++; };
let pairs = 0;
for (const b of G.buoys) { const P = b.pts;
  for (let k = 0; k + STEP < P.length; k++) { const p = P[k], q = P[k + STEP]; if (q[0] - p[0] !== CFG.dt_days * 86400) continue;
    const a = cellOf(p[1], p[2]), z = cellOf(q[1], q[2]); if (a < 0 || z < 0) continue;
    addTo(cntA, nA, a, z); pairs++;
    if (b.drogue_lost != null && p[0] >= b.drogue_lost) addTo(cntU, nU, a, z); } }
// rows: undrogued if enough, else all buoys, else none (mass lost)
const row = new Array(N).fill(null); let fromU = 0, fromA = 0;
for (let c = 0; c < N; c++) {
  const useU = CFG.set === 'undrogued' && nU[c] >= CFG.min_obs, M = useU ? cntU : cntA, n = useU ? nU[c] : nA[c];
  if (n < CFG.min_obs) continue; useU ? fromU++ : fromA++;
  const r = M.get(c), idx = new Int32Array(r.size), pr = new Float64Array(r.size); let k = 0; for (const [z, v] of r) { idx[k] = z; pr[k++] = v / n; } row[c] = [idx, pr]; }
console.log(`${G.buoys.length} buoys, ${pairs} ${CFG.dt_days}-day pairs; cells with data: ${fromU} from undrogued buoys, ${fromA} from all buoys (of ${N})`);
const back = h => { const o = new Float64Array(N); for (let c = 0; c < N; c++) { const r = row[c]; if (!r) continue; let s = 0; for (let k = 0; k < r[0].length; k++) s += r[1][k] * h[r[0][k]]; o[c] = s; } return o; };
// P(hit target within n steps | start cell), target absorbing
function hitWithin(target, n) { let h = Float64Array.from(target); for (let m = 0; m < n; m++) { const b = back(h); for (let c = 0; c < N; c++) b[c] = target[c] ? 1 : b[c]; h = b; } return h; }
// P(hit target in steps [n0, n] | start): free drift n0 steps, then hit within n - n0
function hitWindow(target, n0, n) { let h = hitWithin(target, n - n0); for (let m = 0; m < n0; m++) h = back(h); return h; }
const near = (pt, R) => { const t = new Uint8Array(N); for (let c = 0; c < N; c++) { const [x, y] = centre(c); if (row[c] && kmTo(x, y, pt[0], pt[1]) <= R) t[c] = 1; } return t; };
const nearLine = (L, R, xmin) => { const t = new Uint8Array(N); for (let c = 0; c < N; c++) { const [x, y] = centre(c); if (!row[c] || x < xmin) continue;
  for (let k = 1; k < L.length; k++) { const [ax, ay] = L[k - 1], [bx, by] = L[k], cx = Math.cos(y * rad) * 111.32, px = (x - ax) * cx, py = (y - ay) * 110.57, qx = (bx - ax) * cx, qy = (by - ay) * 110.57, tt = Math.max(0, Math.min(1, (px * qx + py * qy) / (qx * qx + qy * qy)));
    if (Math.hypot(px - tt * qx, py - tt * qy) <= R) { t[c] = 1; break; } } } return t; };

// ---- finds, arc, starts (as drift.js)
const LE = JSON.parse(fs.readFileSync(S('likely-estimates.json')));
const t0 = Date.parse(CFG.start), tEnd = (Date.parse(CFG.end) - Date.UTC(2014, 2, 8)) / DAY;
const finds = LE.debris.filter(d => d.lat != null).map(d => ({ id: d.id, x: d.lon, y: d.lat, t: (Date.parse(d.found + 'T12:00:00Z') - Date.UTC(2014, 2, 8)) / DAY, flaperon: /flaperon/i.test(d.item) }));
const arc = JSON.parse(fs.readFileSync(path.join(ROOT, 'layers', 'arc7.geojson'))).features.find(f => f.properties.layer === 'arc7-atsb-reference').geometry.coordinates;
const onArc = lat => { for (let i = 1; i < arc.length; i++) { const [x0, y0] = arc[i - 1], [x1, y1] = arc[i]; if ((y0 - lat) * (y1 - lat) <= 0 && y0 !== y1) { const a = (lat - y0) / (y1 - y0); return [x0 + a * (x1 - x0), lat, Math.atan2((y1 - y0), (x1 - x0) * Math.cos(lat * rad))]; } } return null; };
const starts = [];
for (let lat = CFG.lat_from; lat <= CFG.lat_to + 1e-9; lat += CFG.lat_step) { const p = onArc(+lat.toFixed(3)); if (!p) continue; const [ax, ay, ang] = p;
  for (const off of CFG.offsets_km) { const nx = -Math.sin(ang), ny = Math.cos(ang), sgn = nx > 0 ? 1 : -1; starts.push({ lat: +lat.toFixed(3), x: ax + sgn * nx * off / (111.32 * Math.cos(ay * rad)), y: ay + sgn * ny * off / 110.57 }); } }
// value of h at a point: bilinear between cell centres (cells without data count 0)
const at = (h, x, y) => { const fx = (x - X0) / C - .5, fy = (y - Y0) / C - .5, i = Math.floor(fx), j = Math.floor(fy), a = fx - i, b = fy - j; let s = 0, w = 0;
  for (const [di, dj, ww] of [[0, 0, (1 - a) * (1 - b)], [1, 0, a * (1 - b)], [0, 1, (1 - a) * b], [1, 1, a * b]]) { const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= NX || jj >= NY) continue; const c = jj * NX + ii; if (!row[c]) continue; s += ww * h[c]; w += ww; }
  return w > 0 ? s / w : 0; };

// ---- probabilities
const steps = d => Math.max(0, Math.floor((d - (t0 - Date.UTC(2014, 2, 8)) / DAY) / CFG.dt_days));
const H = finds.map(f => { const tg = near([f.x, f.y], CFG.R_km); if (!tg.some(Boolean)) console.log('  no buoy cell within', CFG.R_km, 'km of', f.id);
  const n = steps(f.t); return f.flaperon ? hitWindow(tg, Math.max(0, n - Math.round(CFG.flaperon_window_days / CFG.dt_days)), n) : hitWithin(tg, n); });
const anyT = new Uint8Array(N); for (const f of finds) near([f.x, f.y], CFG.R_km).forEach((v, c) => { if (v) anyT[c] = 1; });
const hAny = hitWithin(anyT, steps(tEnd)), hWA = hitWithin(nearLine(WA, CFG.R_km, 110), steps(tEnd));
// mass that ends in cells with no data (washed out of the chain) by the end, for the record
const lost = (() => { const T = new Float64Array(N); for (let c = 0; c < N; c++) T[c] = row[c] ? 0 : 1; return hitWithin(T, steps(tEnd)); })();
const lats = [...new Set(starts.map(s => s.lat))].sort((a, b) => a - b);
const rows = lats.map(lat => { const ss = starts.filter(s => Math.abs(s.lat - lat) <= CFG.smooth_deg + 1e-9);
  const p = H.map(h => ss.reduce((a, s) => a + at(h, s.x, s.y), 0) / ss.length), fany = ss.reduce((a, s) => a + at(hAny, s.x, s.y), 0) / ss.length, fwa = ss.reduce((a, s) => a + at(hWA, s.x, s.y), 0) / ss.length;
  const fl = ss.reduce((a, s) => a + at(lost, s.x, s.y), 0) / ss.length;
  const expWA = finds.length * CFG.wa_report * fwa / Math.max(fany, 1e-4), logFinds = p.reduce((a, v) => a + Math.log(v + CFG.eps), 0);
  return { lat, logL: logFinds - expWA, logFinds, expWA, fwa, fany, fl, p }; });
const mx = Math.max(...rows.map(r => r.logL)); let Z = 0; for (const r of rows) { r.w = Math.exp(r.logL - mx); Z += r.w; } for (const r of rows) r.post = r.w / Z;
const best = rows.reduce((a, b) => b.post > a.post ? b : a);
const cum = []; let c = 0; for (const r of rows) { c += r.post; cum.push([r.lat, c]); } const q = v => cum.find(([, x]) => x >= v)[0];
const BANDS = [[-20, -25.5], [-25.5, -30], [-30, -33], [-33, -36.5], [-36.5, -40.01]];
const bands = Object.fromEntries(BANDS.map(([a, b]) => [`${-a}-${Math.min(40, -b)} S`, +rows.filter(r => r.lat <= a && r.lat > b).reduce((s, r) => s + r.post, 0).toFixed(3)]));

// ---- direct count: real buoys within 100 km of the arc (20-40 S), by band, and where they were within 730 days
const bandsD = [[-20, -25], [-25, -30], [-30, -33], [-33, -36.5], [-36.5, -40]];
const arcPt = (x, y) => { let best = 1e9; for (const [ax, ay] of arc) if (ay <= -19.5 && ay >= -40.5) best = Math.min(best, kmTo(x, y, ax, ay)); return best; };
const findT = anyT, waT = nearLine(WA, CFG.R_km, 110);
const direct = bandsD.map(([a, b]) => ({ band: `${-a}-${-b} S`, buoys: 0, undrogued_at_pass: 0, reached_find_coasts: 0, reached_WA: 0, west_of_60E: 0, survived_365d: 0, median_days_to_find_coasts: null, _d: [] }));
for (const bu of G.buoys) { const P = bu.pts; let k0 = -1, bi = -1;
  for (let k = 0; k < P.length; k += 4) { const y = P[k][2]; if (y > -19.5 || y < -40.5) continue; if (arcPt(P[k][1], y) <= 100) { bi = bandsD.findIndex(([a, b]) => y <= a && y > b); if (bi >= 0) { k0 = k; break; } } }
  if (k0 < 0) continue; const D = direct[bi]; D.buoys++; if (bu.drogue_lost != null && P[k0][0] >= bu.drogue_lost) D.undrogued_at_pass++;
  let f = 0, w = 0, west = 0, life = 0;
  for (let k = k0; k < P.length; k++) { const dd = (P[k][0] - P[k0][0]) / 86400; if (dd > 730) break; life = dd; const cc = cellOf(P[k][1], P[k][2]); if (cc < 0) continue;
    if (!f && findT[cc]) { f = 1; D._d.push(dd); } if (waT[cc]) w = 1; if (P[k][1] < 60) west = 1; }
  D.reached_find_coasts += f; D.reached_WA += w; D.west_of_60E += west; if (life >= 365) D.survived_365d++; }
for (const D of direct) { const d = D._d.sort((a, b) => a - b); D.median_days_to_find_coasts = d.length ? Math.round(d[Math.floor(d.length / 2)]) : null; delete D._d; }

const out = { run: new Date().toISOString().slice(0, 10), script: 'src/drift-buoys.js', data: { source: G.source, fetched: G.fetched, buoys: G.buoys.length, pairs, cells_undrogued: fromU, cells_all_buoys: fromA },
  config: CFG, finds: finds.map(f => f.id), best_lat: best.lat, interval_68: [q(.16), q(.84)], interval_95: [q(.025), q(.975)], bands,
  rows: rows.map(r => ({ lat: r.lat, posterior: +r.post.toFixed(5), share_to_WA: +r.fwa.toFixed(4), share_to_finds: +r.fany.toFixed(4), share_lost_no_data: +r.fl.toFixed(3), expected_WA_finds: +r.expWA.toFixed(2), logL_finds: +r.logFinds.toFixed(2), p: r.p.map(v => +v.toFixed(4)) })),
  direct };
fs.writeFileSync(S(OUTNAME), JSON.stringify(out, null, 1) + '\n');
console.log(`best ${best.lat}; 68% ${q(.16)}..${q(.84)}; 95% ${q(.025)}..${q(.975)}`, JSON.stringify(bands));
for (const r of rows.filter((_, i) => i % 4 === 0)) console.log(r.lat.toFixed(2), 'post', r.post.toFixed(4), 'to finds', (100 * r.fany).toFixed(1) + '%', 'to WA', (100 * r.fwa).toFixed(1) + '%', 'lost', (100 * r.fl).toFixed(0) + '%', 'logL finds', r.logFinds.toFixed(1), 'exp WA', r.expWA.toFixed(1));
console.log('direct:'); for (const D of direct) console.log(' ', JSON.stringify(D));
console.log('->', 'sources/' + OUTNAME);
