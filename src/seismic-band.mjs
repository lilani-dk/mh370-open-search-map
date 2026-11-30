// 2-15 Hz band power in 10 s windows; prints windows above 4x the median.  node src/seismic-band.mjs <file.mseed> <label>
import * as sp from 'seisplotjs'; import fs from 'fs';
// 2-15 Hz band power in 10 s windows (FFT per window); report windows > 4x the median
const [file, label] = process.argv.slice(2);
const buf = fs.readFileSync(file); const s = sp.miniseed.seismogramPerChannel(sp.miniseed.parseDataRecords(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length)))[0];
const y = s.y, f = s.sampleRate, t0 = s.startTime.toMillis(), N = Math.round(f * 10), rows = [];
for (let i = 0; i + N < y.length; i += N) { let m = 0; for (let k = 0; k < N; k++) m += y[i + k]; m /= N; let e = 0;
  for (let b = Math.ceil(2 * N / f); b <= Math.min(N / 2 - 1, Math.floor(15 * N / f)); b++) { let re = 0, im = 0; for (let k = 0; k < N; k++) { const a = 2 * Math.PI * b * k / N, v = y[i + k] - m; re += v * Math.cos(a); im -= v * Math.sin(a); } e += re * re + im * im; }
  rows.push([new Date(t0 + i / f * 1000).toISOString().slice(11, 19), e]); }
const med = rows.map(r => r[1]).sort((a, b) => a - b)[rows.length >> 1];
console.log(label, 'windows > 4x median (2-15 Hz):', rows.filter(r => r[1] > 4 * med).map(r => r[0] + ' x' + (r[1] / med).toFixed(0)).join(', ') || 'none');
