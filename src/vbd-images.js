// Satellite crops for the ship lights layer: the VIIRS Day/Night Band (Suomi NPP, NASA LAADS VNP02DNB/VNP03DNB collection
// 2) around each light, at the pixel the VBD detection names (Line_DNB / Sample_DNB in its id). Log-stretched radiance,
// north up, a ring on the light and a 10 km scale bar. Two WebP files per light (popup header and lightbox), plus a strip
// of the five lone-ship nights for the cluster. Granules go in data/dnb/ (download: see SOURCES.md).
//   node src/vbd-images.js
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'images', 'vbd'), DNB = path.join(ROOT, 'data', 'dnb');
const LAYER = path.join(ROOT, 'layers', 'vbd-search-ships.geojson');
const HALF = 40;   // crop half-size in DNB pixels (~742 m): ~60 km across
(async () => {
  const sharp = require('sharp'), h5 = await import('h5wasm/node'); await h5.ready;
  const gj = JSON.parse(fs.readFileSync(LAYER)); fs.mkdirSync(OUT, { recursive: true });
  const files = fs.readdirSync(DNB);
  const crops = [];
  for (const f of gj.features.filter(x => x.properties.kind === 'vbd-light')) {
    const id = f.properties.vbd_id, m = id.match(/_d(\d{4})(\d{2})(\d{2})_t(\d{4})\d+_.*_l(\d+)_s(\d+)_/);
    const doy = String(Math.round((Date.UTC(+m[1], +m[2] - 1, +m[3]) - Date.UTC(+m[1], 0, 0)) / 864e5)).padStart(3, '0');
    // granule = the 6-minute file whose start is the latest one not after the detection time
    const t = +m[4], cand = files.filter(x => x.startsWith(`VNP02DNB.A${m[1]}${doy}.`)).map(x => [x, +x.split('.')[2]]).filter(([, s]) => s <= t).sort((a, b) => b[1] - a[1]);
    if (!cand.length) { console.log(id, 'no granule'); continue; }
    const g02 = cand[0][0], g03 = files.find(x => x.startsWith(`VNP03DNB.A${m[1]}${doy}.${String(cand[0][1]).padStart(4, '0')}.`));
    const d = new h5.File(path.join(DNB, g02), 'r'), g = new h5.File(path.join(DNB, g03), 'r');
    const ds = d.get('observation_data/DNB_observations'), [NL, NP] = ds.shape;
    const rad = ds.value, lat = g.get('geolocation_data/latitude').value;
    // the VBD line/sample count across joined granules, so find the pixel nearest to the detection instead
    const [tx, ty] = f.geometry.coordinates, ct = Math.cos(ty * Math.PI / 180); let line = -1, samp = -1, bd = 1e9;
    const lonA = g.get('geolocation_data/longitude').value;
    for (let k = 0; k < NL * NP; k += 3) { const dd = ((lonA[k] - tx) * ct) ** 2 + (lat[k] - ty) ** 2; if (dd < bd) { bd = dd; line = (k / NP) | 0; samp = k % NP; } }
    for (let l = line - 3; l <= line + 3; l++) for (let q = samp - 3; q <= samp + 3; q++) { if (l < 0 || l >= NL || q < 0 || q >= NP) continue; const k = l * NP + q, dd = ((lonA[k] - tx) * ct) ** 2 + (lat[k] - ty) ** 2; if (dd < bd) { bd = dd; line = l; samp = q; } }
    if (Math.sqrt(bd) * 111 > 2) { console.log(id, 'not in', g02, (Math.sqrt(bd) * 111).toFixed(0) + ' km'); continue; }
    const W = 2 * HALF + 1, px = new Uint8Array(W * W);
    // orientation: north up (lines run along track), and flip samples if longitude decreases with sample
    const lon = g.get('geolocation_data/longitude').value;
    const flipY = lat[Math.min(NL - 1, line + 10) * NP + samp] > lat[Math.max(0, line - 10) * NP + samp];
    const flipX = lon[line * NP + Math.min(NP - 1, samp + 10)] < lon[line * NP + Math.max(0, samp - 10)];
    const vals = [];
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const l = line + (flipY ? HALF - y : y - HALF), s = samp + (flipX ? HALF - x : x - HALF);
      const v = l >= 0 && l < NL && s >= 0 && s < NP ? rad[l * NP + s] : NaN; vals.push(v > 0 && v < 1 ? v : NaN); }
    // stretch: the ocean's median as black, the light's own peak as white, square-root curve
    const ok = vals.filter(v => !isNaN(v)).sort((p, q) => p - q), lo = ok[Math.floor(ok.length * 0.5)] || 0;
    let peak = 0; for (let y = HALF - 2; y <= HALF + 2; y++) for (let x = HALF - 2; x <= HALF + 2; x++) { const v = vals[y * W + x]; if (v > peak) peak = v; }
    const hi = Math.max(peak, lo * 1.5);
    vals.forEach((v, k) => { px[k] = isNaN(v) ? 0 : Math.round(255 * Math.sqrt(Math.max(0, Math.min(1, (v - lo) / (hi - lo))))); });
    const S = 7, size = W * S, kmPx = S / 0.742;   // DNB pixels are ~742 m
    const svg = `<svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">
      <circle cx="${size / 2}" cy="${size / 2}" r="${7 * S}" fill="none" stroke="#22b8cf" stroke-width="3"/>
      <rect x="16" y="${size - 34}" width="${10 * kmPx}" height="6" fill="#fff"/><text x="16" y="${size - 42}" font-family="Arial" font-size="18" fill="#fff">10 km</text>
      <text x="16" y="30" font-family="Arial" font-size="20" fill="#fff">${f.properties.seen_utc} UTC</text>
      <text x="16" y="54" font-family="Arial" font-size="15" fill="#bbb">VIIRS Day/Night Band, Suomi NPP</text>
      <text x="${size - 30}" y="30" font-family="Arial" font-size="20" fill="#fff">N</text><path d="M${size - 24} 36 l-6 14 h12z" fill="#fff"/></svg>`;
    const img = await sharp(Buffer.from(px), { raw: { width: W, height: W, channels: 1 } }).resize(size, size, { kernel: 'nearest' }).toColourspace('srgb')
      .composite([{ input: Buffer.from(svg) }]).png().toBuffer();
    const name = id.replace(/^VBD_npp_/, '').replace(/_v23$/, '');
    await sharp(img).resize(480).webp({ quality: 70, effort: 6 }).toFile(path.join(OUT, name + '.webp'));
    await sharp(img).webp({ quality: 80, effort: 6 }).toFile(path.join(OUT, name + '-full.webp'));
    Object.assign(f.properties, { image: `images/vbd/${name}.webp`, image_full: `images/vbd/${name}-full.webp`,
      image_credit: `Image: NASA LAADS DAAC, VIIRS Day/Night Band (VNP02DNB ${g02.split('.').slice(1, 3).join('.')}), Suomi NPP; light from VBD (Earth Observation Group, CC BY 4.0)` });
    if (f.properties.in_lone_cluster) crops.push(img);
    console.log(name, g02, flipY ? 'flipY' : '', flipX ? 'flipX' : '');
  }
  // the cluster: one strip of the lone-ship nights
  const cl = gj.features.find(x => x.properties.kind === 'vbd-cluster');
  if (cl && crops.length) { const T = 300;
    const tiles = await Promise.all(crops.map(c => sharp(c).resize(T).png().toBuffer()));
    const strip = await sharp({ create: { width: T * tiles.length, height: T, channels: 3, background: '#000' } }).composite(tiles.map((b, i) => ({ input: b, left: i * T, top: 0 }))).png().toBuffer();
    await sharp(strip).resize(960).webp({ quality: 70, effort: 6 }).toFile(path.join(OUT, 'cluster-2026-01.webp'));
    await sharp(strip).webp({ quality: 80, effort: 6 }).toFile(path.join(OUT, 'cluster-2026-01-full.webp'));
    Object.assign(cl.properties, { image: 'images/vbd/cluster-2026-01.webp', image_full: 'images/vbd/cluster-2026-01-full.webp',
      image_credit: 'The lone light on each of its nights (VIIRS Day/Night Band, NASA LAADS; lights from VBD, Earth Observation Group, CC BY 4.0)' }); }
  fs.writeFileSync(LAYER, JSON.stringify(gj) + '\n');
  let bytes = 0; for (const x of fs.readdirSync(OUT)) bytes += fs.statSync(path.join(OUT, x)).size; console.log(`images/vbd: ${(bytes / 1024).toFixed(0)} KB`);
})().catch(e => { console.error(e); process.exit(1); });
