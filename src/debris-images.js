// Debris photos for the map popups, taken from Malaysia's "Summary of Possible MH370 Debris Recovered" (updated 30 Dec
// 2018). Each page lists two items; per item the photos sit in the left column and a small location map in the right.
// The script decodes the PDF with pdf.js, assigns every image to its item by its position on the page, keeps the largest
// photo per item, and writes two WebP files per debris item on our map: a popup header (640 px wide) and a full-size
// copy for the lightbox (max 1600 px). Then it adds image paths and the credit to sources/likely-estimates.json.
//   node src/debris-images.js
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'images', 'debris'), SRC = path.join(ROOT, 'sources', 'likely-estimates.json');
const URL = 'https://www.mot.gov.my/en/Laporan%20MH%20370/Summary%20of%20Debris%20Recovered%20-%20Updated%2030%20Dec%202018.pdf';
const SHA = '369b511262cca74dc8b00bd2f272471760f59755acb6d1189b9cf4068c9c1b82';
const CREDIT = 'Photo: Malaysian ICAO Annex 13 Safety Investigation Team for MH370, Summary of Possible MH370 Debris Recovered (updated 30 Dec 2018), item ';
(async () => {
  const sharp = require('sharp'), { getDocument, OPS } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const pdfFile = path.join(ROOT, 'data', 'debris-summary-2018.pdf');
  if (!fs.existsSync(pdfFile)) { const r = await fetch(URL); if (!r.ok) throw new Error('PDF ' + r.status); fs.mkdirSync(path.dirname(pdfFile), { recursive: true }); fs.writeFileSync(pdfFile, Buffer.from(await r.arrayBuffer())); }
  const buf = fs.readFileSync(pdfFile), sha = crypto.createHash('sha256').update(buf).digest('hex');
  if (sha !== SHA) throw new Error('PDF changed: SHA-256 ' + sha);
  const doc = await getDocument({ data: new Uint8Array(buf), isOffscreenCanvasSupported: false, verbosity: 0 }).promise;
  const best = {};   // item number -> { img, px }
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p), ops = await page.getOperatorList(), tc = await page.getTextContent();
    const rows = tc.items.map(t => [t.str.match(/^Item\s*(\d+)/), t.transform[5]]).filter(([m]) => m).map(([m, y]) => ({ n: +m[1], y })).sort((a, b) => b.y - a.y);
    if (!rows.length) continue;
    let ctm = null;
    for (let i = 0; i < ops.fnArray.length; i++) {
      if (ops.fnArray[i] === OPS.transform) ctm = ops.argsArray[i];
      if (ops.fnArray[i] !== OPS.paintImageXObject || !ctm) continue;
      const id = ops.argsArray[i][0], img = await new Promise(r => (id.startsWith('g_') ? page.commonObjs : page.objs).get(id, r));
      if (!img || !img.data || ctm[4] >= 400) continue;              // right column = location maps
      const row = rows.find((r, k) => ctm[5] >= (rows[k + 1] ? rows[k + 1].y - 10 : -1e9)) || rows[rows.length - 1];
      const px = img.width * img.height; if (!best[row.n] || px > best[row.n].px) best[row.n] = { img, px, page: p };
    }
  }
  fs.mkdirSync(OUT, { recursive: true });
  const j = JSON.parse(fs.readFileSync(SRC, 'utf8')); let n = 0, bytes = 0;
  for (const d of j.debris) {
    const num = +d.id.replace('item-', ''), b = best[num]; if (!b) { console.log(d.id, 'no photo'); continue; }
    const { img } = b, ch = img.data.length / (img.width * img.height);
    const base = sharp(Buffer.from(img.data), { raw: { width: img.width, height: img.height, channels: ch } });
    const head = path.join(OUT, `${d.id}.webp`), full = path.join(OUT, `${d.id}-full.webp`);
    await base.clone().resize({ width: 640, withoutEnlargement: true }).webp({ quality: 72, effort: 6 }).toFile(head);
    await base.clone().resize({ width: 1600, withoutEnlargement: true }).webp({ quality: 82, effort: 6 }).toFile(full);
    d.image = `images/debris/${d.id}.webp`; d.image_full = `images/debris/${d.id}-full.webp`; d.image_credit = CREDIT + num + ` (p.${b.page})`;
    bytes += fs.statSync(head).size + fs.statSync(full).size; n++;
  }
  fs.writeFileSync(SRC, JSON.stringify(j, null, 2) + '\n');
  console.log(`${n} debris photos, ${(bytes / 1024).toFixed(0)} KB in total`);
})().catch(e => { console.error(e); process.exit(1); });
