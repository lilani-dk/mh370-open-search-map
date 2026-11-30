// Seismic check for an MH370 impact sound (T-phase): spectrograms 00:00-02:00 UTC 8 March 2014 at open stations
// (IRIS: II.COCO, II.DGAR, AU.XMIS, AU.NWAO; download: see sources/seismic-test.md) with the predicted arrival windows.
//   node src/seismic-spectrograms.mjs
import path from 'path'; import { fileURLToPath } from 'url'; const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
import * as sp from 'seisplotjs'; import fs from 'fs'; import { createRequire } from 'module';
const require = createRequire(import.meta.url); const sharp = require('sharp');
const ST = { DGAR: [-7.412, 72.453], COCO: [-12.19, 96.835], XMIS: [-10.484, 105.646], NWAO: [-32.928, 117.239] };
const ARC = { 25: [101.6, -25], 30: [98.0, -30], 35: [93.3, -35], 38: [89.4, -38] };   // approx. points on the 7th arc
const gc = ([lo1, la1], [la2, lo2]) => { const r = Math.PI / 180, d = Math.acos(Math.min(1, Math.sin(la1 * r) * Math.sin(la2 * r) + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.cos((lo2 - lo1) * r))); return d * 6371; };
const T0 = Date.parse('2014-03-08T00:00:00Z');
for (const sta of Object.keys(ST)) {
  const buf = fs.readFileSync(`${ROOT}/data/seis/${sta}.mseed`);
  const seg = sp.miniseed.seismogramPerChannel(sp.miniseed.parseDataRecords(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length)))[0];
  const y = Float64Array.from(seg.y), fs_ = seg.sampleRate, t0 = seg.startTime.toMillis();
  const N = 256, hop = 128, cols = Math.floor((y.length - N) / hop), rows = N / 2;
  const P = new Float64Array(cols * rows);
  for (let c = 0; c < cols; c++) { const off = c * hop; let m = 0; for (let k = 0; k < N; k++) m += y[off + k]; m /= N;
    for (let f = 1; f < rows; f++) { let re = 0, im = 0; for (let k = 0; k < N; k++) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * k / (N - 1)), v = (y[off + k] - m) * w, a = 2 * Math.PI * f * k / N; re += v * Math.cos(a); im -= v * Math.sin(a); } P[c * rows + f] = Math.log10(re * re + im * im + 1e-9); } }
  // normalise each frequency row by its median, so steady noise is grey and bursts stand out
  for (let f = 1; f < rows; f++) { const v = []; for (let c = 0; c < cols; c++) v.push(P[c * rows + f]); v.sort((a, b) => a - b); const med = v[v.length >> 1]; for (let c = 0; c < cols; c++) P[c * rows + f] -= med; }
  const W = 1400, Hh = 300, img = Buffer.alloc(W * Hh * 3);
  for (let x = 0; x < W; x++) { const tx = (x / W) * 7200, c = Math.floor(((T0 + tx * 1000) - t0) / 1000 * fs_ / hop); for (let yy = 0; yy < Hh; yy++) { const f = Math.max(1, Math.floor((1 - yy / Hh) * (rows - 1))), v = c >= 0 && c < cols ? P[c * rows + f] : 0; const u = Math.max(0, Math.min(255, Math.round(128 + v * 60))); const k = (yy * W + x) * 3; img[k] = u; img[k + 1] = u; img[k + 2] = u; } }
  let svg = `<svg width="${W}" height="${Hh + 40}" xmlns="http://www.w3.org/2000/svg"><text x="6" y="${Hh + 30}" font-family="Arial" font-size="15" fill="#fff">${sta}  00:00-02:00 UTC 8 Mar 2014, 0-${fs_ / 2} Hz (log power vs median). Coloured bands: predicted T-phase arrival for an impact at 00:19-00:28 on the arc at 25/30/35/38 S</text>`;
  for (let m = 0; m <= 120; m += 10) svg += `<line x1="${m / 120 * W}" y1="0" x2="${m / 120 * W}" y2="${Hh}" stroke="#444" stroke-width="1"/><text x="${m / 120 * W + 2}" y="${Hh + 12}" font-size="11" fill="#aaa" font-family="Arial">${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}</text>`;
  const col = { 25: '#ff6b6b', 30: '#ffd43b', 35: '#51cf66', 38: '#4dabf7' };
  for (const [lat, pt] of Object.entries(ARC)) { const d = gc(pt, ST[sta]), tt = d / 1.485; const a = (19 * 60 + tt) / 7200 * W, b = (28 * 60 + tt) / 7200 * W;
    svg += `<rect x="${a}" y="0" width="${b - a}" height="${Hh}" fill="${col[lat]}" fill-opacity="0.18" stroke="${col[lat]}"/><text x="${a + 2}" y="14" font-size="12" fill="${col[lat]}" font-family="Arial">${lat}S</text>`;
    console.log(sta, lat + 'S', Math.round(d) + ' km', 'arrival', new Date(T0 + (19 * 60 + tt) * 1000).toISOString().slice(11, 16) + '-' + new Date(T0 + (28 * 60 + tt) * 1000).toISOString().slice(11, 16)); }
  svg += '</svg>';
  const base = await sharp(img, { raw: { width: W, height: Hh, channels: 3 } }).extend({ bottom: 40, background: '#111' }).png().toBuffer();
  await sharp(base).composite([{ input: Buffer.from(svg), top: 0, left: 0 }]).webp({ quality: 80 }).toFile(`${ROOT}/images/seismic/spec-${sta}.webp`);
}
