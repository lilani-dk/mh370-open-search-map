// Glide band: if someone flew the aircraft to the end and glided it after fuel exhaustion, where could it be, and how much
// of that probability lies where no search has looked?
//   prior  = sum over 7th-arc latitudes L (20-40 S, every 0.25 deg) of  w(L) x K_L(cell)
//            w(L): along-arc weight (our route fit, the manoeuvre families of src/flight-manoeuvre.js, the drift fit)
//            K_L : end-of-flight kernel from the arc point at L (published distances; see GLIDE below and sources/glide-band.md)
//   result = prior x survive(cell) (data/survive-grid.json: chance a wreck there was missed by 2014-17, 2018, 2025-26 proxy)
//   node src/glide-band.js  -> sources/glide-band.json, data/glide-band-draft.geojson
// Needs: sources/flight-manoeuvre.json, data/survive-grid.json, layers/arc7.geojson.
'use strict';
const fs = require('fs'), path = require('path');
const { dp } = require('./simplify');
const ROOT = path.join(__dirname, '..'), J = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const rad = Math.PI / 180, NMKM = 1.852, RE = 6371.0088;

// ---------------- published end-of-flight distances (all in NM; full quotes and pages in sources/glide-band.md) ----------------
const GLIDE = {
  uncontrolled: { what: 'No pilot: DSTG/ATSB indicative descent kernel, uniform disc 15 NM + Gaussian sd 30 NM beyond, all directions', src: 'Davey et al. 2016 (DSTG), p.95; ATSB advice' },
  any100: { dmax: 100, dir: 'any', what: 'Piloted glide, any direction, up to 100 NM from the arc, uniform over the reachable area', src: 'ATSB Definition of Underwater Search Areas, 3 Dec 2015, p.14 ("from the 7th arc ... around 110 NM ... around 100 NM is a more realistic value"; "the direction of a potential glide is unknown"); DSTG 2016 p.95 ("approximately 100 nm after 00:19"); First Principles Review 2016 p.17 (100 NM area)' },
  ahead100: { dmax: 100, dir: 'ahead', half: 33, what: 'Piloted glide straight on along the route track at the arc, up to 100 NM, corridor +-33 NM', src: 'Distance as any100; corridor half-width 33 NM from Ulich, Godfrey, Iannello, Banks 2020 p.56 (area A2, "+/-33 NM wide")' },
  any140: { dmax: 140, dir: 'any', what: 'Piloted glide, any direction, up to 140 NM (the longest published figure)', src: 'Ulich, Godfrey, Iannello, Banks 2020 p.56 (area A3, 140 NM radius); cf. ATSB June 2014 Table 1 p.35: 120 NM from FL350, and ATSB Operational Search 2017 p.100: ~120 NM from 40,000 ft in a powered descent' },
};
const KERNELS = Object.keys(GLIDE);

// ---------------- grid ----------------
const BOX = [80, -46, 108, -16], CELL = 0.05, GW = Math.round((BOX[2] - BOX[0]) / CELL), GH = Math.round((BOX[3] - BOX[1]) / CELL);
const cLat = r => BOX[3] - (r + 0.5) * CELL, cLon = c => BOX[0] + (c + 0.5) * CELL;
const gcKm = (lo1, la1, lo2, la2) => { const p1 = la1 * rad, p2 = la2 * rad, dp_ = p2 - p1, dl = (lo2 - lo1) * rad; return 2 * RE * Math.asin(Math.sqrt(Math.sin(dp_ / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2)); };
const brg = (lo1, la1, lo2, la2) => { const p1 = la1 * rad, p2 = la2 * rad, dl = (lo2 - lo1) * rad; return (Math.atan2(Math.sin(dl) * Math.cos(p2), Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl)) / rad + 360) % 360; };

// survive per glide cell: mean of 3x3 samples of data/survive-grid.json (outside its box: 1 = never searched; checked: its edges are all 1)
const S = J('data/survive-grid.json'), [SW0, , , SN0] = S.box;
const surv = new Float64Array(GW * GH);
for (let r = 0; r < GH; r++) for (let c = 0; c < GW; c++) { let s = 0;
  for (const a of [-1 / 3, 0, 1 / 3]) for (const b of [-1 / 3, 0, 1 / 3]) { const la = cLat(r) + a * CELL, lo = cLon(c) + b * CELL, sc = Math.floor((lo - SW0) / S.cell), sr = Math.floor((SN0 - la) / S.cell);
    s += sc >= 0 && sr >= 0 && sc < S.W && sr < S.H ? S.survive[sr * S.W + sc] : 1; }
  surv[r * GW + c] = s / 9; }

// signed distance from the ATSB reference 7th arc (40,000 ft search datum); + = south-east side (away from the satellite)
const ARC = J('layers/arc7.geojson').features.find(f => f.properties.layer === 'arc7-atsb-reference').geometry.coordinates;
const arcLon = lat => { for (let i = 1; i < ARC.length; i++) { const [x0, y0] = ARC[i - 1], [x1, y1] = ARC[i]; if ((y0 - lat) * (y1 - lat) <= 0 && y0 !== y1) return x0 + (lat - y0) / (y1 - y0) * (x1 - x0); } return null; };
const dArc = new Float32Array(GW * GH).fill(NaN), latArc = new Float32Array(GW * GH).fill(NaN);
for (let r = 0; r < GH; r++) { const la = cLat(r), near = ARC.filter(([, y]) => Math.abs(y - la) < 3.2);
  for (let c = 0; c < GW; c++) { const lo = cLon(c); let best = Infinity, bi = -1;
    for (let i = 0; i < near.length; i++) { const d = gcKm(lo, la, near[i][0], near[i][1]); if (d < best) { best = d; bi = i; } }
    if (bi < 0 || best > 400) continue;
    const ax = near[Math.min(bi + 1, near.length - 1)], bx = near[Math.max(bi - 1, 0)], tang = brg(bx[0], bx[1], ax[0], ax[1]), to = brg(near[bi][0], near[bi][1], lo, la);
    const side = Math.sin((to - tang) * rad) >= 0 ? 1 : -1;   // arc runs SW -> NE (north-going): right of it = south-east
    dArc[r * GW + c] = side * best / NMKM; latArc[r * GW + c] = near[bi][1]; } }

// ---------------- along-arc weights from src/flight-manoeuvre.js ----------------
const FM = J('sources/flight-manoeuvre.json'), A = FM.along_arc, LAT = A.lat, FAMS = ['none', 'turn', 'speed', 'alt'];
const sumF = i => FAMS.reduce((s, f) => s + A.factors[f][i], 0);
const WEIGHTS = {
  route: { what: 'Our no-manoeuvre route fit (src/flight-paths.js model), profile likelihood by crossing latitude', v: LAT.map((_, i) => A.factors.none[i]) },
  manoeuvre_families: { what: 'All route families of src/flight-manoeuvre.js (none, second turn, speed change, step climb/descent), BIC-weighted', v: LAT.map((_, i) => sumF(i)) },
  manoeuvre_x_drift: { what: 'Manoeuvre families x our debris drift fit (sources/drift-results.json, as the Evidence tab)', v: LAT.map((_, i) => sumF(i) * A.factors.drift[i]) },
  drift_only: { what: 'Our debris drift fit alone (no satellite route weighting)', v: LAT.map((_, i) => A.factors.drift[i]) },
};
// route track at the arc for each L: from the profile fit (family x mode) with the largest weight there
const lnN = Math.log(15);
function trackAt(L) {
  let best = null;
  for (const f of FAMS) for (const [m, P] of Object.entries(FM.profiles[f])) {
    if (L > P[0].L || L < P.at(-1).L) continue;
    let k = 0; while (k < P.length - 2 && P[k + 1].L > L) k++;
    const a = P[k], b = P[k + 1], u = (a.L - L) / (a.L - b.L), chi = a.chi2 + u * (b.chi2 - a.chi2), trk = a.end_track_deg + u * (b.end_track_deg - a.end_track_deg);
    const s = chi + FM.families[f].k * lnN; if (!best || s < best.s) best = { s, trk, fam: f, mode: m };
  }
  return best || { trk: 180, fam: null, mode: null };
}

// ---------------- kernels ----------------
function kernel(name, lon0, lat0, trk) {
  const G = GLIDE[name], out = [], R = name === 'uncontrolled' ? 15 + 4 * 30 : G.dmax, dLat = R * NMKM / 111.2 + 0.1, dLon = dLat / Math.cos(lat0 * rad);
  const r0 = Math.max(0, Math.floor((BOX[3] - (lat0 + dLat)) / CELL)), r1 = Math.min(GH - 1, Math.ceil((BOX[3] - (lat0 - dLat)) / CELL));
  const c0 = Math.max(0, Math.floor((lon0 - dLon - BOX[0]) / CELL)), c1 = Math.min(GW - 1, Math.ceil((lon0 + dLon - BOX[0]) / CELL));
  let tot = 0;
  for (let r = r0; r <= r1; r++) { const la = cLat(r), area = Math.cos(la * rad);
    for (let c = c0; c <= c1; c++) { const lo = cLon(c), d = gcKm(lon0, lat0, lo, la) / NMKM; let v = 0;
      if (name === 'uncontrolled') v = d <= 15 ? 1 : Math.exp(-0.5 * ((d - 15) / 30) ** 2);
      else if (G.dir === 'any') v = d <= G.dmax ? 1 : 0;
      else { const t = (brg(lon0, lat0, lo, la) - trk) * rad, al = d * Math.cos(t), cr = d * Math.sin(t); v = al >= 0 && al <= G.dmax && Math.abs(cr) <= G.half ? 1 : 0; }
      if (v > 0) { v *= area; out.push([r * GW + c, v]); tot += v; } } }
  return out.map(([i, v]) => [i, v / tot]);
}

// ---------------- run ----------------
// (the reference arc ends at 20.05 S, so 20.00 S uses the arc point 0.06 deg further south)
const starts = LAT.map(L => { const lo = arcLon(L) ?? arcLon(L - 0.06), t = trackAt(L); return { L, lon: lo, lat: L, trk: t.trk, fam: t.fam, mode: t.mode }; });
const K = {}; for (const k of KERNELS) K[k] = starts.map(s => kernel(k, s.lon, s.lat, s.trk));
const result = { meta: { built: new Date().toISOString().slice(0, 10), script: 'src/glide-band.js', write_up: 'sources/glide-band.md', status: 'DRAFT for review: not on the map',
  grid: { box: BOX, cell_deg: CELL }, arc: 'ATSB reference 7th arc (40,000 ft); start points every 0.25 deg, 20-40 S', survive: 'data/survive-grid.json (sources/residual-config.json searches)' },
  kernels: GLIDE, weights: Object.fromEntries(Object.entries(WEIGHTS).map(([k, w]) => [k, w.what])), start_tracks: starts.filter((_, i) => i % 4 === 0).map(s => ({ lat: s.L, lon: +s.lon.toFixed(3), track_deg: +s.trk.toFixed(1), from: `${s.fam}/${s.mode}` })), scenarios: {} };
const DB = [[0, 25], [25, 40], [40, 70], [70, 100], [100, 999]], LB = [[-16, -30], [-30, -33], [-33, -36], [-36, -40], [-40, -46]];
const grids = {};
for (const wk of Object.keys(WEIGHTS)) for (const kk of KERNELS) {
  const w = WEIGHTS[wk].v, wsum = w.reduce((a, b) => a + b, 0), P = new Float64Array(GW * GH);
  starts.forEach((s, i) => { if (!w[i]) return; for (const [j, v] of K[kk][i]) P[j] += w[i] / wsum * v; });
  const Rz = new Float64Array(GW * GH); let left = 0; for (let i = 0; i < P.length; i++) { Rz[i] = P[i] * surv[i]; left += Rz[i]; }
  const byD = DB.map(() => [0, 0]), byL = LB.map(() => [0, 0]), side = { west: 0, east: 0 }; let in25 = 0;
  for (let i = 0; i < P.length; i++) { if (!P[i]) continue; const d = Math.abs(dArc[i]), la = cLat(Math.floor(i / GW)), k = DB.findIndex(([a, b]) => d >= a && d < b), l = LB.findIndex(([a, b]) => la <= a && la > b);
    if (k >= 0) { byD[k][0] += P[i]; byD[k][1] += Rz[i]; } if (l >= 0) { byL[l][0] += P[i]; byL[l][1] += Rz[i]; } if (dArc[i] < 0) side.west += Rz[i]; else side.east += Rz[i]; if (d < 25) in25 += P[i]; }
  // 1 x 1 deg boxes with the most unsearched probability
  const box = new Map(); for (let i = 0; i < P.length; i++) if (Rz[i]) { const r = Math.floor(i / GW), c = i % GW, key = `${Math.floor(cLat(r))},${Math.floor(cLon(c))}`; box.set(key, (box.get(key) || 0) + Rz[i]); }
  const top = [...box.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => { const [la, lo] = k.split(',').map(Number); return { box: `${-la - 1}-${-la} S, ${lo}-${lo + 1} E`, share_of_unsearched: +(v / left).toFixed(3) }; });
  result.scenarios[`${wk}|${kk}`] = { weight: wk, kernel: kk,
    prob_missed_by_all_searches: +left.toFixed(4), prob_within_25nm_of_arc: +in25.toFixed(4),
    by_distance_from_arc_nm: DB.map(([a, b], k) => ({ band: b > 900 ? `>${a}` : `${a}-${b}`, prior: +byD[k][0].toFixed(4), unsearched: +byD[k][1].toFixed(4), share_of_unsearched: +(byD[k][1] / left).toFixed(4) })),
    by_latitude: LB.map(([a, b], k) => ({ band: `${-a}-${-b} S`, prior: +byL[k][0].toFixed(4), unsearched: +byL[k][1].toFixed(4), share_of_unsearched: +(byL[k][1] / left).toFixed(4) })),
    unsearched_side: { west_nw: +(side.west / left).toFixed(3), east_se: +(side.east / left).toFixed(3) }, top_1deg_boxes: top };
  grids[`${wk}|${kk}`] = Rz;
  console.log(`${wk.padEnd(19)} ${kk.padEnd(12)} missed ${left.toFixed(3)}  in25 ${in25.toFixed(3)}  unsearched by dist ${byD.map(x => (x[1] / left).toFixed(2)).join('/')}  by lat ${byL.map(x => (x[1] / left).toFixed(2)).join('/')}`);
}
fs.writeFileSync(path.join(ROOT, 'sources', 'glide-band.json'), JSON.stringify(result, null, 1) + '\n');

// ---------------- draft GeoJSON: HPD contours of the unsearched glide probability + 0.5 deg cells ----------------
(async () => {
  const { contours } = await import('d3-contour'), F = [], lic = 'CC BY 4.0';
  const toLL = ([c, r]) => [+(BOX[0] + c * CELL).toFixed(3), +(BOX[3] - r * CELL).toFixed(3)];
  for (const key of ['route|any100', 'manoeuvre_families|any100', 'manoeuvre_x_drift|any100', 'manoeuvre_families|ahead100']) {
    const Rz = grids[key], tot = Rz.reduce((a, b) => a + b, 0), sorted = Float64Array.from(Rz).sort().reverse(), lv = {};
    for (const q of [0.5, 0.8, 0.95]) { let acc = 0, i = 0; while (acc < q * tot && i < sorted.length) acc += sorted[i++]; lv[q] = sorted[i - 1]; }
    for (const q of [0.95, 0.8, 0.5]) { const mp = contours().size([GW, GH]).thresholds([lv[q]])(Array.from(Rz))[0];
      const coords = mp.coordinates.map(p => p.map(r => dp(r, 0.5).map(toLL)).filter(r => r.length >= 4)).filter(p => p.length);
      const [wk, kk] = key.split('|');
      F.push({ type: 'Feature', geometry: { type: 'MultiPolygon', coordinates: coords }, properties: { layer: 'glide-band-draft', kind: 'unsearched-hpd', weight: wk, kernel: kk, level: q,
        prob_missed_by_all_searches: result.scenarios[key].prob_missed_by_all_searches, method: 'derived',
        what: `Smallest area holding ${q * 100}% of the glide-scenario probability that no search has covered (${WEIGHTS[wk].what}; ${GLIDE[kk].what})`,
        confidence: 'A model, not a finding: a piloted glide is disputed (the 00:19 BFO descent rates and the retracted flap argue against it); see sources/glide-band.md', licence: lic } }); }
  }
  // 0.5 deg cells for the manoeuvre-family weighting, 100 NM any-direction glide
  const key = 'manoeuvre_families|any100', Rz = grids[key], tot = Rz.reduce((a, b) => a + b, 0), cells = new Map(), step = 10;
  for (let i = 0; i < Rz.length; i++) if (Rz[i]) { const r = Math.floor(Math.floor(i / GW) / step), c = Math.floor((i % GW) / step), k = r * 1000 + c; cells.set(k, (cells.get(k) || 0) + Rz[i]); }
  for (const [k, v] of cells) { if (v / tot < 0.001) continue; const r = Math.floor(k / 1000), c = k % 1000, w = BOX[0] + c * step * CELL, n = BOX[3] - r * step * CELL, e = w + step * CELL, s = n - step * CELL;
    F.push({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [[[w, s], [e, s], [e, n], [w, n], [w, s]].map(p => p.map(x => +x.toFixed(3)))] }, properties: { layer: 'glide-band-draft', kind: 'unsearched-cell', weight: 'manoeuvre_families', kernel: 'any100', share_of_unsearched: +(v / tot).toFixed(4), method: 'derived', what: 'Share of the unsearched glide-scenario probability in this 0.5 deg cell', licence: lic } }); }
  fs.writeFileSync(path.join(ROOT, 'data', 'glide-band-draft.geojson'), JSON.stringify({ type: 'FeatureCollection', features: F }) + '\n');
  console.log('wrote', F.length, 'features');
})().catch(e => { console.error(e); process.exit(1); });
