// ERA5 pressure-level wind + temperature (hourly, 0.25 deg) as a drop-in for the NCEP/NCAR R1 lookup in src/flight-paths.js
// and src/flight-manoeuvre.js (option --era5). File from src/era5-fetch.js: data/era5/era5-pl-2014-03-07-08.nc (netCDF4 = HDF5,
// read with h5wasm). Same interpolation as the R1 path: bilinear in lat/lon, linear in time, linear in log(pressure).
'use strict';
const path = require('path'), fs = require('fs');
const FILE = path.join(__dirname, '..', 'data', 'era5', 'era5-pl-2014-03-07-08.nc');
const T_REF = Date.UTC(2014, 2, 7) / 1000;   // seconds since 1970 of 7 Mar 2014 00:00 UTC (= 0 in the fit's time scale)

async function load(file = FILE) {
  if (!fs.existsSync(file)) throw new Error('missing ' + file + ': run node src/era5-fetch.js (needs a CDS account)');
  const h5 = await import('h5wasm/node'); await h5.ready;
  const f = new h5.File(file, 'r');
  const num = k => Array.from(f.get(k).value, Number);
  const time = num('valid_time'), lev = num('pressure_level'), lat = num('latitude'), lon = num('longitude');
  const get = k => { const d = f.get(k), a = d.attrs, v = d.value, sf = a.scale_factor ? Number(a.scale_factor.value) : 1, ao = a.add_offset ? Number(a.add_offset.value) : 0;
    const out = new Float32Array(v.length); for (let i = 0; i < v.length; i++) out[i] = v[i] * sf + ao;
    for (let i = 0; i < out.length; i += 9973) if (!Number.isFinite(out[i]) || Math.abs(out[i]) > 1e4) throw new Error(`ERA5 ${k}: bad value ${out[i]}`);
    return out; };
  const U = get('u'), V = get('v'), T = get('t'); f.close();
  const NT = time.length, NL = lev.length, NY = lat.length, NX = lon.length, dlat = lat[1] - lat[0], dlon = lon[1] - lon[0], dt = time[1] - time[0];
  // regular grid checks (latitude runs north to south in ERA5: dlat < 0)
  for (let i = 1; i < NY; i++) if (Math.abs(lat[i] - lat[i - 1] - dlat) > 1e-6) throw new Error('ERA5 latitude not regular');
  for (let i = 1; i < NX; i++) if (Math.abs(lon[i] - lon[i - 1] - dlon) > 1e-6) throw new Error('ERA5 longitude not regular');
  for (let i = 1; i < NT; i++) if (time[i] - time[i - 1] !== dt) throw new Error('ERA5 time not regular');
  for (let i = 1; i < NL; i++) if (!(lev[i] < lev[i - 1])) throw new Error('ERA5 levels not decreasing');
  const LL = lev.map(Math.log), t0 = time[0] - T_REF;
  function wx(t, la, lo, pHpa) {
    const ft = Math.max(0, Math.min(NT - 1.0001, (t - t0) / dt)), it = Math.floor(ft), at = ft - it, lp = Math.log(pHpa);
    let il = 0; while (il < NL - 2 && lp < LL[il + 1]) il++;
    const al = Math.max(0, Math.min(1, (lp - LL[il]) / (LL[il + 1] - LL[il])));
    const fi = Math.max(0, Math.min(NY - 1.0001, (la - lat[0]) / dlat)), fj = Math.max(0, Math.min(NX - 1.0001, (lo - lon[0]) / dlon)), i = Math.floor(fi), j = Math.floor(fj), a = fi - i, b = fj - j;
    const f = arr => { let s = 0;
      for (let q = 0; q < 2; q++) { const wt = q ? at : 1 - at; if (!wt) continue;
        for (let r = 0; r < 2; r++) { const wl = r ? al : 1 - al; if (!wl) continue;
          const o = ((it + q) * NL + il + r) * NY * NX, p0 = o + i * NX + j, p1 = p0 + NX;
          s += wt * wl * ((1 - a) * ((1 - b) * arr[p0] + b * arr[p0 + 1]) + a * ((1 - b) * arr[p1] + b * arr[p1 + 1])); } }
      return s; };
    return { u: f(U), v: f(V), T: f(T) };
  }
  return { wx, info: { file: path.relative(path.join(__dirname, '..'), file).replace(/\\/g, '/'), bytes: fs.statSync(file).size, levels_hpa: lev, hours: NT,
    first_utc: new Date(time[0] * 1000).toISOString(), last_utc: new Date(time[NT - 1] * 1000).toISOString(), lat: [lat[0], lat[NY - 1]], lon: [lon[0], lon[NX - 1]], grid_deg: Math.abs(dlat) } };
}
module.exports = { load };
