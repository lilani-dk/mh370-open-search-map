// Real drifting buoys (NOAA Global Drifter Program, 6-hourly, public AWS store) that were in the southern Indian Ocean
// between March 2014 and December 2016, for testing the drift model (src/drift-test.js). Reads only the chunks needed.
// Source: s3://noaa-oar-hourly-gdp-pds/experimental/gdp6h_ragged_sep23.zarr (NOAA AOML / Lumpkin & Centurioni; open data).
//   node src/fetch-drifters.mjs   -> data/drifters-2014-2016.json
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import { Blosc } from 'numcodecs';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const B = 'https://noaa-oar-hourly-gdp-pds.s3.amazonaws.com/experimental/gdp6h_ragged_sep23.zarr';
const blosc = Blosc.fromConfig({ cname: 'lz4', clevel: 5, shuffle: 1 });
const T0 = Date.UTC(2014, 2, 8) / 1000, T1 = Date.UTC(2016, 11, 31) / 1000;
const BOX = { south: -45, north: -10, west: 50, east: 115 };
const get = async (v, k, T) => { for (let tr = 0; tr < 4; tr++) { try { const r = await fetch(`${B}/${v}/${k}`); if (!r.ok) throw new Error(r.status); const o = await blosc.decode(new Uint8Array(await r.arrayBuffer())); return new T(o.buffer, o.byteOffset, o.byteLength / T.BYTES_PER_ELEMENT); } catch (e) { if (tr === 3) throw e; } } };
const rowsize = await get('rowsize', 0, Int32Array), ids = await get('id', 0, BigInt64Array);
const start = await get('start_date', 0, Float32Array), end = await get('end_date', 0, Float32Array), drog = await get('drogue_lost_date', 0, Float32Array);
const off = new Float64Array(rowsize.length + 1); for (let i = 0; i < rowsize.length; i++) off[i + 1] = off[i] + rowsize[i];
const pick = []; for (let i = 0; i < rowsize.length; i++) if (end[i] >= T0 && start[i] <= T1) pick.push(i);
const CH = 181780, chunks = new Set(); for (const i of pick) for (let c = Math.floor(off[i] / CH); c <= Math.floor((off[i + 1] - 1) / CH); c++) chunks.add(c);
console.log(`${pick.length} buoys active in the period; ${chunks.size} of 256 chunks needed`);
const cache = {};
for (const c of [...chunks].sort((a, b) => a - b)) { cache[c] = { lat: await get('lat', c, Float64Array), lon: await get('lon', c, Float64Array), time: await get('time', c, Float64Array) }; process.stdout.write('.'); }
const at = (v, k) => cache[Math.floor(k / CH)][v][k % CH];
const out = [];
for (const i of pick) { const pts = [];
  for (let k = off[i]; k < off[i + 1]; k++) { const t = at('time', k), y = at('lat', k), x = at('lon', k); if (t < T0 || t > T1 || !(y >= BOX.south && y <= BOX.north && x >= BOX.west && x <= BOX.east)) continue; pts.push([Math.round(t), +x.toFixed(3), +y.toFixed(3)]); }
  if (pts.length >= 40) out.push({ id: String(ids[i]), drogue_lost: isNaN(drog[i]) ? null : Math.round(drog[i]), pts }); }
fs.writeFileSync(path.join(ROOT, 'data', 'drifters-2014-2016.json'), JSON.stringify(out));
console.log(`\n${out.length} buoys with 10+ days in the region; ${out.reduce((s, d) => s + d.pts.length, 0)} positions`);
