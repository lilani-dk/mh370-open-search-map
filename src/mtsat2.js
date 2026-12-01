// MTSAT-2 (JMA, 145.0°E) gridded infrared, Chiba University CEReS archive (free anonymous FTP, tools/mtsat2-dl.sh).
// Each <YYYYMMDDhhmm>.ir.tar.bz2 holds four 3000x3000 big-endian count grids (0.04°, 80.02-199.98°E, 59.98°N-59.98°S,
// first row north) and the JMA calibration tables (count -> brightness temperature) per image segment:
//   IR1 10.8 µm, IR2 12.0 µm, IR3 6.8 µm (water vapour), IR4 3.7 µm (shortwave IR, the fire channel).
// DK01 = full disc (files at hh:32), DK03 = southern half disc (files at hh:14). The segment headers carry a time stamp
// for each 275-line block of the native scan; scanTime() turns a latitude/longitude into the time the scan passed it.
// read() crops the arc region and caches it as Float32 in data/mtsat2/crop/<stamp>.bin so re-runs are fast.
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), RAW = path.join(ROOT, 'data', 'mtsat2', 'raw'), CROP = path.join(ROOT, 'data', 'mtsat2', 'crop');
const N = 3000, D = 0.04, LON0 = 80.02, LAT0 = 59.98;
// crop: 16-44°S, 80-110°E
const R0 = Math.round((LAT0 + 16) / D), R1 = Math.round((LAT0 + 44) / D), C0 = 0, C1 = Math.round((110 - LON0) / D);
const NR = R1 - R0 + 1, NC = C1 - C0 + 1, CH = ['IR1', 'IR2', 'IR4'];
const latOf = r => LAT0 - D * (R0 + r), lonOf = c => LON0 + D * (C0 + c);
const TAR = fs.existsSync('C:/Program Files/Git/usr/bin/tar.exe') ? 'C:/Program Files/Git/usr/bin/tar.exe' : 'tar';

const ENV = { ...process.env, PATH: 'C:/Program Files/Git/usr/bin;C:/Program Files/Git/mingw64/bin;' + process.env.PATH };
// extract the whole archive once into data/mtsat2/tmp/<stamp>/ (Git's tar + bzip2; relative path so the drive letter
// does not confuse tar), read it, then remove that one temporary folder
function extract(file, stamp) {
  const dir = path.join(ROOT, 'data', 'mtsat2', 'tmp', stamp); fs.mkdirSync(dir, { recursive: true });
  execFileSync(TAR, ['xjf', path.relative(dir, file).split(path.sep).join('/')], { cwd: dir, env: ENV, maxBuffer: 1e7 });
  return dir;
}
function parseHdr(txt) {
  const tab = [], m = txt.match(/Data_Definition_Block[\s\S]*?(?=\n\s*\n|Header Type #4)/);
  for (const ln of (m ? m[0] : '').split(/\r?\n/)) { const q = ln.match(/^(\d+):=([\d.]+)/); if (q && +q[1] !== 65535) tab.push([+q[1], +q[2]]); }
  const g = k => { const q = txt.match(new RegExp(k + '\\s*:\\s*(-?[\\d.]+)')); return q ? +q[1] : null; };
  return { tab, day: g('CDS_T_Field2'), ms: g('CDS_T_Field4'), seg: g('Image_Segm_Seq_No'), nseg: g('Total_No_Image_Segm'), line0: g('Line_No_Image_Segm'),
    cfac: g('CFAC'), lfac: g('LFAC'), coff: g('COFF'), loff: g('LOFF') };
}
// count -> K by linear interpolation in the JMA table (counts rising, temperature falling); outside the table = NaN
function lut(tab) {
  const out = new Float32Array(65536).fill(NaN);
  for (let k = 1; k < tab.length; k++) { const [c0, t0] = tab[k - 1], [c1, t1] = tab[k]; for (let c = c0; c <= c1; c++) out[c] = t0 + (t1 - t0) * (c - c0) / (c1 - c0); }
  return out;
}
// read one time stamp: { stamp, disc: 'DK01'|'DK03', bt: {IR1, IR2, IR4} Float32Array(NR*NC), segs: [{line0, t_end_ms}], nav }
function read(stamp) {
  fs.mkdirSync(CROP, { recursive: true });
  const cf = path.join(CROP, stamp + '.bin'), mf = path.join(CROP, stamp + '.json');
  const meta0 = fs.existsSync(mf) ? JSON.parse(fs.readFileSync(mf, 'utf8')) : null;
  if (meta0 && meta0.v === 2 && fs.existsSync(cf)) {
    const meta = meta0, buf = fs.readFileSync(cf), all = new Float32Array(buf.buffer, buf.byteOffset, buf.length / 4);
    const bt = {}; CH.forEach((c, i) => { bt[c] = all.slice(i * NR * NC, (i + 1) * NR * NC); }); return { ...meta, bt };
  }
  const file = path.join(RAW, stamp + '.ir.tar.bz2'); if (!fs.existsSync(file)) return null;
  const dir = extract(file, stamp), names = fs.readdirSync(dir), img = names.find(n => /IMG_DK0\dIR1_/.test(n)); if (!img) return null;
  const disc = img.match(/DK0\d/)[0], bt = {}, out = new Uint8Array(NR * NC); let segs = [], nav = null;
  for (const c of CH) {
    const hdrs = names.filter(n => n.startsWith('hdr_' + c.toLowerCase() + '_')).sort().map(n => parseHdr(fs.readFileSync(path.join(dir, n), 'latin1')));
    if (c === 'IR1') { segs = hdrs.map(h => ({ seg: h.seg, line0: h.line0, t_end_ms: Date.UTC(1958, 0, 1) + h.day * 864e5 + h.ms })); const h = hdrs[0]; nav = { cfac: h.cfac, lfac: h.lfac, coff: h.coff, loff: h.loff, nseg: h.nseg }; }
    const L = lut(hdrs[0].tab), raw = fs.readFileSync(path.join(dir, `IMG_${disc}${c}_${stamp}.geoss`)), a = new Float32Array(NR * NC);
    for (let r = 0; r < NR; r++) for (let k = 0; k < NC; k++) { const o = 2 * ((R0 + r) * N + C0 + k), cnt = raw[o] * 256 + raw[o + 1]; const p = r * NC + k;
      // IR1 count 0 = outside the scan (half discs); in the other channels count 0 is a real saturated (>=320 K) value
      if (c === 'IR1') out[p] = cnt === 0 ? 1 : 0; a[p] = cnt === 65535 || out[p] ? NaN : L[cnt]; }
    bt[c] = a;
  }
  for (const n of names) fs.unlinkSync(path.join(dir, n)); fs.rmdirSync(dir);
  const meta = { v: 2, stamp, disc, segs, nav };
  fs.writeFileSync(mf, JSON.stringify(meta)); fs.writeFileSync(cf, Buffer.concat(CH.map(c => Buffer.from(bt[c].buffer))));
  return { ...meta, bt };
}
// CGMS normalized geostationary projection (sub-satellite 145.0°E): native line/column and viewing geometry for a point
const SUB = 145.0, RE = 6378.137, RP = 6356.7523, H = 42164, rad = Math.PI / 180;
function view(lat, lon) {
  const cl = Math.atan(RP * RP / (RE * RE) * Math.tan(lat * rad)), rl = RP / Math.sqrt(1 - (RE * RE - RP * RP) / (RE * RE) * Math.cos(cl) ** 2);
  const r1 = H - rl * Math.cos(cl) * Math.cos((lon - SUB) * rad), r2 = -rl * Math.cos(cl) * Math.sin((lon - SUB) * rad), r3 = rl * Math.sin(cl);
  const rn = Math.hypot(r1, r2, r3), x = Math.atan(-r2 / r1) / rad, y = Math.asin(-r3 / rn) / rad;
  // satellite zenith angle at the ground point
  const px = rl * Math.cos(cl) * Math.cos((lon - SUB) * rad), py = rl * Math.cos(cl) * Math.sin((lon - SUB) * rad), pz = rl * Math.sin(cl);
  const sx = H - px, sy = -py, sz = -pz, up = [Math.cos(lat * rad) * Math.cos((lon - SUB) * rad), Math.cos(lat * rad) * Math.sin((lon - SUB) * rad), Math.sin(lat * rad)];
  const vza = Math.acos((sx * up[0] + sy * up[1] + sz * up[2]) / rn) / rad;
  return { x, y, range_km: rn, vza };
}
// time the scan passed a latitude/longitude: native line from the projection, then interpolate the segment end stamps
function scanTime(img, lat, lon) {
  const v = view(lat, lon), line = img.nav.loff + v.y * img.nav.lfac / 65536;
  const s = img.segs; if (!s.length) return null;
  const per = s.length > 1 ? (s[1].t_end_ms - s[0].t_end_ms) : 160e3, nl = 275;
  const k = Math.min(s.length - 1, Math.max(0, Math.floor((line - 1) / nl))), frac = ((line - 1) - k * nl) / nl;
  const tStart = k === 0 ? s[0].t_end_ms - per : s[k - 1].t_end_ms;
  return tStart + frac * (s[k].t_end_ms - tStart);
}
// native footprint area (km²) at a ground point: 4 km nadir sampling, stretched by range and by obliquity
function pixelArea(lat, lon) { const v = view(lat, lon), s = 4 * v.range_km / (H - RE); return { area_km2: s * s / Math.cos(v.vza * rad), vza: v.vza, along_km: s / Math.cos(v.vza * rad), across_km: s }; }
module.exports = { read, view, scanTime, pixelArea, NR, NC, latOf, lonOf, RAW, D };
