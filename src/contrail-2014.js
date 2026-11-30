// Looking for MH370's contrail in free night-time infrared satellite images, 7 March 2014.
// VIIRS (Suomi NPP) M15 (10.8 um) and M16 (12.0 um), 750 m, NASA LAADS VNP02MOD/VNP03MOD collection 2. A young ice
// contrail is cold in M15 and shows a positive split-window difference M15-M16 (standard contrail test, e.g. Mannstein
// et al. 1999). Output: equirectangular PNG maps of a region with the known flight path drawn on top.
//   node src/contrail-2014.js <VNP02MOD> <VNP03MOD> <out-prefix> [lat0 lat1 lon0 lon1 step]
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const [F02, F03, OUT, ...b] = process.argv.slice(2);
const [LAT0, LAT1, LON0, LON1, STEP] = b.length ? b.map(Number) : [0, 14, 88, 101, 0.008];
const ROOT = path.join(__dirname, '..');

function png(file, W, H, rgb) {   // minimal RGB PNG writer
  const crc = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return buf => { let c = 0xffffffff; for (const x of buf) c = t[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }; })();
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2;
  const raw = Buffer.alloc((W * 3 + 1) * H); for (let y = 0; y < H; y++) { raw[y * (W * 3 + 1)] = 0; rgb.copy(raw, y * (W * 3 + 1) + 1, y * W * 3, (y + 1) * W * 3); }
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}

(async () => {
  const h5 = await import('h5wasm/node'); await h5.ready;
  const g = new h5.File(F03, 'r'), d = new h5.File(F02, 'r'); const MODIS = /MYD021KM|MOD021KM/.test(F02);
  const GP = MODIS ? 'HDFEOS/SWATHS/MODIS_Swath_Type_GEO/Geolocation Fields/' : 'geolocation_data/'; const lat = g.get(GP + (MODIS ? 'Latitude' : 'latitude')).value, lon = g.get(GP + (MODIS ? 'Longitude' : 'longitude')).value;
  const [NL, NP] = g.get(GP + (MODIS ? 'Latitude' : 'latitude')).shape;
  const bt = band => { const v = d.get('observation_data/' + band).value, lut = d.get('observation_data/' + band + '_brightness_temperature_lut').value; const o = new Float32Array(v.length); for (let i = 0; i < v.length; i++) o[i] = v[i] >= 65532 ? NaN : lut[v[i]]; return o; };
  let b15, b16;
  if (MODIS) { // Aqua MODIS bands 31 (11.03 um) and 32 (12.02 um): radiance = scale*(DN-offset), Planck inverse
    const ds = d.get('HDFEOS/SWATHS/MODIS_SWATH_Type_L1B/Data Fields/EV_1KM_Emissive'), v = ds.value, sc = String(ds.attrs.radiance_scales.value).split(',').map(Number), of = String(ds.attrs.radiance_offsets.value).split(',').map(Number);
    const n = NL * NP, inv = (L, wl) => { const c1 = 1.191042e8, c2 = 1.4387752e4; return c2 / (wl * Math.log(1 + c1 / (Math.pow(wl, 5) * L))); };
    const one = (bi, wl) => { const o = new Float32Array(n); for (let i = 0; i < n; i++) { const x = v[bi * n + i]; o[i] = x >= 32767 ? NaN : inv(sc[bi] * (x - of[bi]), wl); } return o; };
    b15 = one(10, 11.03); b16 = one(11, 12.02);
  } else { b15 = bt('M15'); b16 = bt('M16'); }
  const t = MODIS ? new Float64Array(NL) : g.get('scan_line_attributes/ev_mid_time').value;   // seconds since 1993-01-01 (TAI-ish); used only for the time label
  const W = Math.round((LON1 - LON0) / STEP), H = Math.round((LAT1 - LAT0) / STEP);
  const T = new Float32Array(W * H).fill(NaN), D = new Float32Array(W * H).fill(NaN), TS = new Float64Array(W * H).fill(NaN);
  for (let i = 0; i < NL * NP; i++) { const y = lat[i], x = lon[i]; if (y < LAT0 || y >= LAT1 || x < LON0 || x >= LON1 || isNaN(b15[i])) continue;
    const c = ((x - LON0) / STEP) | 0, r = ((LAT1 - y) / STEP) | 0, k = r * W + c; T[k] = b15[i]; D[k] = b15[i] - b16[i]; TS[k] = t[(i / NP / 16) | 0]; }
  // fill 1-pixel holes from the bow-tie / grid mismatch
  for (const A of [T, D]) for (let r = 1; r < H - 1; r++) for (let c = 1; c < W - 1; c++) { const k = r * W + c; if (!isNaN(A[k])) continue; let s = 0, n = 0; for (const o of [-1, 1, -W, W]) if (!isNaN(A[k + o])) { s += A[k + o]; n++; } if (n >= 2) A[k] = s / n; }
  const draw = (A, lo, hi, name) => { const rgb = Buffer.alloc(W * H * 3);
    for (let k = 0; k < W * H; k++) { let v = isNaN(A[k]) ? 0 : Math.max(0, Math.min(1, (A[k] - lo) / (hi - lo))); if (name === 'bt') v = 1 - v; const u = Math.round(255 * v); rgb[k * 3] = rgb[k * 3 + 1] = rgb[k * 3 + 2] = isNaN(A[k]) ? 40 : u; if (isNaN(A[k])) rgb[k * 3 + 2] = 80; }
    // overlay: flight path (published positions up to 18:22) and graticule
    const put = (x, y, col) => { const c = Math.round((x - LON0) / STEP), r = Math.round((LAT1 - y) / STEP); if (c >= 0 && c < W && r >= 0 && r < H) { const k = r * W + c; rgb[k * 3] = col[0]; rgb[k * 3 + 1] = col[1]; rgb[k * 3 + 2] = col[2]; } };
    for (let x = Math.ceil(LON0); x <= LON1; x++) for (let y = LAT0; y < LAT1; y += STEP * 3) put(x, y, [0, 90, 160]);
    for (let y = Math.ceil(LAT0); y <= LAT1; y++) for (let x = LON0; x < LON1; x += STEP * 3) put(x, y, [0, 90, 160]);
    const fp = JSON.parse(fs.readFileSync(path.join(ROOT, 'layers', 'flight-path.geojson'))).features;
    for (const f of fp) { const cs = f.geometry.type === 'LineString' ? f.geometry.coordinates : f.geometry.type === 'MultiLineString' ? f.geometry.coordinates.flat() : [];
      for (let i = 1; i < cs.length; i++) { const [x0, y0] = cs[i - 1], [x1, y1] = cs[i]; const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / STEP); for (let j = 0; j <= n; j += 3) put(x0 + (x1 - x0) * j / n, y0 + (y1 - y0) * j / n, [255, 60, 60]); } }
    png(`${OUT}-${name}.png`, W, H, rgb); };
  // contrast from the scene itself
  const q = (A, p) => { const s = [...A].filter(v => !isNaN(v)).sort((a, b) => a - b); return s[Math.floor(p * (s.length - 1))]; };
  draw(T, q(T, 0.02), q(T, 0.98), 'bt');
  draw(D, q(D, 0.05), q(D, 0.995), 'btd');
  let tn = 0, tmin = Infinity, tmax = -Infinity; for (const v of TS) if (!isNaN(v)) { tn++; if (v < tmin) tmin = v; if (v > tmax) tmax = v; } const ts = { length: tn }; const t0 = new Date(Date.UTC(1993, 0, 1) + tmin * 1000), t1 = new Date(Date.UTC(1993, 0, 1) + tmax * 1000);
  console.log(`${W}x${H}, scan time ${t0.toISOString().slice(11, 19)}-${t1.toISOString().slice(11, 19)} UTC (approx, before leap seconds), BT range ${q(T, 0.02).toFixed(1)}-${q(T, 0.98).toFixed(1)} K, BTD p99.5 ${q(D, 0.995).toFixed(2)} K, coverage ${(100 * ts.length / (W * H)).toFixed(0)}%`);
})().catch(e => { console.error(e); process.exit(1); });
