// Reader for the Curtin/IMOS sea-noise logger files in the IMOS "MH370" pack (data/imos/raw/MH370, CC BY 4.0,
// https://imos-data.s3-ap-southeast-2.amazonaws.com/IMOS/ANMN/Acoustic/MH370.zip). Port of the pack's load_loggerdatanew.m:
// 5 header lines, big-endian uint16 samples, a text footer from the last "Record" in the final 1000 bytes; counts -> volts
// over 0-5 V, mean removed. File start times come from IMOSFilesLocation<set>.txt (clock drift already corrected).
'use strict';
const fs = require('fs'), path = require('path');
const DIR = path.join(__dirname, '..', 'data', 'imos', 'raw', 'MH370');
const SETS = {
  3315: { name: 'Perth Canyon (3315)', dir: '3315_PerthCanyon', lat: -(31 + 52.033 / 60), lon: 115 + 0.068 / 60, sens_db: -197.8 },
  3376: { name: 'Perth Canyon (3376)', dir: '3376_PerthCanyon', lat: -(31 + 50.530 / 60), lon: 115 + 0.824 / 60, sens_db: -196 },
  3250: { name: 'Scott Reef (3250)', dir: '3250_ScottReef', lat: -(15 + 29.002 / 60), lon: 121 + 15.060 / 60, sens_db: null },
};
function files(set) {
  const txt = fs.readFileSync(path.join(DIR, `IMOSFilesLocation${set}.txt`), 'utf8');
  const out = [];
  for (const m of txt.matchAll(/^(\w+\.DAT)\s+(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d\.\d+)/gim)) {
    const f = path.join(DIR, SETS[set].dir, m[1]);
    if (fs.existsSync(f)) out.push({ file: f, name: m[1], t0: Date.parse(m[2].replace(' ', 'T') + 'Z') });
  }
  return out.sort((a, b) => a.t0 - b.t0);
}
function read(file) {
  const b = fs.readFileSync(file);
  let p = 0; const header = [];
  for (let i = 0; i < 5; i++) { const e = b.indexOf(10, p); header.push(b.toString('latin1', p, e)); p = e + 1; }
  const rate = +header[2].match(/Rate\s+(\d+)/)[1];
  const ch = (header[3].match(/C0=(\d)/)?.[1] | 0) + (header[3].match(/C1=(\d)/)?.[1] | 0) + (header[4].match(/C2=(\d)/)?.[1] | 0) + (header[4].match(/C3=(\d)/)?.[1] | 0) || 1;
  const tail = b.toString('latin1', b.length - 1000), z = tail.indexOf('Record');
  const end = b.length - (1000 - z) - 2;
  const n = Math.floor((end - p) / (2 * ch)), v = new Float64Array(n);
  let mean = 0;
  for (let i = 0; i < n; i++) { v[i] = b.readUInt16BE(p + 2 * i * ch) * 5 / 65536; mean += v[i]; }
  mean /= n; for (let i = 0; i < n; i++) v[i] -= mean;
  return { fs: rate / ch, v, header };
}
module.exports = { SETS, files, read, DIR };
if (require.main === module) {
  for (const set of Object.keys(SETS)) {
    const fl = files(set), first = fl[0], r = read(first.file);
    console.log(SETS[set].name, fl.length, 'files', new Date(first.t0).toISOString(), '->', new Date(fl[fl.length - 1].t0).toISOString(), `fs ${r.fs} Hz, ${(r.v.length / r.fs).toFixed(1)} s per file`);
    const win = fl.filter(f => f.t0 >= Date.parse('2014-03-08T00:00:00Z') && f.t0 < Date.parse('2014-03-08T02:15:00Z'));
    console.log('  00:00-02:15 UTC:', win.map(f => { const s = new Date(f.t0).toISOString().slice(11, 19), e = new Date(f.t0 + r.v.length / r.fs * 1000).toISOString().slice(11, 19); return `${s}-${e}`; }).join('  '));
  }
}
