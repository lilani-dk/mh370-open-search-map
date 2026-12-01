// Free, metadata-only check (sources/catalogue-2014.md): did commercial or government high-resolution satellites take pictures
// near the 7th arc while surface debris was still near the end point? Only public catalogues, no login, no purchase, no
// requests to anyone. Every catalogue gets a land "control" query first, so an empty answer over the sea means "nothing in
// this catalogue", not "the endpoint is broken".
//   area    7th arc (layers/arc7.geojson, arc7-atsb-reference) 30-40°S, ±150 km  +  box 33-38°S, 88-97°E (drift back-track box)
//   window  8-20 March 2014 (main question); 21 March-29 April kept as context (debris still afloat, after the window)
//   catalogues (scriptable, no account):
//     airbus   Airbus OneAtlas foundation search (Pléiades 1A/1B, SPOT-6/7 archive), POST opensearch, answers without a key
//     csda     NASA CMR, provider CSDA (Maxar WorldView-1/2, GeoEye-1, QuickBird, IKONOS archive bought by NASA's CSDA)
//     landsat  USGS LandsatLook STAC (Landsat 7/8 Collection 2 L1); Element84 Earth Search used as a cross-check
//     ccm      Copernicus Data Space STAC, ccm-optical + ccm-sar (Copernicus Contributing Missions held by Copernicus)
//     fedeo    CEOS/ESA FedEO OpenSearch: RADARSAT-2 (Canada EODMS) granules; ESA third-party-mission "full archive" series
//   drift   for each footprint: share of the forward-drift particles (data/surface-paths.bin, src/surface-drift.js) inside it
//           at the acquisition time, for arc starts 34.5-36.5°S (the band the Pléiades and COSMO objects point to) and 30-40°S
//   node src/catalogue-2014.js   -> sources/catalogue-2014.json, data/catalogue-2014-draft.geojson
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), rad = Math.PI / 180;
const CFG = { arc_lat: [-40, -30], band_km: 150, box: [88, -38, 97, -33], window: ['2014-03-08T00:00:00Z', '2014-03-21T00:00:00Z'],
  context_end: '2014-04-30T00:00:00Z', drift_band: [-36.5, -34.5], sample_km: 3 };

// ---------- area geometry
const arc = JSON.parse(fs.readFileSync(path.join(ROOT, 'layers', 'arc7.geojson'), 'utf8')).features.find(f => f.properties.layer === 'arc7-atsb-reference').geometry.coordinates;
function arcPos(lo, la) { // distance (km) to the reference arc and latitude of the nearest arc point
  const kx = 111.32 * Math.cos(la * rad); let best = 1e9, bl = NaN;
  for (let i = 1; i < arc.length; i++) { const [x0, y0] = arc[i - 1], [x1, y1] = arc[i]; if (Math.abs(y0 - la) > 3) continue;
    const ax = (x0 - lo) * kx, ay = (y0 - la) * 110.57, bx = (x1 - lo) * kx, by = (y1 - la) * 110.57, dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy))), d = Math.hypot(ax + t * dx, ay + t * dy); if (d < best) { best = d; bl = y0 + t * (y1 - y0); } }
  return [best, bl]; }
const inBand = (lo, la) => { const [d, al] = arcPos(lo, la); return d <= CFG.band_km && al >= CFG.arc_lat[0] - 1e-9 && al <= CFG.arc_lat[1] + 1e-9; };
const inBox = (lo, la) => lo >= CFG.box[0] && lo <= CFG.box[2] && la >= CFG.box[1] && la <= CFG.box[3];
// band outline (for the map and the query bbox): arc 30-40°S offset ±150 km along the local normal
function bandPolygon() {
  const pts = arc.filter(p => p[1] >= CFG.arc_lat[0] - 1e-9 && p[1] <= CFG.arc_lat[1] + 1e-9), L = [], R = [];
  for (let i = 0; i < pts.length; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], [x, y] = pts[i], k = 111.32 * Math.cos(y * rad);
    const tx = (b[0] - a[0]) * k, ty = (b[1] - a[1]) * 110.57, n = Math.hypot(tx, ty), nx = -ty / n, ny = tx / n;
    L.push([x + nx * CFG.band_km / k, y + ny * CFG.band_km / 110.57]); R.push([x - nx * CFG.band_km / k, y - ny * CFG.band_km / 110.57]); }
  const ring = [...L, ...R.reverse()]; ring.push(ring[0]); return ring.map(p => [+p[0].toFixed(4), +p[1].toFixed(4)]); }
const BAND = bandPolygon();
const QBOX = (() => { const xs = [...BAND.map(p => p[0]), CFG.box[0], CFG.box[2]], ys = [...BAND.map(p => p[1]), CFG.box[1], CFG.box[3]];
  return [Math.floor(Math.min(...xs)) - 1, Math.floor(Math.min(...ys)) - 1, Math.ceil(Math.max(...xs)) + 1, Math.ceil(Math.max(...ys)) + 1]; })();

// ---------- polygon helpers
const pip = (x, y, ring) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j];
  if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
const ringBbox = r => [Math.min(...r.map(p => p[0])), Math.min(...r.map(p => p[1])), Math.max(...r.map(p => p[0])), Math.max(...r.map(p => p[1]))];
function ringAreaKm2(r) { const la0 = r.reduce((s, p) => s + p[1], 0) / r.length, k = 111.32 * Math.cos(la0 * rad); let a = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] * k) * (r[i][1] * 110.57) - (r[i][0] * k) * (r[j][1] * 110.57); return Math.abs(a / 2); }
// sample the footprint every ~3 km: share in the arc band, share in the box, nearest approach to the arc, arc latitudes covered
function overlap(ring) {
  const [x0, y0, x1, y1] = ringBbox(ring), dy = CFG.sample_km / 110.57, dx = CFG.sample_km / (111.32 * Math.cos((y0 + y1) / 2 * rad));
  let n = 0, nb = 0, nx = 0, dmin = 1e9; const lats = [];
  const pts = []; for (let y = y0 + dy / 2; y < y1; y += dy) for (let x = x0 + dx / 2; x < x1; x += dx) if (pip(x, y, ring)) pts.push([x, y]);
  for (const p of ring) pts.push(p); // tiny footprints: at least the corners
  for (const [x, y] of pts) { n++; const [d, al] = arcPos(x, y); if (d < dmin) dmin = d;
    if (d <= CFG.band_km && al >= CFG.arc_lat[0] && al <= CFG.arc_lat[1]) { nb++; lats.push(al); } if (inBox(x, y)) nx++; }
  return { in_arc_band: nb > 0, in_box: nx > 0, share_in_arc_band: +(nb / n).toFixed(3), share_in_box: +(nx / n).toFixed(3), min_dist_to_arc_km: Math.round(dmin),
    arc_lat_range: lats.length ? [+Math.min(...lats).toFixed(2), +Math.max(...lats).toFixed(2)] : null }; }

// ---------- drift particles (8 March-29 April, daily, src/surface-drift.js)
const DIDX = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'surface-paths.json'))), DBUF = new Float32Array(fs.readFileSync(path.join(ROOT, 'data', 'surface-paths.bin')).buffer.slice(0));
const ND = DIDX.days, NP = DIDX.particles, DAY0 = Date.UTC(2014, 2, 8);
const at = (p, td) => { const k = Math.floor(td), a = td - k; if (k < 0 || k + 1 >= ND) return null; const i = (p * ND + k) * 2, j = (p * ND + k + 1) * 2;
  const x0 = DBUF[i], y0 = DBUF[i + 1], x1 = DBUF[j], y1 = DBUF[j + 1]; if (isNaN(x0) || isNaN(x1)) return null; return [x0 + a * (x1 - x0), y0 + a * (y1 - y0)]; };
function driftShare(ring, iso) {
  const td = (Date.parse(iso) - DAY0) / 864e5; if (td < 0 || td >= ND - 1) return null;
  const [x0, y0, x1, y1] = ringBbox(ring); let nb = 0, hb = 0, na = 0, ha = 0;
  for (let p = 0; p < NP; p++) { const lat = DIDX.index[p][0]; if (lat < CFG.arc_lat[0] || lat > CFG.arc_lat[1]) continue;
    const band = lat >= CFG.drift_band[0] && lat <= CFG.drift_band[1]; na++; if (band) nb++;
    const q = at(p, td); if (!q || q[0] < x0 || q[0] > x1 || q[1] < y0 || q[1] > y1 || !pip(q[0], q[1], ring)) continue; ha++; if (band) hb++; }
  return { band_34_5_36_5S_pct: +(100 * hb / nb).toFixed(2), arc_30_40S_pct: +(100 * ha / na).toFixed(2) }; }

// ---------- http
async function get(url, opt = {}) { for (let k = 0; k < 3; k++) { try { const r = await fetch(url, { ...opt, signal: AbortSignal.timeout(180000) }); const t = await r.text();
  if ((r.status >= 500 || r.status === 429) && k < 2) { await new Promise(s => setTimeout(s, 15000 * (k + 1))); continue; } return { status: r.status, headers: r.headers, text: t }; }
  catch (e) { if (k === 2) return { status: 0, error: e.message, text: '' }; } } }
const J = t => { try { return JSON.parse(t); } catch { return null; } };
const isoT = d => new Date(d).toISOString();

// ---------- catalogues
const RUN = []; // per-catalogue log: endpoint, control, result
const REC = []; // footprints

// Airbus OneAtlas foundation search. acquisitionDate in the record is sometimes a later processing time; the identifier
// (DS_PHR1B_YYYYMMDDhhmmss...) carries the true acquisition time, so that is what we use.
const OA = 'https://search.foundation.api.oneatlas.airbus.com/api/v2/opensearch';
async function oneatlas(bbox, t0, t1) { const out = []; let page = 1, total = null;
  for (;;) { const body = { bbox: bbox.join(','), itemsPerPage: 500, startPage: page }; if (t0) body.acquisitionDate = `[${t0},${t1}]`;
    const r = await get(OA, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }), j = J(r.text);
    if (!j || !j.features) return { status: r.status, total: null, features: out, error: r.error || r.text.slice(0, 200) };
    total = j.totalResults; out.push(...j.features); if (out.length >= total || !j.features.length) break; page++; }
  return { status: 200, total, features: out }; }
async function runAirbus() {
  const ctrl = await oneatlas([2, 48, 3, 49], '2014-03-01T00:00:00Z', '2014-04-30T23:59:59Z');
  const r = await oneatlas(QBOX, null, null); // no date filter: the archive here is small, and a wrong acquisitionDate cannot hide a scene
  let n = 0;
  for (const f of r.features) { const p = f.properties, id = p.sourceIdentifier || p.acquisitionIdentifier || p.id, m = id.match(/_(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d)?/);
    const t = m ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}.${m[7] || 0}Z` : p.acquisitionDate;
    if (t < CFG.window[0] || t >= CFG.context_end) continue; n++;
    const ring = f.geometry.type === 'Polygon' ? f.geometry.coordinates[0] : f.geometry.coordinates[0][0];
    REC.push({ catalogue: 'airbus-oneatlas', mission: { PHR1A: 'Pléiades-1A', PHR1B: 'Pléiades-1B', SPOT6: 'SPOT-6', SPOT7: 'SPOT-7' }[p.platform] || p.platform, sensor: 'optical',
      resolution_m: p.resolution, acquisition_utc: t, catalogue_acquisition_date: p.acquisitionDate, cloud_cover_pct: p.cloudCover ?? null, incidence_deg: p.incidenceAngle != null ? +p.incidenceAngle.toFixed(1) : null,
      product_type: p.productType, product_id: id, item_id: p.id, link: OA + ' (POST {"bbox":...}; item ' + p.id + ')', quicklook: f._links?.quicklook?.href || null, ring }); }
  RUN.push({ id: 'airbus-oneatlas', name: 'Airbus OneAtlas foundation search (Pléiades, SPOT-6/7)', endpoint: OA, method: 'POST opensearch, no key',
    control: { query: 'Paris 2-3°E 48-49°N, Mar-Apr 2014', status: ctrl.status, hits: ctrl.total }, query: { bbox: QBOX, dates: 'all (filtered locally)' }, status: r.status, hits_all_dates: r.total, hits_8mar_30apr_2014: n }); }

// NASA CMR, provider CSDA (Maxar archive bought by NASA): granule polygons "lat lon lat lon ..."
const CMR = 'https://cmr.earthdata.nasa.gov/search/granules.json';
async function cmr(q) { const out = []; let after = null, hits = null, status = 0;
  for (;;) { const r = await get(`${CMR}?${q}&page_size=2000`, after ? { headers: { 'CMR-Search-After': after } } : {}); status = r.status; const j = J(r.text);
    if (!j || !j.feed) return { status, hits, entries: out, error: r.error || r.text.slice(0, 200) };
    hits = +r.headers.get('cmr-hits'); out.push(...j.feed.entry); after = r.headers.get('cmr-search-after'); if (!after || out.length >= hits || !j.feed.entry.length) break; }
  return { status, hits, entries: out }; }
async function runCSDA() {
  const T = `temporal=${CFG.window[0]},${CFG.context_end}`;
  const ctrl = await cmr(`provider=CSDA&bounding_box=113.5,-26.5,115.5,-24.5&temporal=2014-03-08T00:00:00Z,2014-03-28T23:59:59Z`);
  const r = await cmr(`provider=CSDA&bounding_box=${QBOX.join(',')}&${T}`);
  for (const e of r.entries) { const v = e.polygons[0][0].split(' ').map(Number), ring = []; for (let i = 0; i < v.length; i += 2) ring.push([v[i + 1], v[i]]);
    const mis = e.title.slice(0, 4); REC.push({ catalogue: 'nasa-cmr-csda', mission: { WV01: 'WorldView-1', WV02: 'WorldView-2', GE01: 'GeoEye-1', QB02: 'QuickBird-2', IKON: 'IKONOS' }[mis] || mis, sensor: 'optical',
      resolution_m: /Pan/.test(e.dataset_id) ? ({ WV01: 0.5, WV02: 0.46, GE01: 0.41, QB02: 0.61 }[mis] ?? null) : ({ WV02: 1.85, GE01: 1.65, QB02: 2.4 }[mis] ?? null),
      acquisition_utc: e.time_start, cloud_cover_pct: e.cloud_cover != null ? +(+e.cloud_cover * 100).toFixed(1) : null, product_type: e.dataset_id, product_id: e.title, item_id: e.id,
      link: `https://cmr.earthdata.nasa.gov/search/concepts/${e.id}.umm_json`, quicklook: (e.links || []).find(l => /browse#/.test(l.rel))?.href || null, ring }); }
  RUN.push({ id: 'nasa-cmr-csda', name: 'NASA CMR, CSDA (Maxar WorldView/GeoEye/QuickBird, IKONOS)', endpoint: CMR, method: 'GET, no login for metadata',
    control: { query: 'Shark Bay WA 113.5-115.5°E 24.5-26.5°S, 8-28 Mar 2014', status: ctrl.status, hits: ctrl.hits }, query: { bbox: QBOX, dates: [CFG.window[0], CFG.context_end] }, status: r.status, hits_8mar_30apr_2014: r.hits }); }

// STAC search (Landsat, CDSE)
async function stac(url, body) { const out = []; let next = null, status = 0, matched = null;
  for (let k = 0; k < 20; k++) { const r = next ? await get(next.href, next.method === 'POST' ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(next.body || body) } : {})
      : await get(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    status = r.status; const j = J(r.text); if (!j || !j.features) return { status, matched, features: out, error: r.error || r.text.slice(0, 200) };
    matched = j.numberMatched ?? j.context?.matched ?? matched; out.push(...j.features); next = (j.links || []).find(l => l.rel === 'next'); if (!next || !j.features.length) break; }
  return { status, matched: matched ?? out.length, features: out }; }
async function runLandsat() {
  const U = 'https://landsatlook.usgs.gov/stac-server/search', E = 'https://earth-search.aws.element84.com/v1/search', dt = `${CFG.window[0]}/${CFG.context_end}`;
  const ctrl = await stac(U, { collections: ['landsat-c2l1'], bbox: [115, -33, 116.5, -31.5], datetime: '2014-03-08T00:00:00Z/2014-03-31T23:59:59Z', limit: 200 });
  const r = await stac(U, { collections: ['landsat-c2l1'], bbox: QBOX, datetime: dt, limit: 200 });
  const x = await stac(E, { collections: ['landsat-c2-l2'], bbox: QBOX, datetime: dt, limit: 200 });
  for (const f of r.features) { const p = f.properties; REC.push({ catalogue: 'usgs-landsatlook', mission: p.platform, sensor: 'optical', resolution_m: 15, acquisition_utc: p.datetime,
    cloud_cover_pct: p['eo:cloud_cover'] ?? null, product_type: 'landsat-c2l1', product_id: f.id, item_id: f.id, link: (f.links || []).find(l => l.rel === 'self')?.href || null, quicklook: f.assets?.thumbnail?.href || null,
    ring: f.geometry.type === 'Polygon' ? f.geometry.coordinates[0] : f.geometry.coordinates[0][0] }); }
  RUN.push({ id: 'usgs-landsatlook', name: 'USGS LandsatLook STAC (Landsat 7 ETM+, Landsat 8 OLI)', endpoint: U, method: 'POST STAC search, no login',
    control: { query: 'Perth 115-116.5°E 31.5-33°S, 8-31 Mar 2014', status: ctrl.status, hits: ctrl.matched }, query: { bbox: QBOX, dates: dt }, status: r.status, hits_8mar_30apr_2014: r.matched,
    cross_check: { endpoint: E, collection: 'landsat-c2-l2', status: x.status, hits: x.matched } }); }
async function runCDSE() {
  const U = 'https://stac.dataspace.copernicus.eu/v1/search';
  const ctrl = await stac(U, { collections: ['ccm-optical'], bbox: [2, 48, 3, 49], limit: 5 });
  const res = {}; for (const c of ['ccm-optical', 'ccm-sar']) { const r = await stac(U, { collections: [c], bbox: QBOX, limit: 200 }); res[c] = { status: r.status, hits_all_dates: r.features.length }; }
  RUN.push({ id: 'cdse-ccm', name: 'Copernicus Data Space STAC, Copernicus Contributing Missions (ccm-optical, ccm-sar)', endpoint: U, method: 'POST STAC search, no login for metadata',
    control: { query: 'ccm-optical over Paris, any date (first page)', status: ctrl.status, hits: ctrl.features.length }, query: { bbox: QBOX, dates: 'all' }, result: res }); }
// FedEO: granule search per series. Most ESA third-party "full archive and tasking" series are pointers to the provider
// (collection only); the Paris control shows which series really answer at granule level.
const FED = 'https://fedeo.ceos.org/opensearch/request/';
const FED_SERIES = ['Radarsat2RawProducts', 'Pleiades.HiRI.archive.and.new', 'SPOT67fullarchiveandtasking1', 'TerraSAR-X_TanDEM-X.full.archive.and.tasking',
  'COSMO-SkyMed.full.archive.and.tasking', 'WorldView-1.full.archive.and.tasking', 'WorldView-2.full.archive.and.tasking', 'GeoEye-1.full.archive.and.tasking',
  'QuickBird.full.archive', 'RapidEye.Full.archive', 'KOMPSAT-2.ESA.archive', 'RADARSAT.SAR.F', 'SPOT1-5', '53554204-282b-457e-b36d-a168679a0c1f', '1ab66621-5bb0-45b1-a0ad-a5caa263f366'];
// pages of 50, following the "next" link (it drops httpAccept, so we add it back)
async function fedeo(id, bbox, t0, t1) { let url = `${FED}?httpAccept=application/geo%2Bjson&parentIdentifier=${encodeURIComponent(id)}&bbox=${bbox.join(',')}&startDate=${t0}&endDate=${t1}&maximumRecords=50`;
  const feats = [], seen = new Set(); let status = 0, error;
  for (let k = 0; k < 40 && url; k++) { const r = await get(url), j = J(r.text); status = r.status;
    if (!j || !j.features) { error = j && (j.message || j.description) ? String(j.message || j.description).slice(0, 160) : (j ? undefined : r.text.slice(0, 120)); break; }
    let added = 0; for (const f of j.features) if (!seen.has(f.id)) { seen.add(f.id); feats.push(f); added++; }
    const nx = (j.links || []).find(l => l.rel === 'next'); url = added && nx ? nx.href + (/httpAccept=/.test(nx.href) ? '' : '&httpAccept=application/geo%2Bjson') : null; }
  return { status, hits: error && !feats.length ? null : feats.length, error, features: feats }; }
// RADARSAT-2 beam modes, nominal resolution (m), MDA RADARSAT-2 product description
const RS2_RES = { 'Spotlight': 1, 'Ultra-Fine': 3, 'Wide Ultra-Fine': 3, 'Extra-Fine': 5, 'Extra Fine': 5, 'Fine': 8, 'Wide Fine': 8, 'Multi-Look Fine': 8, 'Wide Multi-Look Fine': 8,
  'Fine Quad-Pol': 12, 'Wide Fine Quad-Pol': 12, 'Standard': 25, 'Wide': 30, 'Standard Quad-Pol': 25, 'Extended High': 25, 'Extended Low': 60, 'ScanSAR Narrow': 50, 'ScanSAR Wide': 100 };
async function runFedEO() { const rows = [];
  for (const id of FED_SERIES) { const c = await fedeo(id, [2, 48, 3, 49], '2014-03-01T00:00:00Z', '2014-04-30T23:59:59Z'), q = await fedeo(id, QBOX, CFG.window[0], CFG.context_end);
    rows.push({ series: id, control_status: c.status, control_hits: c.hits, status: q.status, hits: q.hits, note: q.error || c.error || undefined });
    for (const f of q.features) { const p = f.properties || {}, rs2 = id === 'Radarsat2RawProducts';
      REC.push({ catalogue: 'fedeo:' + id, mission: rs2 ? 'RADARSAT-2' : (p.platform || id), sensor: /radarsat|cosmo|terrasar/i.test(id) ? 'SAR' : 'optical',
      resolution_m: rs2 ? (RS2_RES[p.beam_mode] ?? null) : null, acquisition_utc: new Date(p.start_datetime || p.datetime || (p.date || '').split('/')[0]).toISOString(), cloud_cover_pct: null,
      sar: rs2 ? { beam_mode: p.beam_mode, beam: p.beam_mnemonic, polarizations: p['sar:polarizations'], incidence_deg: p.incidence_angle != null ? +p.incidence_angle.toFixed(1) : null, orbit_state: p['sat:orbit_state'], product: p['product:type'], archive: p.archive_facility } : undefined,
      product_type: rs2 ? 'RADARSAT-2 ' + (p['product:type'] || '') + ' (EODMS)' : id, product_id: p.identifier || f.id, item_id: f.id,
      // the per-item FedEO URL answers 500, so the link is a search narrowed to this acquisition minute
      link: (() => { const t = Date.parse(p.start_datetime || p.datetime); return `${FED}?httpAccept=application/geo%2Bjson&parentIdentifier=${encodeURIComponent(id)}&startDate=${isoT(t - 6e4).slice(0, 19)}Z&endDate=${isoT(t + 6e4).slice(0, 19)}Z&maximumRecords=50`; })(),
      quicklook: f.assets?.thumbnail?.href || null,
      ring: f.geometry?.type === 'Polygon' ? f.geometry.coordinates[0] : f.geometry?.coordinates?.[0]?.[0] }); } }
  RUN.push({ id: 'fedeo', name: 'CEOS/ESA FedEO OpenSearch (ESA third-party missions, RADARSAT-2 via EODMS, DLR TerraSAR-X)', endpoint: FED, method: 'GET OpenSearch, no login',
    control: { query: 'per series: Paris 2-3°E 48-49°N, Mar-Apr 2014' }, query: { bbox: QBOX, dates: [CFG.window[0], CFG.context_end] }, series: rows }); }

(async () => {
  for (const [n, f] of [['airbus', runAirbus], ['csda', runCSDA], ['landsat', runLandsat], ['cdse', runCDSE], ['fedeo', runFedEO]]) { await f(); console.log(n, 'done', JSON.stringify(RUN[RUN.length - 1]).slice(0, 300)); }
  const fps = REC.filter(r => r.ring && r.ring.length > 2).map(r => {
    const o = overlap(r.ring), inWin = r.acquisition_utc >= CFG.window[0] && r.acquisition_utc < CFG.window[1];
    const d = (o.in_arc_band || o.in_box) ? driftShare(r.ring, r.acquisition_utc) : null;
    return { ...r, ring: undefined, in_window_8_20_mar: inWin, ...o, area_km2: Math.round(ringAreaKm2(r.ring)), drift_particles_inside: d,
      footprint: { type: 'Polygon', coordinates: [r.ring.map(p => [+(+p[0]).toFixed(5), +(+p[1]).toFixed(5)])] } }; })
    .sort((a, b) => a.acquisition_utc < b.acquisition_utc ? -1 : 1);
  const inArea = fps.filter(f => f.in_arc_band || f.in_box);
  const sum = sel => { const m = {}; for (const f of sel) { const k = f.acquisition_utc.slice(0, 10) + ' ' + f.mission; m[k] = (m[k] || 0) + 1; } return m; };
  const out = { built: new Date().toISOString().slice(0, 10), cfg: { ...CFG, query_bbox: QBOX }, notes: [
      'Footprints are from public catalogue metadata only; no imagery was ordered or downloaded (quicklook URLs are listed where the catalogue gives them).',
      'Airbus acquisition_utc is parsed from the product identifier; catalogue_acquisition_date is what the catalogue field says (sometimes a later processing time).',
      'drift_particles_inside: percent of forward-drift particles (src/surface-drift.js, 400 per 0.25° arc start x 3 offsets) inside the footprint at the acquisition time; band = arc starts 34.5-36.5°S.'],
    catalogues: RUN, summary: { footprints_total: fps.length, in_area: inArea.length, in_area_in_window: inArea.filter(f => f.in_window_8_20_mar).length,
      in_box: fps.filter(f => f.in_box).length, in_box_in_window: fps.filter(f => f.in_box && f.in_window_8_20_mar).length,
      in_area_by_day_mission: sum(inArea), outside_area_by_day_mission: sum(fps.filter(f => !(f.in_arc_band || f.in_box))) }, footprints: fps };
  fs.writeFileSync(path.join(ROOT, 'sources', 'catalogue-2014.json'), JSON.stringify(out, null, 1));
  const feats = [{ type: 'Feature', properties: { layer: 'catalogue-2014-area', name: '7th arc 30-40°S ±150 km' }, geometry: { type: 'Polygon', coordinates: [BAND] } },
    { type: 'Feature', properties: { layer: 'catalogue-2014-area', name: 'drift back-track box 33-38°S 88-97°E' }, geometry: { type: 'Polygon', coordinates: [[[88, -38], [97, -38], [97, -33], [88, -33], [88, -38]]] } },
    ...inArea.map(f => ({ type: 'Feature', properties: { layer: 'catalogue-2014-footprint', catalogue: f.catalogue, mission: f.mission, acquisition_utc: f.acquisition_utc, resolution_m: f.resolution_m,
      cloud_cover_pct: f.cloud_cover_pct, product_id: f.product_id, in_window_8_20_mar: f.in_window_8_20_mar, in_arc_band: f.in_arc_band, in_box: f.in_box, min_dist_to_arc_km: f.min_dist_to_arc_km,
      drift_band_pct: f.drift_particles_inside?.band_34_5_36_5S_pct ?? null, quicklook: f.quicklook }, geometry: f.footprint }))];
  fs.writeFileSync(path.join(ROOT, 'data', 'catalogue-2014-draft.geojson'), JSON.stringify({ type: 'FeatureCollection', features: feats }));
  console.log(`${fps.length} footprints (8 Mar-29 Apr 2014) in the query box; ${inArea.length} touch the arc band or the box; ${out.summary.in_area_in_window} of those in 8-20 March`);
  for (const f of inArea) console.log(`  ${f.acquisition_utc.slice(0, 16)} ${f.mission.padEnd(12)} ${String(f.resolution_m).padEnd(4)} m  cloud ${String(f.cloud_cover_pct).padEnd(8)} band ${f.in_arc_band ? 'Y' : '-'} box ${f.in_box ? 'Y' : '-'}  arc ${f.min_dist_to_arc_km} km ${JSON.stringify(f.arc_lat_range)} ${f.sar ? f.sar.beam_mode + ' ' + f.sar.polarizations : ''}  drift(34.5-36.5) ${f.drift_particles_inside?.band_34_5_36_5S_pct ?? '-'} %  ${f.product_id}`);
})();
