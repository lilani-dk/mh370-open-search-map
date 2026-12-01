// Scan the IMOS MH370 recordings (src/hydro-read.js) from 00:00 to 02:30 UTC on 8 March 2014 for short low-frequency
// sounds (an impact's T-phase arrives through the deep sound channel as a burst of a few seconds to a minute, mostly below
// 100 Hz). Per file: band levels every 0.5 s (1 s Hann frames) in 8-30, 30-100 and 100-300 Hz; a "transient" is a run of
// at least 2 s where a band is >= THRESH_DB above that file's median. Also writes a spectrogram PNG per file (0-300 Hz) to
// data/imos/spec/ so every candidate can be checked by eye.
//   node src/hydro-scan.js   -> sources/hydro-scan.json
'use strict';
const fs = require('fs'), path = require('path'), { PNG } = require('pngjs');
const { SETS, files, read } = require('./hydro-read');
const ROOT = path.join(__dirname, '..'), SPEC = path.join(ROOT, 'data', 'imos', 'spec');
const FROM = Date.parse('2014-03-08T00:00:00Z'), TO = Date.parse('2014-03-08T02:30:00Z');
const BANDS = [[8, 30], [30, 100], [100, 300]], THRESH_DB = 6, MIN_S = 2, N = 8192, HOP = 0.5;
fs.mkdirSync(SPEC, { recursive: true });
// radix-2 FFT (in place)
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) { const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a);
    for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let k = 0; k < len / 2; k++) { const ur = re[i + k], ui = im[i + k], vr = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci, vi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
      re[i + k] = ur + vr; im[i + k] = ui + vi; re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } } }
}
const iso = t => new Date(t).toISOString().slice(11, 19);
const out = {};
for (const set of Object.keys(SETS)) {
  out[set] = [];
  for (const f of files(set).filter(f => f.t0 >= FROM - 6e5 && f.t0 < TO)) {
    const { fs: rate, v } = read(f.file), W = rate, step = Math.round(HOP * rate), frames = Math.floor((v.length - W) / step) + 1;
    const hann = new Float64Array(W).map((_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (W - 1)));
    const df = rate / N, maxBin = Math.ceil(300 / df), spec = [], lv = BANDS.map(() => new Float64Array(frames));
    for (let k = 0; k < frames; k++) {
      const re = new Float64Array(N), im = new Float64Array(N);
      for (let i = 0; i < W; i++) re[i] = v[k * step + i] * hann[i];
      fft(re, im);
      const p = new Float64Array(maxBin); for (let b = 0; b < maxBin; b++) p[b] = re[b] * re[b] + im[b] * im[b];
      spec.push(p);
      BANDS.forEach(([lo, hi], j) => { let s = 0; for (let b = Math.ceil(lo / df); b <= Math.floor(hi / df); b++) s += p[b]; lv[j][k] = 10 * Math.log10(s + 1e-30); });
    }
    // transients: runs above median + THRESH_DB
    const events = [];
    BANDS.forEach(([lo, hi], j) => {
      const sorted = [...lv[j]].sort((a, b) => a - b), med = sorted[sorted.length >> 1];
      let start = -1, peak = -Infinity;
      for (let k = 0; k <= frames; k++) { const up = k < frames && lv[j][k] - med >= THRESH_DB;
        if (up) { if (start < 0) { start = k; peak = -Infinity; } peak = Math.max(peak, lv[j][k] - med); }
        else if (start >= 0) { const dur = (k - start) * HOP; if (dur >= MIN_S) events.push({ band: `${lo}-${hi} Hz`, utc: iso(f.t0 + start * HOP * 1000), t_in_file_s: +(start * HOP).toFixed(1), duration_s: dur, peak_db_above_median: +peak.toFixed(1) }); start = -1; } }
    });
    // spectrogram PNG: x = frames, y = 0-300 Hz (low at the bottom), dB scaled per file between the 5th and 99.5th percentile
    const all = spec.flatMap(p => [...p].map(x => 10 * Math.log10(x + 1e-30))).sort((a, b) => a - b), lo = all[Math.floor(all.length * 0.05)], hi = all[Math.floor(all.length * 0.995)];
    const png = new PNG({ width: frames, height: maxBin });
    for (let x = 0; x < frames; x++) for (let y = 0; y < maxBin; y++) { const d = 10 * Math.log10(spec[x][maxBin - 1 - y] + 1e-30), u = Math.max(0, Math.min(1, (d - lo) / (hi - lo)));
      const i = (y * frames + x) * 4; png.data[i] = Math.round(255 * Math.min(1, u * 1.6)); png.data[i + 1] = Math.round(255 * Math.max(0, u * 1.6 - 0.6)); png.data[i + 2] = Math.round(255 * (0.25 + 0.5 * u * (1 - u))); png.data[i + 3] = 255; }
    const img = `${set}-${iso(f.t0).replace(/:/g, '')}.png`; fs.writeFileSync(path.join(SPEC, img), PNG.sync.write(png));
    out[set].push({ file: f.name, start_utc: iso(f.t0), end_utc: iso(f.t0 + v.length / rate * 1000), spectrogram: 'data/imos/spec/' + img, events });
    console.log(`${SETS[set].name} ${iso(f.t0)}  ${events.length ? events.map(e => `${e.utc} ${e.band} ${e.duration_s}s +${e.peak_db_above_median}dB`).join(' | ') : '-'}`);
  }
}
fs.writeFileSync(path.join(ROOT, 'sources', 'hydro-scan.json'), JSON.stringify({ built: new Date().toISOString().slice(0, 10), bands_hz: BANDS, threshold_db: THRESH_DB, min_s: MIN_S, frame_s: 1, hop_s: HOP, sets: out }, null, 1) + '\n');
