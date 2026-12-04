// Combined "where could MH370 be": one 2-D model from this repository's own results, and a ranked list of compact places
// ("leads") that hold the most probability left after every search. A MODEL, not a finding: every assumption is in CONFIG
// below (or a JSON file given on the command line that overrides parts of it), and the sensitivity runs show how much each
// one matters. Write-up: sources/combined.md.
//
//   prior(cell)    = sum over 7th-arc latitudes L (every 0.05 deg) of  w(L) x [ u K_unpiloted,L(cell) + (1-u) K_piloted,L(cell) ]
//                    w(L): our route fit, manoeuvre families BIC-weighted (sources/flight-manoeuvre.json profiles)
//                    K   : end-of-flight kernels from the arc point at L (as src/glide-band.js; sources/glide-band.md)
//   evidence(cell) = product of 1-D factors of the cell's arc latitude L (its nearest point on the arc):
//                    drift fit (tempered), 2014 aerial search (debris not seen), French Pleiades objects (if debris),
//                    flaperon barnacle (weak), Perth Canyon silence (weak)   (as src/evidence.js)
//   survive(cell)  = product over searches of (1 - POD x covered fraction)  (as src/residual.js, plus a lower POD for the
//                    far-range band of the outermost deep-tow lines)
//   posterior      = prior x evidence x survive, normalised
//
//   node src/combined.js [override.json] [--fig=<dir>] [--rebuild] [--no-sens]
//     -> sources/combined.json, data/combined-leads-draft.geojson, figures combined-*.png in <dir> (default data/combined-fig)
//   Needs: sources/flight-manoeuvre.json, drift-results.json, aerial-2014.json, sightings.json, hydro-arc.json,
//          barnacle-match.json, residual-config.json, sonar-scan.json, sonar-scan-triage.json; layers/arc7.geojson and the
//          search layers; data/bathy/slope.* (src/slope.js). Caches the search coverage in data/combined-cover.* (git-ignored).
'use strict';
const fs = require('fs'), path = require('path');
const { rasterise, coarsen } = require('./raster');
const { dp } = require('./simplify');
const ROOT = path.join(__dirname, '..'), J = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const rad = Math.PI / 180, NMKM = 1.852, KX = 111.32, KY = 110.57;
const args = process.argv.slice(2), flag = k => args.find(a => a === k || a.startsWith(k + '='));
const FIG = (flag('--fig') || '').split('=')[1] || path.join(ROOT, 'data', 'combined-fig');
// --out=<file.json>: write the result there instead of sources/combined.json, and the leads next to it (for variant runs;
// the published files stay as they are)
const OUT_J = (flag('--out') || '').split('=')[1] || path.join(ROOT, 'sources', 'combined.json');
const OUT_LEADS = flag('--out') ? OUT_J.replace(/[.]json$/, '-leads.geojson') : path.join(ROOT, 'data', 'combined-leads-draft.geojson');

// ======================================================= CONFIG =======================================================
const CONFIG = {
  name: 'combined v1 (2026-12-01)',
  grid: { box: [80, -44, 108, -18], cell: 0.02, why: 'Same 0.02 deg cells as src/residual.js (aligned with its box 85-102 E, 24-42 S) so the searches are rasterised identically; wide enough for a 140 NM glide from the arc at 20-41 S. Outside the residual box nothing was searched (survive = 1; src/glide-band.js checked its edges are all 1).' },
  along_arc: {
    prior: 'manoeuvre_bic', lat_range: [-41, -20], step_deg: 0.05,
    options: {
      manoeuvre_bic: 'My route fit (src/flight-manoeuvre.js), all four families (none, second turn, speed change, step climb/descent) and five modes, each P(L) = exp(-(profile chi2(L) + k ln 15)/2): the BIC weighting of sources/flight-manoeuvre.md',
      route_only: 'My route fit without a manoeuvre (family "none" only): manoeuvre switched off',
      published_marginal: 'The published estimates of sources/residual-config.json projected onto arc latitude, then spread across the arc with our end-of-flight kernels',
      published_2d: 'The published estimates exactly as src/residual.js builds them (its own across-arc widths); no kernels',
    },
    why: 'lat_range runs to 41 S, not 40 S, because the route-fit profiles reach 41 S and the route prior is still high at 40 S (cutting at 40 S would drop unsearched mass at the south end); the 20-40 S cut is a sensitivity run. North of 25 S the route fit has no profile, so its prior is 0 there.',
  },
  end_of_flight: {
    w_unpiloted: 0.85, unpiloted: 'dstg', piloted: 'ahead100',
    why_w: 'ASSUMPTION 0.85 (midpoint of 0.8-0.9). Against a piloted end: the final BFOs imply descent at 2,900-15,200 ft/min, then 13,800-25,300 ft/min, which the ATSB says "ruled out a controlled unpowered glide with the intent to extend range"; the flap was "most likely in a retracted position", making a controlled ditching "very unlikely" (ATSB, The Operational Search for MH370, 2017, p.101). For it: supporters argue a recovery from the dive was possible; no published probability exists, so w is a judgement and a sensitivity knob (0.5-1.0).',
    kernels: {
      dstg: 'No pilot: uniform disc 15 NM + Gaussian sd 30 NM beyond, all directions (Davey et al. 2016, DSTG, p.95; as src/glide-band.js "uncontrolled")',
      fpr: 'No pilot, narrow: Gaussian sd 9.7 NM from the arc point (First Principles Review p.23: 99% of the DSTG results within 25 NM; as src/residual.js)',
      ahead100: 'Piloted glide straight on along the route track at the arc, up to 100 NM, corridor +-33 NM (as src/glide-band.js "ahead100"; distance ATSB 2015 p.14 / DSTG p.95, width Ulich et al. 2020 p.56)',
      any100: 'Piloted glide in any direction up to 100 NM, uniform (ATSB 2015 p.14: "the direction of a potential glide is unknown")',
      any140: 'Piloted glide in any direction up to 140 NM (Ulich et al. 2020 p.56, area A3)',
    },
  },
  factors: {
    drift: { on: true, beta: 0.25, floor: 2.5e-6, why: 'Our drift fit (sources/drift-results.json) as a tempered likelihood (posterior/max)^beta. The drift run started equal particles at every arc latitude, so its posterior is its likelihood under a flat prior in L: we use it as a likelihood and divide nothing out (no double counting of a prior). beta = 1 is the fit as published (the Evidence tab); beta = 0.25 is an ASSUMPTION that widens it because the 18 finds share the same currents but the score treats them as independent, the model\'s error grows to ~600 km after 6 months while the debris drifted 16-24 months (sources/drift.md), and drift.md itself kept the fit out of the "what\'s left" model. Rows rounded to 0 are floored at half the rounding unit (2.5e-6).' },
    aerial: { on: true, pod: 0.5, why: 'sources/aerial-2014.json: chance the floating debris was missed on every traced day (AMSA charts), with an ASSUMED 50% chance of spotting debris inside a day\'s area (0.25 / 0.75 are sensitivity runs). A proper likelihood (P(not seen | L)), used as is. 7-28 April are not traced, so the north is less penalised than in reality. South of 40 S the 40 S value is used.' },
    french: { on: true, if_debris: 0.5, test: 'FR-PHR-probable', why: 'sources/sightings.json: share of particles from L near the 12 "probably man-made" Pleiades objects on 23 March 2014; factor (1-q) + q x share/max with q = 0.5, an even chance they were debris (as src/evidence.js).' },
    radar: { on: false, if_debris: 0.5, test: 'FR-RADAR-2014-03-21', why: 'The French radar detection of ~21 March (COSMO-SkyMed), published only as a box. OFF by default: CSIRO and our suggestion already lean on the same French release, and a box is weak; on in a sensitivity run with q = 0.5.' },
    barnacle: { on: true, why: 'As src/evidence.js: share of drift routes to Reunion whose sea temperatures match the flaperon barnacle within 1 C (5 April age), per 2.5 deg band: 0.5 + 0.5 x share/best share. Weak.' },
    sound: { on: true, why: 'As src/evidence.js: factor 0.5 where an impact would have coupled into the sound channel, the Perth Canyon logger recorded the arrival time and nothing was heard (an ASSUMED 50% chance it would have been noticed). Weak.' },
  },
  searches: {
    atsb: { pod: 0.95, lpd_km2: 2510, pod_lpd: 0.8, why: 'As sources/residual-config.json: First Principles Review p.13 ">95%"; the 2,510 km2 of lower-detection areas (ATSB 2017, Fugro Table 4.1) placed on the steepest covered seabed at 0.80. Gaps inside the coverage (layers/atsb-2014-2017-gaps.geojson) are not covered, so POD 0 there.' },
    far_band: { on: true, width_m: 100, pod: 0.5, bearing_deg: [25, 75], min_ring_km: 10,
      why: 'ASSUMPTION. The ATSB relied only on the first 1,000 m of range for contact detection (Operational Search 2017, pp.55, 61, 90); the deep-tow swath reaches ~1,100 m. Where a deep-tow line is the outermost one (its far edge is the edge of the official deep-tow outline, GA WFS), the 100 m inside that edge was imaged but probably not assessed. Edges are taken only where they run 25-75 deg (the NE-SW line direction; line ends and pixel steps are left out) and on rings of 10 km perimeter or more (small data holes left out), and not where AUV or SAS also covered the band. POD 0.5 there is an assumption (0 and 0.95 are sensitivity runs). Check: flag #33 is 53 m inside this outline edge (65 m measured in the mosaic).' },
    oi2018: { pod: 0.8, why: 'Traced covered seabed (layers/oi-2018-coverage-traced.geojson, kind covered); 80% ASSUMED, as residual-config.json' },
    oi2018_unmapped: { on: false, pod: 0.8, why: 'North end of Site 4, reported but not mapped; off by default as in residual-config.json' },
    oi2025: { pod: 0.8, why: 'AIS ship-loiter proxy widened to 7,571 km2 (layers/oi-2025-ship.geojson); 80% ASSUMED, as residual-config.json' },
  },
  leads: { rows: 8, cols: 10, n: 10, min_sep_km: 50, keep_km: 30, why: 'A lead is an 8 x 10 cell window (~18 x 18 km, ~300-360 km2); windows are ranked by posterior mass and picked greedily, each centre at least 50 km from the ones already picked (without it the top 10 are neighbouring windows of the same strip, which hold almost the same mass). In a sensitivity run a lead counts as kept if one of the top 10 of that run lies within 30 km of it.' },
};
function merge(a, b) { if (!b || typeof b !== 'object' || Array.isArray(b)) return b === undefined ? a : b; const o = Array.isArray(a) ? a.slice() : { ...a }; for (const k of Object.keys(b)) o[k] = merge(a ? a[k] : undefined, b[k]); return o; }
const userCfg = args.find(a => a.endsWith('.json'));
const CFG0 = userCfg ? merge(CONFIG, JSON.parse(fs.readFileSync(userCfg, 'utf8'))) : CONFIG;

// ======================================================= GRID =======================================================
const [W0, S0, E0, N0] = CFG0.grid.box, STEP = CFG0.grid.cell;
const W = Math.round((E0 - W0) / STEP), H = Math.round((N0 - S0) / STEP), N = W * H;
const cLat = r => N0 - (r + 0.5) * STEP, cLon = c => W0 + (c + 0.5) * STEP;
const cellKm2 = r => (STEP * KY) * (STEP * KX * Math.cos(cLat(r) * rad));
// the residual.js grid inside ours
const RB = J('sources/residual-config.json').box, RC0 = Math.round((RB[0] - W0) / STEP), RR0 = Math.round((N0 - RB[3]) / STEP);
const RW = Math.round((RB[2] - RB[0]) / STEP), RH = Math.round((RB[3] - RB[1]) / STEP);

// ---- arc: nearest point (L = its latitude) and signed distance d (+ = south-east, away from the satellite) for every cell
const ARC = J('layers/arc7.geojson').features.find(f => f.properties.layer === 'arc7-atsb-reference').geometry.coordinates;
const arcLon = lat => { for (let i = 1; i < ARC.length; i++) { const [x0, y0] = ARC[i - 1], [x1, y1] = ARC[i]; if ((y0 - lat) * (y1 - lat) <= 0 && y0 !== y1) return x0 + (lat - y0) / (y1 - y0) * (x1 - x0); } return null; };
const Lc = new Float32Array(N).fill(NaN), Dc = new Float32Array(N).fill(NaN);
for (let r = 0; r < H; r++) {
  const la = cLat(r), cl = Math.cos(la * rad), segs = [];
  for (let i = 1; i < ARC.length; i++) if (Math.abs(ARC[i][1] - la) < 3.7 || Math.abs(ARC[i - 1][1] - la) < 3.7) segs.push([ARC[i - 1], ARC[i]]);
  if (!segs.length) continue;
  for (let c = 0; c < W; c++) {
    const lo = cLon(c); let best = Infinity, bL = 0, bs = 1;
    for (const [[x0, y0], [x1, y1]] of segs) {
      const ax = (x0 - lo) * KX * cl, ay = (y0 - la) * KY, bx = (x1 - lo) * KX * cl, by = (y1 - la) * KY, tx = bx - ax, ty = by - ay;
      const t = Math.max(0, Math.min(1, -(ax * tx + ay * ty) / (tx * tx + ty * ty))), px = ax + t * tx, py = ay + t * ty, d = Math.hypot(px, py);
      if (d < best) { best = d; bL = y0 + t * (y1 - y0); bs = (tx * (-py) - ty * (-px)) < 0 ? 1 : -1; }   // cell vector = -p; right of the NE-going arc = SE
    }
    if (best <= 420) { Lc[r * W + c] = bL; Dc[r * W + c] = bs * best; }
  }
}

// ======================================================= ALONG-ARC PRIOR =======================================================
const FM = J('sources/flight-manoeuvre.json'), FAMS = Object.keys(FM.families), lnN = Math.log(15);
let bicMin = Infinity; for (const f of FAMS) for (const m of FM.families[f].by_mode) bicMin = Math.min(bicMin, m.bic);
const interpDesc = (pts, x) => { if (x >= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (x >= pts[i][0]) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; return y0 + (y1 - y0) * (x - x0) / (x1 - x0); } return pts[pts.length - 1][1]; };
function famP(fam, L) { return Object.values(FM.profiles[fam]).reduce((s, P) => { if (L > P[0].L + 1e-9 || L < P.at(-1).L - 1e-9) return s;
  return s + Math.exp(-(interpDesc(P.map(p => [p.L, p.chi2]), L) + FM.families[fam].k * lnN - bicMin) / 2); }, 0); }
function trackAt(L) {   // route track at the arc from the best-weighted profile fit there (as src/glide-band.js)
  let best = null;
  for (const f of FAMS) for (const P of Object.values(FM.profiles[f])) { if (L > P[0].L || L < P.at(-1).L) continue;
    let k = 0; while (k < P.length - 2 && P[k + 1].L > L) k++;
    const a = P[k], b = P[k + 1], u = (a.L - L) / (a.L - b.L), s = a.chi2 + u * (b.chi2 - a.chi2) + FM.families[f].k * lnN;
    if (!best || s < best.s) best = { s, trk: a.end_track_deg + u * (b.end_track_deg - a.end_track_deg) }; }
  return best ? best.trk : 180;
}
// check: reproduce the published along-arc factors (0.25 deg) from the profiles
const chk = FM.along_arc.lat.map((l, i) => FAMS.map(f => [famP(f, l), FM.along_arc.factors[f][i]]));
const reproErr = Math.max(...chk.flat().map(([a, b]) => Math.abs(a - b) / Math.max(1e-3, b)));

// published estimates on our grid, exactly as src/residual.js builds them (only inside its box)
function publishedPrior() {
  const RCFG = J('sources/residual-config.json'), out = new Float64Array(N), kmB = (lo1, la1, lo2, la2) => { const x = (lo2 - lo1) * Math.cos((la1 + la2) / 2 * rad), y = la2 - la1; return Math.hypot(x, y) * 111.2; };
  const rLat = r => RB[3] - (r + 0.5) * STEP, rLon = c => RB[0] + (c + 0.5) * STEP;
  for (const comp of RCFG.components) {
    const g = new Float64Array(RW * RH);
    if (comp.type === 'arc_band') { const arc = J('layers/' + comp.arc_file).features.find(f => f.properties.layer === comp.arc_layer).geometry.coordinates;
      const sig = comp.sigma_nm * 1.852, [ls, ln] = comp.lat_range, edge = comp.edge_deg || 0.25, soft = la => { const a = (la - ls) / edge, b = (ln - la) / edge; return Math.min(1, Math.max(0, Math.min(a, b) + 0.5)); };
      for (let r = 0; r < RH; r++) { const la = rLat(r), wl = soft(la); if (!wl) continue; const near = arc.filter(([, a]) => Math.abs(a - la) < 1.5);
        for (let c = 0; c < RW; c++) { const lo = rLon(c); let d = Infinity; for (const [x, y] of near) d = Math.min(d, kmB(lo, la, x, y)); if (d < 5 * sig) g[r * RW + c] = wl * Math.exp(-0.5 * (d / sig) ** 2) * Math.cos(la * rad); } }
    } else { const sig = comp.sigma_km; for (let r = 0; r < RH; r++) { const la = rLat(r); for (let c = 0; c < RW; c++) { const d = kmB(rLon(c), la, comp.lon, comp.lat); if (d < 5 * sig) g[r * RW + c] = Math.exp(-0.5 * (d / sig) ** 2) * Math.cos(la * rad); } } }
    const s = g.reduce((a, b) => a + b, 0); for (let i = 0; i < g.length; i++) if (g[i]) out[(RR0 + ((i / RW) | 0)) * W + RC0 + (i % RW)] += comp.weight * g[i] / s;
  }
  const t = out.reduce((a, b) => a + b, 0); for (let i = 0; i < N; i++) out[i] /= t; return out;
}

// along-arc weight vectors on the start-point grid
function startGrid(range, step) { const Ls = []; for (let l = range[1]; l >= range[0] - 1e-9; l -= step) Ls.push(+l.toFixed(4)); return Ls; }
let PUB2D = null; const pub2d = () => PUB2D || (PUB2D = publishedPrior());
function alongArcWeights(kind, Ls, step) {
  if (kind === 'manoeuvre_bic') return Ls.map(L => FAMS.reduce((s, f) => s + famP(f, L), 0));
  if (kind === 'route_only') return Ls.map(L => famP('none', L));
  if (kind === 'published_marginal') { const P = pub2d(), w = Ls.map(() => 0);
    for (let i = 0; i < N; i++) if (P[i] && !isNaN(Lc[i])) { const k = Math.round((Ls[0] - Lc[i]) / step); if (k >= 0 && k < Ls.length) w[k] += P[i]; } return w; }
  throw new Error('along_arc.prior ' + kind);
}

// ======================================================= KERNELS =======================================================
// K(name, start) -> list of [cell, value], normalised to 1 over the grid (cell area ~ cos lat); local flat-earth distances
function kernelCells(name, lon0, lat0, trk) {
  const R = { dstg: 15 + 4 * 30, fpr: 5 * 9.7, ahead100: 100, any100: 100, any140: 140 }[name] * NMKM;
  if (!R) throw new Error('kernel ' + name);
  const dLat = R / KY + STEP, dLon = R / (KX * Math.cos((Math.abs(lat0) + dLat) * rad)) + STEP, st = Math.sin(trk * rad), ct = Math.cos(trk * rad);
  const r0 = Math.max(0, Math.floor((N0 - (lat0 + dLat)) / STEP)), r1 = Math.min(H - 1, Math.ceil((N0 - (lat0 - dLat)) / STEP));
  const c0 = Math.max(0, Math.floor((lon0 - dLon - W0) / STEP)), c1 = Math.min(W - 1, Math.ceil((lon0 + dLon - W0) / STEP));
  const out = []; let tot = 0;
  for (let r = r0; r <= r1; r++) { const la = cLat(r), a = Math.cos(la * rad), cl = Math.cos((la + lat0) / 2 * rad);
    for (let c = c0; c <= c1; c++) { const x = (cLon(c) - lon0) * KX * cl, y = (la - lat0) * KY, d = Math.hypot(x, y) / NMKM; let v = 0;
      if (name === 'dstg') v = d <= 15 ? 1 : d <= 135 ? Math.exp(-0.5 * ((d - 15) / 30) ** 2) : 0;
      else if (name === 'fpr') v = d <= 48.5 ? Math.exp(-0.5 * (d / 9.7) ** 2) : 0;
      else if (name === 'ahead100') { const al = (x * st + y * ct) / NMKM, cr = (x * ct - y * st) / NMKM; v = al >= 0 && al <= 100 && Math.abs(cr) <= 33 ? 1 : 0; }
      else v = d <= (name === 'any100' ? 100 : 140) ? 1 : 0;
      if (v > 0) { v *= a; out.push(r * W + c, v); tot += v; } } }
  for (let i = 1; i < out.length; i += 2) out[i] /= tot;
  return out;
}
// prior grids for (kernel, weight vector) pairs, computed together per kernel (one pass over the start points)
const PRIOR_CACHE = new Map();
function priorGrid(kernel, aa) {
  const key = `${kernel}|${aa.prior}|${aa.lat_range}|${aa.step_deg}`; if (PRIOR_CACHE.has(key)) return PRIOR_CACHE.get(key);
  const Ls = startGrid(aa.lat_range, aa.step_deg), w = alongArcWeights(aa.prior, Ls, aa.step_deg), ws = w.reduce((a, b) => a + b, 0), out = new Float64Array(N);
  Ls.forEach((L, i) => { if (!w[i]) return; const lo = arcLon(L) ?? arcLon(L - 0.06), K = kernelCells(kernel, lo, L, kernel === 'ahead100' ? trackAt(L) : 0);
    for (let j = 0; j < K.length; j += 2) out[K[j]] += w[i] / ws * K[j + 1]; });
  PRIOR_CACHE.set(key, out); return out;
}

// ======================================================= EVIDENCE FACTORS (1-D in L) =======================================================
const DR = J('sources/drift-results.json').rows.map(r => [r.lat, r.posterior]).sort((a, b) => b[0] - a[0]);
const AE = J('sources/aerial-2014.json').rows.slice().sort((a, b) => b.lat - a.lat);
const SI = J('sources/sightings.json').tests, HY = J('sources/hydro-arc.json').rows;
const BAR = (() => { const P = J('sources/barnacle-match.json').paths_scored.filter(r => r.scores['5 Apr']), band = l => Math.floor(-l / 2.5), tot = {}, good = {};
  for (const r of P) { const b = band(r.lat); tot[b] = (tot[b] || 0) + 1; if (r.scores['5 Apr'].rmse < 1) good[b] = (good[b] || 0) + 1; }
  const share = b => (good[b] || 0) / (tot[b] || 1), m = Math.max(...Object.keys(tot).map(share)); return l => 0.5 + 0.5 * share(band(l)) / m; })();
const clampL = l => Math.max(-40, Math.min(-20, l));
function factorFns(F) {
  const fns = {};
  if (F.drift.on) { const m = Math.max(...DR.map(r => r[1])); fns.drift = l => (Math.max(F.drift.floor, interpDesc(DR, clampL(l))) / m) ** F.drift.beta; }
  if (F.aerial.on) { const col = 'missed_pod_' + F.aerial.pod; if (!(col in AE[0])) throw new Error('aerial pod ' + F.aerial.pod); const pts = AE.map(r => [r.lat, r[col]]); fns.aerial = l => interpDesc(pts, clampL(l)); }
  for (const k of ['french', 'radar']) if (F[k].on) { const T = SI.find(t => t.id === F[k].test), pts = T.by_lat.map(b => [b.lat, b.share]).sort((a, b) => b[0] - a[0]), m = Math.max(...pts.map(p => p[1]));
    fns[k] = l => { const s = l > pts[0][0] || l < pts.at(-1)[0] ? 0 : interpDesc(pts, l); return 1 - F[k].if_debris + F[k].if_debris * s / m; }; }
  if (F.barnacle.on) fns.barnacle = BAR;
  if (F.sound.on) fns.sound = l => { const r = HY.reduce((m, x) => Math.abs(x.lat - l) < Math.abs(m.lat - l) ? x : m); return r.couples_well && r.fast.recorded >= 0.99 && !r.fast.heard.length ? 0.5 : 1; };
  return fns;
}
// tabulate the product on a 0.01 deg L grid
function evidenceGrid(F) {
  const fns = factorFns(F), tab = new Float64Array(2201); for (let k = 0; k <= 2200; k++) { const l = -20 - k * 0.01; tab[k] = Object.values(fns).reduce((p, f) => p * f(l), 1); }
  const out = new Float64Array(N); for (let i = 0; i < N; i++) { if (isNaN(Lc[i])) continue; const k = Math.round((-20 - Lc[i]) / 0.01); out[i] = tab[Math.max(0, Math.min(2200, k))]; }
  return { grid: out, fns };
}

// ======================================================= SEARCH COVERAGE (cached) =======================================================
const CACHE_J = path.join(ROOT, 'data', 'combined-cover.json'), CACHE_B = path.join(ROOT, 'data', 'combined-cover.bin');
const COVER_KEYS = ['atsbN', 'atsbL', 'farKm', 'oi18', 'oi18u', 'oi25', 'gap', 'steep', 'auvsas'];
function buildCover(SC) {
  const t0 = Date.now(), K = 8, fineBox = [RB[0], RB[1], RB[0] + RW * STEP, RB[1] + RH * STEP], fs_ = STEP / K, L = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'layers', f)));
  const polys = (fc, kinds) => fc.features.filter(f => /Polygon/.test(f.geometry.type) && (!kinds || kinds.includes(f.properties.kind))).map(f => f.geometry);
  const C = Object.fromEntries(COVER_KEYS.map(k => [k, new Float32Array(RW * RH)]));
  // 2014-17: covered fraction, the steepest lpd_km2 as LPD (identical to src/residual.js)
  const { W: fw, H: fh, grid } = rasterise(polys(L('atsb-2014-2017-all-coverage.geojson')), fineBox, fs_);
  const SH = J('data/bathy/slope.json'), SL = new Float32Array(fs.readFileSync(path.join(ROOT, 'data/bathy/slope.f32')).buffer.slice(0)), px = [];
  for (let r = 0; r < fh; r++) { const la = RB[3] - (r + 0.5) * fs_, sr = Math.floor((SH.north - la) / SH.cellsize), a = (fs_ * 111.32) * (fs_ * 111.32 * Math.cos(la * rad));
    for (let c = 0; c < fw; c++) { if (!grid[r * fw + c]) continue; const lo = RB[0] + (c + 0.5) * fs_, sc = Math.floor((lo - SH.west) / SH.cellsize);
      px.push([r * fw + c, sr >= 0 && sr < SH.nrows && sc >= 0 && sc < SH.ncols ? SL[sr * SH.ncols + sc] : 0, a]); } }
  px.sort((p, q) => q[1] - p[1]); const lpd = new Set(); let acc = 0; for (const [k, , a] of px) { if (acc >= SC.atsb.lpd_km2) break; lpd.add(k); acc += a; }
  for (const [k] of px) { const r = (k / fw) | 0, c = k % fw, cell = ((r / K) | 0) * RW + ((c / K) | 0); if (lpd.has(k)) C.atsbL[cell] += 1 / (K * K); else C.atsbN[cell] += 1 / (K * K); }
  // AUV + SAS (to leave the far-range band out where another sonar covered it)
  const { grid: other } = rasterise(['atsb-2014-2017-auv-sss-traced.geojson', 'atsb-2014-2017-sas-dhj-traced.geojson', 'atsb-2014-2017-sas-gophoenix-traced.geojson'].flatMap(f => polys(L(f))), fineBox, fs_);
  C.auvsas.set(coarsen(other, fw, fh, K).frac);
  // far-range band: edges of the official deep-tow outline running along the line direction
  const dt = L('atsb-2014-2017-deeptow-sss.geojson').features[0].geometry, FB = SC.far_band, stat = { edge_km: 0, kept_km: 0, other_sonar_km: 0, short_ring_km: 0, off_bearing_km: 0 };
  for (const poly of dt.coordinates) for (const [ri, ring] of poly.entries()) {
    let sa = 0, per = 0; for (let i = 1; i < ring.length; i++) { sa += (ring[i][0] - ring[i - 1][0]) * (ring[i][1] + ring[i - 1][1]); per += Math.hypot((ring[i][0] - ring[i - 1][0]) * KX * Math.cos(ring[i][1] * rad), (ring[i][1] - ring[i - 1][1]) * KY); }
    // sa < 0: counter-clockwise ring, its inside is on the left. Exterior ring: band on the ring's inside; hole: on its outside.
    const leftIsCovered = (sa < 0) === (ri === 0);
    for (let i = 1; i < ring.length; i++) {
      const [x0, y0] = ring[i - 1], [x1, y1] = ring[i], cl = Math.cos((y0 + y1) / 2 * rad), dx = (x1 - x0) * KX * cl, dy = (y1 - y0) * KY, len = Math.hypot(dx, dy);
      if (!len) continue; stat.edge_km += len;
      if (per < FB.min_ring_km) { stat.short_ring_km += len; continue; }
      const brg = ((Math.atan2(dx, dy) / rad) + 360) % 180; if (brg < FB.bearing_deg[0] || brg >= FB.bearing_deg[1]) { stat.off_bearing_km += len; continue; }
      const s = leftIsCovered ? 1 : -1, nx = -dy / len * s, ny = dx / len * s;           // unit normal pointing into the covered side
      const off = FB.width_m / 2000, mx = (x0 + x1) / 2 + nx * off / (KX * cl), my = (y0 + y1) / 2 + ny * off / KY;
      const fc = Math.floor((mx - RB[0]) / fs_), fr = Math.floor((RB[3] - my) / fs_); if (fc < 0 || fr < 0 || fc >= fw || fr >= fh) continue;
      if (other[fr * fw + fc]) { stat.other_sonar_km += len; continue; }
      C.farKm[((fr / K) | 0) * RW + ((fc / K) | 0)] += len; stat.kept_km += len;
    }
  }
  for (const k of Object.keys(stat)) stat[k] = Math.round(stat[k]);
  const frac = (fc, kinds) => coarsen(rasterise(polys(fc, kinds), fineBox, fs_).grid, fw, fh, K).frac;
  C.oi18.set(frac(L('oi-2018-coverage-traced.geojson'), ['covered'])); C.oi18u.set(frac(L('oi-2018-coverage-traced.geojson'), ['reported-unmapped']));
  C.oi25.set(frac(L('oi-2025-ship.geojson'))); C.gap.set(frac(L('atsb-2014-2017-gaps.geojson'))); C.steep.set(frac(L('steep-patches.geojson')));
  const meta = { built: new Date().toISOString(), RW, RH, box: RB, cell: STEP, keys: COVER_KEYS, lpd_km2_placed: Math.round(acc), far_band_params: { bearing_deg: FB.bearing_deg, min_ring_km: FB.min_ring_km, probe_m: FB.width_m / 2 }, far_band_edges_km: stat, seconds: (Date.now() - t0) / 1000 };
  const buf = Buffer.alloc(COVER_KEYS.length * RW * RH * 4); COVER_KEYS.forEach((k, j) => Buffer.from(C[k].buffer).copy(buf, j * RW * RH * 4));
  fs.writeFileSync(CACHE_B, buf); fs.writeFileSync(CACHE_J, JSON.stringify(meta, null, 1)); console.log('coverage cache built in', meta.seconds, 's', JSON.stringify(stat));
  return { C, meta };
}
function loadCover(SC) {
  const want = { bearing_deg: SC.far_band.bearing_deg, min_ring_km: SC.far_band.min_ring_km, probe_m: SC.far_band.width_m / 2 };
  if (!flag('--rebuild') && fs.existsSync(CACHE_J) && fs.existsSync(CACHE_B)) { const meta = JSON.parse(fs.readFileSync(CACHE_J));
    if (JSON.stringify(meta.far_band_params) === JSON.stringify(want) && meta.lpd_km2_placed >= SC.atsb.lpd_km2 - 1) { const b = fs.readFileSync(CACHE_B), C = {};
      COVER_KEYS.forEach((k, j) => { C[k] = new Float32Array(b.buffer.slice(b.byteOffset + j * RW * RH * 4, b.byteOffset + (j + 1) * RW * RH * 4)); }); return { C, meta }; } }
  return buildCover(SC);
}

// survival and per-campaign detection on the full grid
function survival(SC, C) {
  const surv = new Float64Array(N).fill(1), eff = { atsb: new Float32Array(N), oi18: new Float32Array(N), oi18u: new Float32Array(N), oi25: new Float32Array(N) }, farF = new Float32Array(N);
  for (let rr = 0; rr < RH; rr++) { const r = RR0 + rr, a = cellKm2(r);
    for (let cc = 0; cc < RW; cc++) { const j = rr * RW + cc, i = r * W + RC0 + cc;
      const fF = SC.far_band.on ? Math.min(C.atsbN[j], C.farKm[j] * SC.far_band.width_m / 1000 / a) : 0; farF[i] = fF;
      eff.atsb[i] = SC.atsb.pod * (C.atsbN[j] - fF) + (SC.far_band.on ? SC.far_band.pod : 0) * fF + SC.atsb.pod_lpd * C.atsbL[j];
      eff.oi18[i] = SC.oi2018.pod * C.oi18[j]; eff.oi18u[i] = SC.oi2018_unmapped.on ? SC.oi2018_unmapped.pod * C.oi18u[j] : 0; eff.oi25[i] = SC.oi2025.pod * C.oi25[j];
      surv[i] = (1 - eff.atsb[i]) * (1 - eff.oi18[i]) * (1 - eff.oi18u[i]) * (1 - eff.oi25[i]); } }
  return { surv, eff, farF };
}

// ======================================================= ONE RUN =======================================================
function run(cfg, COV) {
  const aa = cfg.along_arc, eof = cfg.end_of_flight;
  let prior;
  if (aa.prior === 'published_2d') prior = pub2d();
  else { const U = priorGrid(eof.unpiloted, aa), P = eof.w_unpiloted < 1 ? priorGrid(eof.piloted, aa) : null, m = eof.mix_fpr || 0, UF = m > 0 ? priorGrid('fpr', aa) : null; prior = new Float64Array(N);
    for (let i = 0; i < N; i++) prior[i] = eof.w_unpiloted * (m > 0 ? (1 - m) * U[i] + m * UF[i] : U[i]) + (P ? (1 - eof.w_unpiloted) * P[i] : 0); }
  const { grid: ev } = evidenceGrid(cfg.factors), { surv, eff, farF } = survival(cfg.searches, COV.C);
  const pe = new Float64Array(N); let tpe = 0; for (let i = 0; i < N; i++) { pe[i] = prior[i] * (isNaN(Lc[i]) ? 0 : ev[i]); tpe += pe[i]; }
  for (let i = 0; i < N; i++) pe[i] /= tpe;
  const post = new Float64Array(N); let left = 0; for (let i = 0; i < N; i++) { post[i] = pe[i] * surv[i]; left += post[i]; } for (let i = 0; i < N; i++) post[i] /= left;
  // sequential removal per campaign (as residual.js) and where the probability sits
  const removed = {}; { const s = new Float64Array(N).fill(1); for (const k of ['atsb', 'oi18', 'oi18u', 'oi25']) { let m = 0; for (let i = 0; i < N; i++) { m += pe[i] * s[i] * eff[k][i]; s[i] *= 1 - eff[k][i]; } removed[k] = m; } }
  const inside = { atsb: [0, 0], oi18: [0, 0], oi25: [0, 0], never: [0, 0], far_band: [0, 0], gaps_2014_17: [0, 0] };
  for (let rr = 0; rr < RH; rr++) for (let cc = 0; cc < RW; cc++) { const j = rr * RW + cc, i = (RR0 + rr) * W + RC0 + cc, C = COV.C;
    const fa = C.atsbN[j] + C.atsbL[j], f18 = C.oi18[j] + (cfg.searches.oi2018_unmapped.on ? C.oi18u[j] : 0), f25 = C.oi25[j];
    for (const [k, f] of [['atsb', fa], ['oi18', Math.min(1, f18)], ['oi25', f25], ['never', (1 - fa) * (1 - Math.min(1, f18)) * (1 - f25)], ['far_band', farF[i]], ['gaps_2014_17', C.gap[j]]]) { inside[k][0] += pe[i] * f; inside[k][1] += post[i] * f; } }
  // outside the residual box nothing was searched
  let peIn = 0, poIn = 0; for (let rr = 0; rr < RH; rr++) for (let cc = 0; cc < RW; cc++) { const i = (RR0 + rr) * W + RC0 + cc; peIn += pe[i]; poIn += post[i]; }
  inside.never[0] += 1 - peIn; inside.never[1] += 1 - poIn;
  return { prior, pe, post, surv, farF, missed: left, removed, inside, ev };
}

// ---- highest-density levels and areas
const AREA = new Float64Array(H).map((_, r) => cellKm2(r));
function hpd(post) { const dens = new Float64Array(N); const idx = []; for (let i = 0; i < N; i++) if (post[i] > 1e-14) { dens[i] = post[i] / AREA[(i / W) | 0]; idx.push(i); }
  idx.sort((a, b) => dens[b] - dens[a]);
  const out = {}; let acc = 0, area = 0, k = 0; for (const q of [0.5, 0.8, 0.95]) { while (acc < q && k < idx.length) { acc += post[idx[k]]; area += AREA[(idx[k] / W) | 0]; k++; } out[q] = { km2: Math.round(area), density: dens[idx[k - 1]] }; } return out; }

// ---- leads: greedy non-overlapping windows with the most posterior mass
function leads(post, LD) {
  const R = LD.rows, Cc = LD.cols, P = new Float64Array((W + 1) * (H + 1));
  for (let r = 0; r < H; r++) { let row = 0; for (let c = 0; c < W; c++) { row += post[r * W + c]; P[(r + 1) * (W + 1) + c + 1] = P[r * (W + 1) + c + 1] + row; } }
  const sum = (r, c) => P[(r + R) * (W + 1) + c + Cc] - P[r * (W + 1) + c + Cc] - P[(r + R) * (W + 1) + c] + P[r * (W + 1) + c];
  const cand = []; let mx = 0; for (let r = 0; r + R <= H; r++) for (let c = 0; c + Cc <= W; c++) { const s = sum(r, c); if (s > mx) mx = s; if (s > 1e-6) cand.push([s, r, c]); }
  cand.sort((a, b) => b[0] - a[0]); const pick = [];
  for (const [s, r, c] of cand) { if (pick.length >= LD.n) break; if (pick.some(p => sepKm(p, { r, c }) < (LD.min_sep_km || 0) || (Math.abs(p.r - r) < R && Math.abs(p.c - c) < Cc))) continue; pick.push({ r, c, mass: s }); }
  return pick;
}
const sepKm = (a, b) => Math.hypot((a.c - b.c) * STEP * KX * Math.cos(cLat(a.r) * rad), (a.r - b.r) * STEP * KY);
const overlap = (a, b, LD) => sepKm(a, b) <= LD.keep_km;

// ======================================================= MAIN =======================================================
(async () => {
  const t0 = Date.now();
  console.log(`grid ${W} x ${H} cells of ${STEP} deg; route-profile reproduction error vs flight-manoeuvre.json ${(100 * reproErr).toFixed(2)}%`);
  const COV = loadCover(CFG0.searches);
  if (flag('--global')) { require('./global-sens')({ run, COV, CFG0, merge, N, W, H, N0, W0, S0, E0, STEP, Lc, Dc, cellKm2, NMKM, hpd, flag }); return; }
  const D = run(CFG0, COV);
  const LD = CFG0.leads, picks = leads(D.post, LD), H0 = hpd(D.post);
  console.log(`default: P(missed by every search) ${D.missed.toFixed(4)}; HPD km2 50/80/95: ${H0[0.5].km2}/${H0[0.8].km2}/${H0[0.95].km2}`);

  // ---- sonar flags and contacts for the leads
  const SS = J('sources/sonar-scan.json'), TRI = Object.fromEntries(J('sources/sonar-scan-triage.json').flags.map(f => [f.rank, f]));
  const flags = SS.candidates.map(c => ({ rank: c.rank, lat: c.lat, lon: c.lon, size_m: c.maxDim_m, mosaic: c.mosaic, label: TRI[c.rank] ? TRI[c.rank].label : 'not triaged (rank > 40)' }));
  const contacts = J('layers/sonar-contacts-2014-17.geojson').features.map(f => ({ id: f.properties.contact_id, cls: f.properties.class, lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] }));
  const km = (la1, lo1, la2, lo2) => Math.hypot((lo2 - lo1) * KX * Math.cos((la1 + la2) / 2 * rad), (la2 - la1) * KY);
  const { fns } = evidenceGrid(CFG0.factors), { C } = COV;
  const ri = (r, c) => { const rr = r - RR0, cc = c - RC0; return rr >= 0 && cc >= 0 && rr < RH && cc < RW ? rr * RW + cc : -1; };
  const U = priorGrid(CFG0.end_of_flight.unpiloted, CFG0.along_arc), u = CFG0.end_of_flight.w_unpiloted;
  function describe(p, k) {
    const { r, c } = p; let area = 0, pe = 0, po = 0, sv = 0, unp = 0, pr = 0; const cov = { atsb: 0, atsb_lpd: 0, far_band: 0, oi18: 0, oi25: 0, gap: 0, steep: 0 };
    for (let y = r; y < r + LD.rows; y++) for (let x = c; x < c + LD.cols; x++) { const i = y * W + x, a = cellKm2(y), j = ri(y, x); area += a; pe += D.pe[i]; po += D.post[i]; sv += D.surv[i] * a; unp += u * U[i]; pr += D.prior[i];
      if (j >= 0) { cov.atsb += (C.atsbN[j] + C.atsbL[j]) * a; cov.atsb_lpd += C.atsbL[j] * a; cov.far_band += D.farF[i] * a; cov.oi18 += C.oi18[j] * a; cov.oi25 += C.oi25[j] * a; cov.gap += C.gap[j] * a; cov.steep += C.steep[j] * a; } }
    const la = N0 - (r + LD.rows / 2) * STEP, lo = W0 + (c + LD.cols / 2) * STEP, ci = Math.round(r + LD.rows / 2) * W + Math.round(c + LD.cols / 2), L = Lc[ci], d = Dc[ci];
    const nf = flags.map(f => ({ ...f, km: km(la, lo, f.lat, f.lon) })).sort((a, b) => a.km - b.km)[0], nc = contacts.map(f => ({ ...f, km: km(la, lo, f.lat, f.lon) })).sort((a, b) => a.km - b.km)[0];
    const facs = Object.fromEntries(Object.entries(fns).map(([n, f]) => [n, +f(L).toFixed(3)]));
    return { rank: k + 1, centre: { lat: +la.toFixed(3), lon: +lo.toFixed(3) }, bbox: [+(W0 + c * STEP).toFixed(2), +(N0 - (r + LD.rows) * STEP).toFixed(2), +(W0 + (c + LD.cols) * STEP).toFixed(2), +(N0 - r * STEP).toFixed(2)],
      area_km2: Math.round(area), share_of_posterior: +po.toFixed(4), share_of_prior_with_evidence: +pe.toFixed(5), density_vs_mean: +(po / area / (1 / totalArea())).toFixed(1),
      arc_lat: +L.toFixed(2), from_arc_km: +d.toFixed(1), from_arc_nm: +(d / NMKM).toFixed(1), side: d >= 0 ? 'south-east' : 'north-west',
      mean_survive: +(sv / area).toFixed(3), unpiloted_share_of_prior: +(unp / pr).toFixed(2),
      covered_km2: Object.fromEntries(Object.entries(cov).map(([k2, v]) => [k2, Math.round(v)])), factors_at_L: facs,
      nearest_flag: nf ? { rank: nf.rank, label: nf.label, lat: nf.lat, lon: nf.lon, km: +nf.km.toFixed(1) } : null, nearest_contact: nc ? { id: nc.id, class: nc.cls, km: +nc.km.toFixed(1) } : null };
  }
  let TA = 0; const totalArea = () => TA || (TA = (() => { let a = 0; for (let i = 0; i < N; i++) if (D.post[i] > 0) a += cellKm2((i / W) | 0); return a; })());
  const LEADS = picks.map(describe);
  // best window per arc-latitude band (so places outside the top 10 are visible too)
  const BANDS = [[-20, -30], [-30, -33], [-33, -36.5], [-36.5, -41.5]];
  const BYBAND = BANDS.map(([a, b]) => { const m = new Float64Array(N); for (let i = 0; i < N; i++) if (Lc[i] <= a && Lc[i] > b) m[i] = D.post[i];
    let band = 0; for (let i = 0; i < N; i++) band += m[i]; const p = leads(m, { ...LD, n: 1 })[0]; return { band: `${-a}-${-b} S`, band_share_of_posterior: +band.toFixed(4), best: p ? describe(p, 0) : null }; });
  for (const l of [...LEADS, ...BYBAND.map(b => b.best).filter(Boolean)]) l.status = l.covered_km2.atsb > 0.5 * l.area_km2 ? `2014-17 sonar (${Math.round(100 * l.covered_km2.atsb / l.area_km2)}% of it)` : l.covered_km2.oi18 > 0.5 * l.area_km2 ? `Ocean Infinity 2018 (${Math.round(100 * l.covered_km2.oi18 / l.area_km2)}%)` : l.covered_km2.oi25 > 0.5 * l.area_km2 ? `2025-26 proxy (${Math.round(100 * l.covered_km2.oi25 / l.area_km2)}%)` : `never searched (${Math.round(100 * (1 - (l.covered_km2.atsb + l.covered_km2.oi18 + l.covered_km2.oi25) / l.area_km2))}% unsearched)`;

  // ---- along-arc marginals (0.25 deg bins of the cell's arc latitude)
  const bins = []; for (let l = -20; l >= -41.5; l -= 0.25) bins.push(+l.toFixed(2));
  const marg = g => { const v = bins.map(() => 0); for (let i = 0; i < N; i++) if (g[i] && !isNaN(Lc[i])) { const k = Math.floor((-20 - Lc[i]) / 0.25); if (k >= 0 && k < v.length) v[k] += g[i]; } const s = v.reduce((a, b) => a + b, 0); return v.map(x => x / s); };
  const priorN = (() => { const s = D.prior.reduce((a, b) => a + b, 0); return D.prior.map(x => x / s); })();
  // across-arc: share of the posterior by distance band
  const DB = [[0, 25], [25, 40], [40, 70], [70, 100], [100, 999]], byD = g => DB.map(([a, b]) => { let s = 0; for (let i = 0; i < N; i++) { const d = Math.abs(Dc[i]) / NMKM; if (g[i] && d >= a && d < b) s += g[i]; } return +s.toFixed(4); });

  // ---- flag #33: posterior density at the point vs searched cells
  const F33 = { lat: -34.3572, lon: 93.31691 }, r33 = Math.floor((N0 - F33.lat) / STEP), c33 = Math.floor((F33.lon - W0) / STEP), i33 = r33 * W + c33, j33 = ri(r33, c33), a33 = cellKm2(r33);
  const sq = CFG0.searches, survBand = (1 - (sq.far_band.on ? sq.far_band.pod : sq.atsb.pod)) * (1 - sq.oi2018.pod * C.oi18[j33]) * (1 - sq.oi2025.pod * C.oi25[j33]);
  const dens = []; for (let rr = 0; rr < RH; rr++) for (let cc = 0; cc < RW; cc++) { const j = rr * RW + cc; if (C.atsbN[j] + C.atsbL[j] >= 0.5) { const i = (RR0 + rr) * W + RC0 + cc; dens.push(D.post[i] / cellKm2(RR0 + rr)); } }
  dens.sort((a, b) => a - b); const med = dens[dens.length >> 1], pct = x => +(100 * dens.filter(v => v <= x).length / dens.length).toFixed(1);
  const d33cell = D.post[i33] / a33, d33band = D.pe[i33] / a33 * survBand / D.missed;
  const flag33 = { position: F33, arc_lat: +Lc[i33].toFixed(2), from_arc_km: +Dc[i33].toFixed(1), cell_far_band_fraction: +D.farF[i33].toFixed(3), cell_survive: +D.surv[i33].toFixed(3), survive_inside_band: +survBand.toFixed(3),
    density_cell_vs_median_searched: +(d33cell / med).toFixed(2), density_in_band_vs_median_searched: +(d33band / med).toFixed(2), percentile_cell_among_searched: pct(d33cell), percentile_band_among_searched: pct(d33band),
    density_in_band_vs_95hpd_threshold: +(d33band / H0[0.95].density).toFixed(2), density_in_band_vs_50hpd_threshold: +(d33band / H0[0.5].density).toFixed(2),
    posterior_in_a_1km2_patch_of_band: +(d33band * 1).toExponential(2), searched_cells_counted: dens.length,
    in_top_leads: LEADS.some(l => F33.lon >= l.bbox[0] && F33.lon <= l.bbox[2] && F33.lat >= l.bbox[1] && F33.lat <= l.bbox[3]) };

  // ---- sanity check against src/residual.js (same inputs: published 2-D prior, no evidence factors, no far band)
  const offF = Object.fromEntries(Object.keys(CFG0.factors).map(k => [k, { on: false }]));
  const SAN = run(merge(CFG0, { along_arc: { prior: 'published_2d' }, factors: offF, searches: { far_band: { on: false } } }), COV);
  const RES = J('web/residual.json');
  const sanity = { ours: { probability_searched_area_held: +(1 - SAN.missed).toFixed(4), removed: Object.fromEntries(Object.entries(SAN.removed).map(([k, v]) => [k, +v.toFixed(4)])), hpd_km2: Object.fromEntries(Object.entries(hpd(SAN.post)).map(([k, v]) => [k, v.km2])) },
    residual_js: { probability_searched_area_held: RES.probability_searched_area_held, removed: Object.fromEntries(RES.searches.map(s => [s.file, s.prior_removed])), hpd_km2: RES.hpd_km2 } };
  console.log('sanity vs residual.js:', JSON.stringify(sanity));

  // ---- sensitivity
  const V = [
    ['default', 'Default', {}],
    ['w0.5', 'No-pilot weight w = 0.5', { end_of_flight: { w_unpiloted: 0.5 } }], ['w0.7', 'w = 0.7', { end_of_flight: { w_unpiloted: 0.7 } }],
    ['w0.95', 'w = 0.95', { end_of_flight: { w_unpiloted: 0.95 } }], ['w1', 'w = 1 (no piloted glide)', { end_of_flight: { w_unpiloted: 1 } }],
    ['glide-any100', 'Piloted glide any direction 100 NM', { end_of_flight: { piloted: 'any100' } }], ['glide-any140', 'Piloted glide any direction 140 NM', { end_of_flight: { piloted: 'any140' } }],
    ['unpiloted-fpr', 'No-pilot kernel narrow (sd 9.7 NM)', { end_of_flight: { unpiloted: 'fpr' } }],
    ['route-only', 'Manoeuvre off (route fit, no event)', { along_arc: { prior: 'route_only' } }],
    ['lat20-40', 'Along-arc prior cut at 40 S', { along_arc: { lat_range: [-40, -20] } }],
    ['pub-marginal', 'Published estimates on the arc + our kernels (3 factors off)', { along_arc: { prior: 'published_marginal' }, factors: { drift: { on: false }, aerial: { on: false }, french: { on: false } } }],
    ['pub-2d', 'Published estimates as residual.js (3 factors off)', { along_arc: { prior: 'published_2d' }, factors: { drift: { on: false }, aerial: { on: false }, french: { on: false } } }],
    ['drift0', 'Drift off (beta 0)', { factors: { drift: { on: false } } }], ['drift0.1', 'Drift beta 0.1', { factors: { drift: { beta: 0.1 } } }],
    ['drift0.5', 'Drift beta 0.5', { factors: { drift: { beta: 0.5 } } }], ['drift1', 'Drift beta 1 (as published)', { factors: { drift: { beta: 1 } } }],
    ['aerial0.25', 'Aerial POD 0.25', { factors: { aerial: { pod: 0.25 } } }], ['aerial0.75', 'Aerial POD 0.75', { factors: { aerial: { pod: 0.75 } } }], ['aerial-off', 'Aerial search off', { factors: { aerial: { on: false } } }],
    ['french-off', 'French objects off', { factors: { french: { on: false } } }], ['french0.8', 'French objects q = 0.8', { factors: { french: { if_debris: 0.8 } } }], ['radar-on', 'French objects + radar box (q 0.5)', { factors: { radar: { on: true } } }],
    ['weak-off', 'Barnacle and sound off', { factors: { barnacle: { on: false }, sound: { on: false } } }],
    ['evidence-off', 'All evidence factors off', { factors: offF }],
    ['atsb0.9', '2014-17 POD 0.90', { searches: { atsb: { pod: 0.9 } } }], ['atsb0.99', '2014-17 POD 0.99', { searches: { atsb: { pod: 0.99 } } }], ['lpd0.6', 'Steep-ground POD 0.6', { searches: { atsb: { pod_lpd: 0.6 } } }],
    ['far0', 'Far-range band POD 0', { searches: { far_band: { pod: 0 } } }], ['far0.95', 'Far-range band POD 0.95 (= no band)', { searches: { far_band: { pod: 0.95 } } }],
    ['oi18-0.6', 'OI 2018 POD 0.6', { searches: { oi2018: { pod: 0.6 } } }], ['oi18-0.95', 'OI 2018 POD 0.95', { searches: { oi2018: { pod: 0.95 } } }], ['oi18u-on', 'OI 2018 north Site 4 counted', { searches: { oi2018_unmapped: { on: true } } }],
    ['oi25-0.5', 'OI 2025-26 POD 0.5', { searches: { oi2025: { pod: 0.5 } } }], ['oi25-0.95', 'OI 2025-26 POD 0.95', { searches: { oi2025: { pod: 0.95 } } }],
  ];
  const SENS = [];
  if (!flag('--no-sens')) for (const [id, label, patch] of V) {
    const cfg = merge(CFG0, patch), R = id === 'default' ? D : run(cfg, COV), pk = id === 'default' ? picks : leads(R.post, LD), h = hpd(R.post);
    const top = pk.map(p => ({ lat: +(N0 - (p.r + LD.rows / 2) * STEP).toFixed(2), lon: +(W0 + (p.c + LD.cols / 2) * STEP).toFixed(2), share: +p.mass.toFixed(4) }));
    SENS.push({ id, label, missed: +R.missed.toFixed(4), never_searched_share: +R.inside.never[1].toFixed(3), atsb_share: +R.inside.atsb[1].toFixed(3), hpd80_km2: h[0.8].km2, top10_mass: +pk.reduce((a, p) => a + p.mass, 0).toFixed(4), top1: top[0],
      default_leads_kept: picks.map(p => pk.some(q => overlap(p, q, LD))), _picks: pk, along: marg(R.post) });
    process.stdout.write(`${id} `);
  }
  console.log('');
  // --dump=<dir>: the posterior grid (Float32, row 0 = north) and every sensitivity run's along-arc marginal, for src/forecast.js
  if (flag('--dump')) { const dir = flag('--dump').split('=')[1] || path.join(ROOT, 'data'); fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'combined-post.f32'), Buffer.from(Float32Array.from(D.post).buffer));
    fs.writeFileSync(path.join(dir, 'combined-post.json'), JSON.stringify({ W, H, N0, W0, STEP, built: new Date().toISOString(), lat_bin_north_edge: bins,
      runs: SENS.map(s => ({ id: s.id, label: s.label, along: s.along.map(x => +x.toFixed(6)) })), arc_lat_cell: Array.from(Lc, v => isNaN(v) ? null : +v.toFixed(3)) }));
    console.log('dumped posterior to', dir); }
  const stability = LEADS.map((l, k) => ({ rank: l.rank, kept_in: SENS.filter(s => s.default_leads_kept[k]).length, of: SENS.length }));
  for (const [k, l] of LEADS.entries()) l.stays_in_top10 = `${stability[k].kept_in} of ${stability[k].of} runs`;

  // ---- write sources/combined.json
  const sh = o => Object.fromEntries(Object.entries(o).map(([k, [a, b]]) => [k, { prior_with_evidence: +a.toFixed(4), posterior: +b.toFixed(4) }]));
  const out = { meta: { built: new Date().toISOString().slice(0, 10), script: 'src/combined.js', write_up: 'sources/combined.md', status: 'DRAFT for review: not on the map. A model, not a finding.',
      grid: { box: CFG0.grid.box, cell_deg: STEP, cells: N }, route_profile_reproduction_max_rel_error: +reproErr.toFixed(4), coverage_cache: COV.meta, runtime_s: null },
    config: CFG0,
    result: { prob_missed_by_all_searches: +D.missed.toFixed(4), prob_found_if_there: +(1 - D.missed).toFixed(4),
      removed_by_campaign_prior_with_evidence: Object.fromEntries(Object.entries(D.removed).map(([k, v]) => [k, +v.toFixed(4)])),
      where_the_probability_is: sh(D.inside), hpd_km2: Object.fromEntries(Object.entries(H0).map(([k, v]) => [k, v.km2])),
      by_distance_from_arc_nm: { bands: DB.map(([a, b]) => b > 900 ? `>${a}` : `${a}-${b}`), prior: byD(priorN), prior_with_evidence: byD(D.pe), posterior: byD(D.post) },
      along_arc: { lat_bin_north_edge: bins, prior: marg(priorN).map(x => +x.toFixed(5)), prior_with_evidence: marg(D.pe).map(x => +x.toFixed(5)), posterior: marg(D.post).map(x => +x.toFixed(5)) },
      factors_on: Object.keys(fns) },
    leads: LEADS, best_by_band: BYBAND, flag33, sanity_vs_residual: sanity,
    sensitivity: SENS.map(({ _picks, along, default_leads_kept, ...s }) => ({ ...s, default_leads_in_top10: default_leads_kept.filter(Boolean).length })), lead_stability: stability };
  out.meta.runtime_s = Math.round((Date.now() - t0) / 1000);
  fs.writeFileSync(OUT_J, JSON.stringify(out, null, 1) + '\n');

  // ---- draft layer: HPD contours, leads, flag #33 check
  const { contours } = await import('d3-contour'), lic = 'CC BY 4.0', conf = 'A model, not a finding: only as good as the stated assumptions (src/combined.js CONFIG; sources/combined.md)';
  const dgrid = Array.from(D.post, (v, i) => v / cellKm2((i / W) | 0)), toLL = ([c, r]) => [+(W0 + c * STEP).toFixed(3), +(N0 - r * STEP).toFixed(3)], FE = [];
  for (const q of [0.95, 0.8, 0.5]) { const mp = contours().size([W, H]).thresholds([H0[q].density])(dgrid)[0];
    FE.push({ type: 'Feature', geometry: { type: 'MultiPolygon', coordinates: mp.coordinates.map(p => p.map(r => dp(r, 0.5).map(toLL)).filter(r => r.length >= 4)).filter(p => p.length) },
      properties: { layer: 'combined-draft', kind: 'hpd', level: q, area_km2: H0[q].km2, what: `Smallest area holding ${q * 100}% of the combined probability left after every search`, method: 'derived', confidence: conf, licence: lic } }); }
  for (const l of LEADS) { const [w, s, e, n] = l.bbox; FE.push({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [[[w, s], [e, s], [e, n], [w, n], [w, s]]] },
    properties: { layer: 'combined-draft', kind: 'lead', rank: l.rank, share_of_posterior: l.share_of_posterior, area_km2: l.area_km2, status: l.status, arc_lat: l.arc_lat, from_arc_nm: l.from_arc_nm, side: l.side, stays_in_top10: l.stays_in_top10,
      nearest_flag: l.nearest_flag ? `#${l.nearest_flag.rank} (${l.nearest_flag.label}) ${l.nearest_flag.km} km` : null, nearest_contact: l.nearest_contact ? `${l.nearest_contact.id} (class ${l.nearest_contact.class}) ${l.nearest_contact.km} km` : null,
      what: `Lead ${l.rank}: ${(100 * l.share_of_posterior).toFixed(2)}% of the combined probability left after every search`, method: 'derived', confidence: conf, licence: lic } }); }
  FE.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [F33.lon, F33.lat] }, properties: { layer: 'combined-draft', kind: 'flag-33-check', ...Object.fromEntries(Object.entries(flag33).filter(([k]) => k !== 'position')),
    what: 'Sonar re-scan flag #33 (far-range edge of the outermost deep-tow line): its combined-model density relative to the median searched cell', method: 'derived', confidence: conf, licence: lic } });
  fs.writeFileSync(OUT_LEADS, JSON.stringify({ type: 'FeatureCollection', features: FE }) + '\n');

  // ---- console summary
  console.log('where (prior with evidence / posterior):', JSON.stringify(sh(D.inside)));
  console.log('removed:', JSON.stringify(out.result.removed_by_campaign_prior_with_evidence));
  for (const l of LEADS) console.log(`#${l.rank} ${l.centre.lat} ${l.centre.lon} L ${l.arc_lat} d ${l.from_arc_nm} NM share ${(100 * l.share_of_posterior).toFixed(2)}% surv ${l.mean_survive} ${l.status} unp ${l.unpiloted_share_of_prior} kept ${l.stays_in_top10}`);
  console.log('flag33', JSON.stringify(flag33));
  for (const b of BYBAND) console.log('band', b.band, b.band_share_of_posterior, b.best && JSON.stringify({ c: b.best.centre, share: b.best.share_of_posterior, d: b.best.from_arc_nm, st: b.best.status, f: b.best.nearest_flag, ct: b.best.nearest_contact, fac: b.best.factors_at_L, unp: b.best.unpiloted_share_of_prior }));
  for (const s of out.sensitivity) console.log(s.id.padEnd(14), 'missed', s.missed, 'never', s.never_searched_share, 'atsb', s.atsb_share, 'hpd80', s.hpd80_km2, 'top1', JSON.stringify(s.top1), 'kept', s.default_leads_in_top10);

  // ---- figures
  await figures({ D, LEADS, H0, SENS, bins, marg, priorN, stability, flag33, F33, COV, contours });
  console.log('done in', out.meta.runtime_s, 's');
})().catch(e => { console.error(e); process.exit(1); });

// ======================================================= FIGURES (SVG -> PNG with sharp) =======================================================
async function figures({ D, LEADS, H0, SENS, bins, marg, priorN, stability, F33, contours }) {
  let sharp; try { sharp = require('sharp'); } catch { console.log('sharp not installed: no figures'); return; }
  const { PNG } = require('pngjs'); fs.mkdirSync(FIG, { recursive: true });
  const INK = '#0b0b0b', INK2 = '#52514e', MUTED = '#898781', SURF = '#fcfcfb', GRID = '#e4e3df', S1 = '#2a78d6', S2 = '#eb6834', S3 = '#1baf7a', S4 = '#eda100';
  const RAMP = ['#cde2fb', '#9ec5f4', '#6da7ec', '#3987e5', '#256abf', '#184f95', '#0d366b'].map(h => [1, 3, 5].map(k => parseInt(h.slice(k, k + 2), 16)));
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const font = 'font-family="Segoe UI, Arial, sans-serif"';
  const save = async (name, svg) => { if (process.env.SVG_DEBUG) fs.writeFileSync(path.join(FIG, name + ".svg"), svg); await sharp(Buffer.from(svg), { density: 144 }).png().toFile(path.join(FIG, name)); console.log('figure', path.join(FIG, name)); };

  // 1. map
  const view = [84, -42.6, 104, -24], c0 = Math.round((view[0] - W0) / STEP), c1 = Math.round((view[2] - W0) / STEP), r0 = Math.round((N0 - view[3]) / STEP), r1 = Math.round((N0 - view[1]) / STEP);
  const vw = c1 - c0, vh = r1 - r0, img = new PNG({ width: vw, height: vh }), lo = H0[0.95].density, hi = D.post.reduce((m, v, i) => Math.max(m, v / AREA[(i / W) | 0]), 0);
  for (let y = 0; y < vh; y++) for (let x = 0; x < vw; x++) { const i = (r0 + y) * W + c0 + x, d = D.post[i] / cellKm2(r0 + y), o = (y * vw + x) * 4;
    let col = [252, 252, 251]; if (D.surv[i] < 0.6) col = [236, 235, 231];
    if (d >= lo) { const t = Math.min(1, Math.log(d / lo) / Math.log(hi / lo)) * (RAMP.length - 1), a = Math.floor(t), b = Math.min(RAMP.length - 1, a + 1), u = t - a; col = RAMP[a].map((v, k) => Math.round(v + (RAMP[b][k] - v) * u)); }
    img.data.set([...col, 255], o); }
  const scaleX = Math.cos(33 * rad), MW = 760, sx = MW / (vw * scaleX), PX = lon => 60 + (lon - view[0]) / STEP * scaleX * sx, PY = lat => 70 + (view[3] - lat) / STEP * sx, MH = vh * sx;
  const b64 = PNG.sync.write(img).toString('base64');
  const cnt = (grid, thr) => contours().size([vw, vh]).thresholds([thr])(grid)[0].coordinates.flatMap(p => p.map(r => 'M' + dp(r, 0.6).map(([x, y]) => `${(60 + x * scaleX * sx).toFixed(1)},${(70 + y * sx).toFixed(1)}`).join('L') + 'Z')).join('');
  const sub = new Float64Array(vw * vh), sv = new Float64Array(vw * vh); for (let y = 0; y < vh; y++) for (let x = 0; x < vw; x++) { const i = (r0 + y) * W + c0 + x; sub[y * vw + x] = D.post[i] / cellKm2(r0 + y); sv[y * vw + x] = D.surv[i] < 0.6 ? 1 : 0; }
  const arcPath = 'M' + ARC.filter(([x, y]) => x >= view[0] && x <= view[2] && y >= view[1] && y <= view[3]).map(([x, y]) => `${PX(x).toFixed(1)},${PY(y).toFixed(1)}`).join('L');
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${MW + 330}" height="${MH + 130}" ${font}><rect width="100%" height="100%" fill="${SURF}"/>
<text x="60" y="30" font-size="20" font-weight="600" fill="${INK}">Combined model: probability left after every search</text>
<text x="60" y="52" font-size="13" fill="${INK2}">Route fit (BIC-weighted manoeuvre families) x end-of-flight kernels x evidence x (1 - POD). A model, not a finding.</text>
<image x="60" y="70" width="${MW}" height="${MH}" preserveAspectRatio="none" href="data:image/png;base64,${b64}"/>
<path d="${cnt(sv, 0.5)}" fill="none" stroke="${MUTED}" stroke-width="0.6"/>`;
  for (const [q, wd, da] of [[0.95, 1, '4 3'], [0.8, 1.3, '0'], [0.5, 2, '0']]) svg += `<path d="${cnt(sub, H0[q].density)}" fill="none" stroke="${INK}" stroke-width="${wd}" stroke-dasharray="${da}"/>`;
  svg += `<path d="${arcPath}" fill="none" stroke="${S2}" stroke-width="1.5" stroke-dasharray="6 3"/>`;
  for (let lon = 85; lon <= 103; lon += 3) svg += `<text x="${PX(lon)}" y="${70 + MH + 16}" font-size="11" fill="${MUTED}" text-anchor="middle">${lon}°E</text>`;
  for (let lat = -26; lat >= -42; lat -= 2) svg += `<text x="54" y="${PY(lat) + 4}" font-size="11" fill="${MUTED}" text-anchor="end">${-lat}°S</text>`;
  for (const l of LEADS) { const [w, s, e, n] = l.bbox; svg += `<rect x="${PX(w)}" y="${PY(n)}" width="${PX(e) - PX(w)}" height="${PY(s) - PY(n)}" fill="none" stroke="${S2}" stroke-width="2" rx="1"/><text x="${PX(e) + 3}" y="${PY(n) + 4}" font-size="12" font-weight="600" fill="${INK}" stroke="${SURF}" stroke-width="3" paint-order="stroke">${l.rank}</text>`; }
  svg += `<circle cx="${PX(F33.lon)}" cy="${PY(F33.lat)}" r="4" fill="none" stroke="${INK}" stroke-width="1.5"/><text x="${PX(F33.lon) + 7}" y="${PY(F33.lat) + 4}" font-size="11" fill="${INK}" stroke="${SURF}" stroke-width="3" paint-order="stroke">flag #33</text>`;
  const LX = 60 + MW + 24; let ly = 90;
  svg += `<text x="${LX}" y="${ly}" font-size="13" font-weight="600" fill="${INK}">Density (log)</text>`; ly += 10;
  RAMP.forEach((c, k) => { svg += `<rect x="${LX + k * 26}" y="${ly}" width="26" height="12" fill="rgb(${c})"/>`; }); ly += 26;
  svg += `<text x="${LX}" y="${ly}" font-size="11" fill="${INK2}">95% area edge</text><text x="${LX + 182}" y="${ly}" font-size="11" fill="${INK2}" text-anchor="end">peak</text>`; ly += 28;
  const key = [[`<line x1="0" y1="0" x2="26" y2="0" stroke="${INK}" stroke-width="2"/>`, '50% area'], [`<line x1="0" y1="0" x2="26" y2="0" stroke="${INK}" stroke-width="1.3"/>`, '80% area'], [`<line x1="0" y1="0" x2="26" y2="0" stroke="${INK}" stroke-dasharray="4 3"/>`, '95% area'],
    [`<line x1="0" y1="0" x2="26" y2="0" stroke="${S2}" stroke-width="1.5" stroke-dasharray="6 3"/>`, '7th arc (ATSB reference)'], [`<rect x="0" y="-6" width="26" height="12" fill="#ecebe7" stroke="${MUTED}" stroke-width="0.6"/>`, 'searched (survival below 0.6)'],
    [`<rect x="2" y="-6" width="22" height="12" fill="none" stroke="${S2}" stroke-width="2"/>`, 'lead (ranked window)'], [`<circle cx="13" cy="0" r="4" fill="none" stroke="${INK}" stroke-width="1.5"/>`, 'sonar flag #33']];
  for (const [g, t] of key) { svg += `<g transform="translate(${LX},${ly})">${g}</g><text x="${LX + 34}" y="${ly + 4}" font-size="12" fill="${INK2}">${t}</text>`; ly += 22; }
  ly += 12; svg += `<text x="${LX}" y="${ly}" font-size="13" font-weight="600" fill="${INK}">Leads (share of total)</text>`; ly += 18;
  for (const l of LEADS) { svg += `<text x="${LX}" y="${ly}" font-size="12" fill="${INK2}">${l.rank}. ${(-l.centre.lat).toFixed(2)}°S ${l.centre.lon.toFixed(2)}°E  ${(100 * l.share_of_posterior).toFixed(1)}%</text>`; ly += 17; }
  svg += '</svg>';
  await save('combined-map.png', svg);

  // 2. along the arc
  const series = [['Route prior + end-of-flight kernels', marg(priorN), S1], ['x evidence (drift, aerial, French, weak)', marg(D.pe), S3], ['x searches (posterior)', marg(D.post), S2]];
  const pub = SENS.find(s => s.id === 'pub-2d'); if (pub) series.push(['Published estimates, after searches', pub.along, S4]);
  const CW = 900, CH = 360, ox = 70, oy = 70, xs = l => ox + (-20 - l) / 21.25 * CW, ymax = Math.max(...series.flatMap(s => s[1])) * 1.08, ys = v => oy + CH - v / ymax * CH;
  let s2 = `<svg xmlns="http://www.w3.org/2000/svg" width="${CW + 400}" height="${CH + 140}" ${font}><rect width="100%" height="100%" fill="${SURF}"/>
<text x="${ox}" y="30" font-size="20" font-weight="600" fill="${INK}">Along the 7th arc: where the probability is, step by step</text>
<text x="${ox}" y="52" font-size="13" fill="${INK2}">Share per 0.25° of arc latitude (each cell counted at its nearest arc point); each curve sums to 1</text>`;
  const tick = [0.005, 0.01, 0.02, 0.025, 0.05, 0.1].find(t => ymax / t <= 6); for (let v = 0; v <= ymax + 1e-9; v += tick) { s2 += `<line x1="${ox}" x2="${ox + CW}" y1="${ys(v)}" y2="${ys(v)}" stroke="${GRID}"/><text x="${ox - 6}" y="${ys(v) + 4}" font-size="11" fill="${MUTED}" text-anchor="end">${(100 * v).toFixed(1)}%</text>`; }
  for (let l = -20; l >= -41; l -= 3) s2 += `<text x="${xs(l)}" y="${oy + CH + 18}" font-size="11" fill="${MUTED}" text-anchor="middle">${-l}°S</text>`;
  for (const [name, v, col] of series) s2 += `<path d="M${v.map((y, k) => `${xs(bins[k] - 0.125).toFixed(1)},${ys(y).toFixed(1)}`).join('L')}" fill="none" stroke="${col}" stroke-width="2"/>`;
  let ky = oy + 10; for (const [name, , col] of series) { s2 += `<line x1="${ox + CW + 20}" x2="${ox + CW + 44}" y1="${ky}" y2="${ky}" stroke="${col}" stroke-width="2"/><text x="${ox + CW + 50}" y="${ky + 4}" font-size="12" fill="${INK2}">${esc(name)}</text>`; ky += 22; }
  s2 += `<text x="${ox + CW / 2}" y="${oy + CH + 40}" font-size="12" fill="${INK2}" text-anchor="middle">Arc latitude (north to south)</text></svg>`;
  await save('combined-along-arc.png', s2);

  // 3. sensitivity: lead stability and P(missed)
  const BW = 520, rowH = 24, oy3 = 80; let s3 = `<svg xmlns="http://www.w3.org/2000/svg" width="${BW + 260}" height="${oy3 + LEADS.length * rowH + 60}" ${font}><rect width="100%" height="100%" fill="${SURF}"/>
<text x="20" y="30" font-size="20" font-weight="600" fill="${INK}">How stable are the leads?</text>
<text x="20" y="52" font-size="13" fill="${INK2}">Share of the ${SENS.length} sensitivity runs in which each default lead stays in the top 10</text>`;
  for (const [k, l] of LEADS.entries()) { const st = stability[k], f = st.kept_in / st.of, y = oy3 + k * rowH;
    s3 += `<text x="210" y="${y + 15}" font-size="12" fill="${INK2}" text-anchor="end">${l.rank}. ${(-l.centre.lat).toFixed(2)}°S ${l.centre.lon.toFixed(2)}°E</text><rect x="220" y="${y + 4}" width="${Math.max(2, f * BW)}" height="${rowH - 8}" rx="3" fill="${S1}"/><text x="${226 + f * BW}" y="${y + 15}" font-size="12" fill="${INK}">${st.kept_in}/${st.of}</text>`; }
  s3 += '</svg>'; await save('combined-stability.png', s3);
  const rows4 = SENS.slice(), oy4 = 80, rh = 20, XW = 460, xm = v => 380 + v * XW; let s4 = `<svg xmlns="http://www.w3.org/2000/svg" width="${380 + XW + 80}" height="${oy4 + rows4.length * rh + 50}" ${font}><rect width="100%" height="100%" fill="${SURF}"/>
<text x="20" y="30" font-size="20" font-weight="600" fill="${INK}">Chance every search missed it, per assumption</text>
<text x="20" y="52" font-size="13" fill="${INK2}">P(missed by all searches) = probability left outside or despite the searches; default marked</text>`;
  for (let v = 0; v <= 1.001; v += 0.25) s4 += `<line x1="${xm(v)}" x2="${xm(v)}" y1="${oy4 - 6}" y2="${oy4 + rows4.length * rh}" stroke="${GRID}"/><text x="${xm(v)}" y="${oy4 + rows4.length * rh + 16}" font-size="11" fill="${MUTED}" text-anchor="middle">${v.toFixed(2)}</text>`;
  rows4.forEach((s, k) => { const y = oy4 + k * rh + rh / 2; s4 += `<text x="370" y="${y + 4}" font-size="11" fill="${INK2}" text-anchor="end">${esc(s.label)}</text><circle cx="${xm(s.missed)}" cy="${y}" r="${s.id === 'default' ? 6 : 4.5}" fill="${s.id === 'default' ? S2 : S1}" stroke="${SURF}" stroke-width="2"/>`; });
  s4 += '</svg>'; await save('combined-sensitivity.png', s4);
}
