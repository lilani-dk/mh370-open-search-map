// Alternative current products and wave Stokes drift for the drift ensemble (sources/drift-ensemble.md).
// Used by src/drift.js and src/drift-test.js when CURRENTS=bran|hycom and/or STOKES=1 are set; without them both scripts run
// exactly as before (OSCAR + MERRA-2).
//   bran   BRAN2020 daily mean, 2.5 m (CSIRO/BoM; data/ens/bran/{u,v}_YYYY_MM.nc, 0.3 deg). Daily means, centred on 12:00.
//   hycom  HYCOM GOFS 3.1 surface (0 m), 12:00 UTC snapshot (data/ens/hycom/YYYYMMDD.nc, 0.24 x 0.12 deg).
//   WIND=ccmp  CCMP v3.1 satellite-based 10 m wind, 6-hourly, 0.5 deg (data/ens/ccmp/YYYYMMDD.nc) in place of MERRA-2.
//   WIND=era5  ERA5 10 m wind, 6-hourly, 0.5 deg (data/ens/wind/YYYY.nc) in place of MERRA-2.
//   STOKES ERA5 surface Stokes drift ust/vst, 6-hourly, 0.5 deg (Copernicus; data/ens/stokes/YYYY_MM.nc). Added to the current.
// The returned cur(x, y, td) has the same contract as in drift.js: m/s [u, v], null on land, td = days since 8 Mar 2014 00:00.
// Time: day k of the field is taken at 12:00 UTC of that day (td = k + 0.5), linear in between.
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), D = p => path.join(ROOT, 'data', 'ens', p);
const DAY0 = Date.UTC(2014, 2, 8);

async function loadCurrents(product, days) {   // days: ['YYYYMMDD', ...] from 8 Mar 2014
  const h5 = await import('h5wasm/node'); await h5.ready;
  let LON, LAT, U, V, NX, NY, NC; const present = new Uint8Array(days.length);
  const alloc = () => { NX = LON.length; NY = LAT.length; NC = NX * NY; U = new Int16Array(NC * days.length).fill(-32768); V = new Int16Array(NC * days.length).fill(-32768); };
  const put = (k, uArr, vArr, fill, scale) => {   // source [lat][lon] -> [lon][lat], cm/s
    present[k] = 1;
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const s = j * NX + i, d = k * NC + i * NY + j, u = uArr[s], v = vArr[s];
      if (u === fill || v === fill || !isFinite(u) || !isFinite(v) || Math.abs(u * scale) > 5) continue; U[d] = Math.round(u * scale * 100); V[d] = Math.round(v * scale * 100); } };
  let missing = 0;
  if (product === 'bran') {
    const byMonth = new Map(); days.forEach((d, k) => { const m = d.slice(0, 4) + '_' + d.slice(4, 6); if (!byMonth.has(m)) byMonth.set(m, []); byMonth.get(m).push([k, +d.slice(6, 8)]); });
    for (const [m, list] of byMonth) {
      const fu = D(`bran/u_${m}.nc`), fv = D(`bran/v_${m}.nc`); if (!fs.existsSync(fu) || !fs.existsSync(fv)) { missing += list.length; continue; }
      const A = new h5.File(fu, 'r'), B = new h5.File(fv, 'r');
      if (!LON) { LON = Array.from(A.get('xu_ocean').value); LAT = Array.from(A.get('yu_ocean').value); alloc(); }
      const u = A.get('u').value, v = B.get('v').value, per = NX * NY;
      for (const [k, dom] of list) put(k, u.subarray((dom - 1) * per, dom * per), v.subarray((dom - 1) * per, dom * per), -32768, 1);
      A.close(); B.close(); }
  } else if (product === 'hycom') {
    for (const [k, d] of days.entries()) { const f = D(`hycom/${d}.nc`); if (!fs.existsSync(f)) { missing++; continue; }
      const A = new h5.File(f, 'r'); if (!LON) { LON = Array.from(A.get('lon').value); LAT = Array.from(A.get('lat').value); alloc(); }
      put(k, A.get('water_u').value, A.get('water_v').value, -30000, 0.001); A.close(); }
  } else throw new Error('unknown CURRENTS ' + product);
  const ox0 = LON[0], odx = LON[1] - LON[0], ND = days.length;
  // latitude may be non-uniform (HYCOM GLBv0.08: 0.04 deg south of ~40 S, 0.08 deg north of it): fractional index by table
  const LT0 = LAT[0], LTS = 0.005, LTN = Math.ceil((LAT[NY - 1] - LT0) / LTS) + 1, latF = new Float64Array(LTN);
  for (let q = 0, j = 0; q < LTN; q++) { const y = LT0 + q * LTS; while (j < NY - 2 && LAT[j + 1] <= y) j++; latF[q] = j + (y - LAT[j]) / (LAT[j + 1] - LAT[j]); }
  const fyOf = y => { const q = (y - LT0) / LTS; if (q < 0 || q >= LTN - 1) return -1; const q0 = Math.floor(q); return latF[q0] + (q - q0) * (latF[q0 + 1] - latF[q0]); };
  // a missing day borrows the nearest present day (reported)
  const alias = Int32Array.from({ length: ND }, (_, k) => { if (present[k]) return k; for (let r = 1; r < ND; r++) { if (k - r >= 0 && present[k - r]) return k - r; if (k + r < ND && present[k + r]) return k + r; } return k; });
  const cur = (x, y, td) => { const tk = td - 0.5, k = Math.min(ND - 2, Math.max(0, Math.floor(tk))), a = Math.min(1, Math.max(0, tk - k)), k0 = alias[k], k1 = alias[k + 1];
    const fx = (x - ox0) / odx, fy = fyOf(y), i = Math.floor(fx), j = Math.floor(fy); if (i < 0 || j < 0 || i >= NX - 1 || j >= NY - 1) return null;
    const bx = fx - i, by = fy - j; let su = 0, sv = 0, sw = 0;
    for (const [di, dj, w] of [[0, 0, (1 - bx) * (1 - by)], [1, 0, bx * (1 - by)], [0, 1, (1 - bx) * by], [1, 1, bx * by]]) {
      const c = (i + di) * NY + (j + dj), u0 = U[k0 * NC + c], u1 = U[k1 * NC + c]; if (u0 === -32768 || u1 === -32768) continue;
      su += w * ((1 - a) * u0 + a * u1); sv += w * ((1 - a) * V[k0 * NC + c] + a * V[k1 * NC + c]); sw += w; }
    return sw < 0.5 ? null : [su / sw / 100, sv / sw / 100]; };
  return { cur, info: { product, nx: NX, ny: NY, dlon: +odx.toFixed(3), dlat: [...new Set(LAT.slice(1).map((v, j) => +(v - LAT[j]).toFixed(3)))], days: ND, missing_days: ND - present.reduce((s, v) => s + v, 0) } };
}

// ERA5 6-hourly u/v fields from every file in data/ens/<dir> (monthly or yearly), placed by valid_time. Int16 with the given
// scale (Stokes: mm/s; wind: cm/s). Nearest grid point and nearest 6-hour step; [0, 0] outside the box.
async function loadEra5(dir, uName, vName, scale, limit, days) {
  const h5 = await import('h5wasm/node'); await h5.ready;
  const months = fs.readdirSync(D(dir)).filter(f => /^\d{4}(_\d\d)?\.nc$/.test(f)).map(f => f.slice(0, -3)).sort();   // monthly or yearly files, placed by their own times
  let LON, LAT, NX, NY, SU, SV, NQ = days.length * 4, missing = 0;
  for (const m of months) { const f = D(`${dir}/${m}.nc`);
    const A = new h5.File(f, 'r'); if (!LON) { LON = Array.from(A.get('longitude').value); LAT = Array.from(A.get('latitude').value); NX = LON.length; NY = LAT.length; SU = new Int16Array(NQ * NX * NY); SV = new Int16Array(NQ * NX * NY); }
    const tt = Array.from(A.get('valid_time').value, Number), u = A.get(uName).value, v = A.get(vName).value, per = NX * NY;
    tt.forEach((t, n) => { const q = Math.round((t * 1000 - DAY0) / 216e5); if (q < 0 || q >= NQ) return;
      for (let s = 0; s < per; s++) { const a = u[n * per + s], b = v[n * per + s]; SU[q * per + s] = isFinite(a) && Math.abs(a) < limit ? Math.round(a * scale) : 0; SV[q * per + s] = isFinite(b) && Math.abs(b) < limit ? Math.round(b * scale) : 0; } });
    A.close(); }
  if (!LON) throw new Error('no files in data/ens/' + dir);
  const x0 = LON[0], y0 = LAT[0], dx = LON[1] - LON[0], dy = LAT[1] - LAT[0], per = NX * NY;
  const field = (x, y, td) => { const q = Math.min(NQ - 1, Math.max(0, Math.round(td * 4))), i = Math.round((x - x0) / dx), j = Math.round((y - y0) / dy);
    if (i < 0 || j < 0 || i >= NX || j >= NY) return [0, 0]; const c = q * per + j * NX + i; return [SU[c] / scale, SV[c] / scale]; };
  const filled = new Uint8Array(NQ); for (let q = 0; q < NQ; q++) { const o = q * per; for (let s = 0; s < per; s += 97) if (SU[o + s] || SV[o + s]) { filled[q] = 1; break; } }
  return { field, info: { dir, files: months, steps: NQ, steps_with_data: filled.reduce((a, b) => a + b, 0) } };
}

const loadStokes = days => loadEra5('stokes', 'ust', 'vst', 1000, 5, days);
const loadWind = days => loadEra5('wind', 'u10', 'v10', 100, 80, days);

// CCMP v3.1 10 m wind, one file per day with 00/06/12/18 UTC (data/ens/ccmp/YYYYMMDD.nc, 0.5 deg). Same contract as loadWind.
async function loadCcmp(days) {
  const h5 = await import('h5wasm/node'); await h5.ready;
  let LON, LAT, NX, NY, per, WU, WV; const NQ = days.length * 4; let missing = 0;
  for (const [k, d] of days.entries()) { const fp = D('ccmp/' + d + '.nc'); if (!fs.existsSync(fp)) { missing++; continue; }
    const A = new h5.File(fp, 'r'); if (!LON) { LON = Array.from(A.get('longitude').value); LAT = Array.from(A.get('latitude').value); NX = LON.length; NY = LAT.length; per = NX * NY; WU = new Int16Array(NQ * per); WV = new Int16Array(NQ * per); }
    const u = A.get('uwnd').value, v = A.get('vwnd').value, nt = u.length / per;
    for (let n = 0; n < nt; n++) for (let c = 0; c < per; c++) { const a = u[n * per + c], b = v[n * per + c], q = (k * 4 + n) * per + c;
      WU[q] = isFinite(a) && Math.abs(a) < 80 ? Math.round(a * 100) : 0; WV[q] = isFinite(b) && Math.abs(b) < 80 ? Math.round(b * 100) : 0; }
    A.close(); }
  if (!LON) throw new Error('no CCMP files in data/ens/ccmp');
  // a missing day borrows the nearest present day
  const have = new Uint8Array(days.length); days.forEach((d, k) => { have[k] = fs.existsSync(D('ccmp/' + d + '.nc')) ? 1 : 0; });
  const near = k => { if (have[k]) return k; for (let r = 1; r < days.length; r++) { if (k - r >= 0 && have[k - r]) return k - r; if (k + r < days.length && have[k + r]) return k + r; } return k; };
  const x0 = LON[0], y0 = LAT[0], dx = LON[1] - LON[0], dy = LAT[1] - LAT[0];
  const field = (x, y, td) => { const q0 = Math.min(NQ - 1, Math.max(0, Math.round(td * 4))), k = near(Math.floor(q0 / 4)), q = k * 4 + (q0 % 4), i = Math.round((x - x0) / dx), j = Math.round((y - y0) / dy);
    if (i < 0 || j < 0 || i >= NX || j >= NY) return [0, 0]; const c = q * per + j * NX + i; return [WU[c] / 100, WV[c] / 100]; };
  return { field, info: { source: 'CCMP v3.1', nx: NX, ny: NY, days: days.length, missing_days: missing } };
}

// wrap a drift script's cur() according to the environment; returns { cur, label, wind } (wind only with WIND=era5:
// ERA5 10 m wind in place of MERRA-2, an independent wind product; the label gets '+era5wind')
async function fromEnv(curOscar, days) {
  const P = (process.env.CURRENTS || 'oscar').toLowerCase(), S = process.env.STOKES === '1';
  let cur = curOscar, label = 'oscar';
  if (P !== 'oscar') { const r = await loadCurrents(P, days); cur = r.cur; label = P; console.log('currents', JSON.stringify(r.info)); }
  if (S) { const s = await loadStokes(days), base = cur; cur = (x, y, td) => { const c = base(x, y, td); if (!c) return null; const k = s.field(x, y, td); return [c[0] + k[0], c[1] + k[1]]; }; label += '+stokes'; console.log('stokes', JSON.stringify(s.info)); }
  const WN = (process.env.WIND || '').toLowerCase(); let wind = null;
  if (WN === 'era5' || WN === 'ccmp') { const w = WN === 'era5' ? await loadWind(days) : await loadCcmp(days); wind = w.field; label += '+' + WN + 'wind'; console.log('wind', JSON.stringify(w.info)); }
  return { cur, label, wind };
}
module.exports = { loadCurrents, loadStokes, loadWind, loadCcmp, fromEnv };
