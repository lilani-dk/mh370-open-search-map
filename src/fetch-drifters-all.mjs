// Every real drifting buoy (NOAA Global Drifter Program, 6-hourly, public AWS store, 1979-2023) that was ever in the
// Indian Ocean, for the model-free drift test (src/drift-buoys.js). Same source as src/fetch-drifters.mjs, all years.
// Source: s3://noaa-oar-hourly-gdp-pds/experimental/gdp6h_ragged_sep23.zarr (NOAA AOML / Lumpkin & Centurioni; open data).
//   node src/fetch-drifters-all.mjs   -> data/gdp/drifters-io-all.json  (one record per buoy: id, drogue_lost, [t, lon, lat] every 6 h)
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import { Blosc } from 'numcodecs';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.join(ROOT, 'data', 'gdp');
fs.mkdirSync(OUT, { recursive: true });
const B = 'https://noaa-oar-hourly-gdp-pds.s3.amazonaws.com/experimental/gdp6h_ragged_sep23.zarr';
const blosc = Blosc.fromConfig({ cname: 'lz4', clevel: 5, shuffle: 1 });
const BOX = { south: -50, north: 5, west: 20, east: 120 };
const get = async (v, k, T) => { for (let tr = 0; tr < 5; tr++) { try { const r = await fetch(`${B}/${v}/${k}`); if (!r.ok) throw new Error(v + '/' + k + ' ' + r.status); const o = await blosc.decode(new Uint8Array(await r.arrayBuffer())); return new T(o.buffer, o.byteOffset, o.byteLength / T.BYTES_PER_ELEMENT); } catch (e) { if (tr === 4) throw e; await new Promise(r => setTimeout(r, 2000 * (tr + 1))); } } };
const rowsize = await get('rowsize', 0, Int32Array), ids = await get('id', 0, BigInt64Array), drog = await get('drogue_lost_date', 0, Float32Array);
const off = new Float64Array(rowsize.length + 1); for (let i = 0; i < rowsize.length; i++) off[i + 1] = off[i] + rowsize[i];
const CH = 181780, NCH = Math.ceil(off[rowsize.length] / CH);
console.log(`${rowsize.length} buoys, ${off[rowsize.length]} positions, ${NCH} chunks`);
// lon/lat first; time only for chunks that hold a position in the box
const cache = new Map();
async function chunk(c) {
  if (cache.has(c)) return cache.get(c);
  const lat = await get('lat', c, Float64Array), lon = await get('lon', c, Float64Array);
  let any = false; for (let k = 0; k < lat.length; k++) if (lat[k] >= BOX.south && lat[k] <= BOX.north && lon[k] >= BOX.west && lon[k] <= BOX.east) { any = true; break; }
  const o = { lat, lon, time: any ? await get('time', c, Float64Array) : null };
  cache.set(c, o); for (const k of cache.keys()) if (k < c - 1) cache.delete(k);
  return o;
}
const out = []; let npos = 0, lastC = -1;
for (let i = 0; i < rowsize.length; i++) {
  const pts = [];
  for (let k = off[i]; k < off[i + 1]; k++) {
    const c = Math.floor(k / CH), ch = await chunk(c); if (c !== lastC) { lastC = c; process.stdout.write(c % 16 === 0 ? String(c) : '.'); }
    const y = ch.lat[k % CH], x = ch.lon[k % CH];
    if (!(y >= BOX.south && y <= BOX.north && x >= BOX.west && x <= BOX.east)) continue;
    pts.push([Math.round(ch.time[k % CH]), +x.toFixed(3), +y.toFixed(3)]);
  }
  if (pts.length >= 8) { out.push({ id: String(ids[i]), drogue_lost: isNaN(drog[i]) ? null : Math.round(drog[i]), pts }); npos += pts.length; }
}
fs.writeFileSync(path.join(OUT, 'drifters-io-all.json'), JSON.stringify({ source: B, box: BOX, fetched: new Date().toISOString().slice(0, 10), buoys: out }));
console.log(`\n${out.length} buoys in the Indian Ocean box; ${npos} positions`);
