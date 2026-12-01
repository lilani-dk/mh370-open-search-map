// Pictures for the sonar re-scan popups (owner 2026-12-01): for each flag in the layer and the two known wrecks, a 1 km
// close-up (the popup picture) and a 3 km view (opened full size), cut from Geoscience Australia's public 5 m mosaic the
// flag came from. Bright = strong echo, purple = no data, the ring marks the flag. Native 5 m pixels, enlarged without
// smoothing, so nothing is invented between pixels.
//   needs data/sonar-raw/ (src/sonar-scan.js fetch) and layers/sonar-scan.geojson
//   node src/sonar-images.js   -> images/sonar/*.webp   (then node src/sonar-scan-layer.js adds them to the layer)
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const sharp = require('sharp');
const { cropPng } = require('./sonar-scan');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'images', 'sonar');
const J = JSON.parse(fs.readFileSync(path.join(ROOT, 'sources', 'sonar-scan.json'), 'utf8'));
const L = JSON.parse(fs.readFileSync(path.join(ROOT, 'layers', 'sonar-scan.geojson'), 'utf8')).features;
fs.mkdirSync(OUT, { recursive: true });
const tmp = path.join(os.tmpdir(), 'mh370-sonar-img.png');
(async () => {
  const jobs = [];
  for (const f of L) {
    const p = f.properties, [lon, lat] = f.geometry.coordinates;
    if (p.kind === 'sonar-flag') {
      const c = J.candidates.find(x => x.rank === p.rank) || J.candidates.reduce((b, x) => Math.hypot(x.lat - lat, x.lon - lon) < Math.hypot(b.lat - lat, b.lon - lon) ? x : b);
      jobs.push({ id: 'flag-' + p.rank, mosaic: c.mosaic, lat: c.lat, lon: c.lon, size: c.maxDim_m || p.size_m || 40 });
    } else if (p.kind === 'sonar-wreck') {
      const ctl = J.controls.find(x => p.label.startsWith(x.id));
      if (ctl && ctl.best) jobs.push({ id: 'wreck-' + ctl.id.toLowerCase(), mosaic: ctl.best.mosaic, lat: ctl.best.lat, lon: ctl.best.lon, size: ctl.best.maxDim_m || 80 });
    }
  }
  for (const j of jobs) {
    for (const [suffix, half, px] of [['', 1000, 400], ['-full', 500, 800]]) {
      await cropPng(j.mosaic, j.lat, j.lon, half, tmp, Math.max(20, j.size));
      await sharp(tmp).resize(px, px, { fit: 'fill', kernel: 'nearest' }).webp({ quality: 70 }).toFile(path.join(OUT, j.id + suffix + '.webp'));
    }
  }
  try { fs.unlinkSync(tmp); } catch {}
  const kb = fs.readdirSync(OUT).reduce((s, f) => s + fs.statSync(path.join(OUT, f)).size, 0) / 1024;
  console.log('sonar images:', jobs.length, 'spots,', fs.readdirSync(OUT).length, 'files,', Math.round(kb), 'KB');
})().catch(e => { console.error(e); process.exit(1); });
