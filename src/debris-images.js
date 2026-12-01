// Debris photos for the map popups (layers/debris.geojson), sorted by licence (owner 2026-12-01: host only what is free).
//   Hosted (images/debris/<id>.webp, 400 px wide, and <id>-full.webp, up to 1200 px wide; plain resize, no other processing):
//   only photos whose printed credit makes them the ATSB's own ("Source: ATSB"), which the ATSB publications license under
//   CC BY 3.0 AU ("With the exception of the Coat of Arms, ATSB logo, and photos and graphics in which a third party holds
//   copyright, this publication is licensed under a Creative Commons Attribution 3.0 Australia licence"), or that sit in
//   Geoscience Australia Record 2017/11 (CC BY 4.0 "where not otherwise noted"; the item 5 figure carries no other note).
//   Linked, not hosted (picture_link / picture_label / picture_credit): every other photo, i.e. photos credited to a third
//   party (BEA, Malaysian MOT, Boeing, private people) and the Malaysian "Summary of Possible MH370 Debris Recovered", which
//   prints no licence. Links go to archived copies of the official PDFs, opened at the page (#page=N, PDF page).
// Each photo is matched to its item by the figure caption on the same page (checked by hand, see the table below) and taken
// out of the PDF as embedded (pdf.js), so nothing is redrawn. Writes sources/debris-images.json; src/likely.js puts it into
// the layer.
//   node src/debris-images.js && node src/likely.js && node src/build-web.js
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'images', 'debris'), CACHE = path.join(ROOT, 'data', 'debris-src');
const WB = 'https://web.archive.org/web/';
const ATSB_CC = 'CC BY 3.0 AU (creativecommons.org/licenses/by/3.0/au/), per the ATSB publication\'s licence page';
const PDF = {
  os2017: { name: 'operational-search-for-mh370_final_3oct2017.pdf', sha: 'bb6ccea27d83d42caeaea2dfaad9c8b0b8e9e12c7e75c103fbf0e09628509bf3',
    url: WB + '20200220230324id_/https://www.atsb.gov.au/media/5773565/operational-search-for-mh370_final_3oct2017.pdf',
    title: 'ATSB, The Operational Search for MH370 (3 Oct 2017)' },
  upd3: { name: 'debris-examination-update-3_amended.pdf', sha: '8bb4a72808ade8a1df3a0a685cc68700269077062dcc20a68a2f47138047fbfc',
    url: WB + '20201104102831id_/https://www.atsb.gov.au/media/5773387/debris-examination-update-3_amended.pdf',
    title: 'ATSB, MH370 Debris examination update 3 (AE-2014-054, amended)' },
  upd5: { name: 'debris-examination-update-5_amended.pdf', sha: '8b301cdec473deca3673d1edbb08dffd4ce0f2b453226eb6bc878ae5a5a333e6',
    url: WB + '20200429185549id_/https://www.atsb.gov.au/media/5773388/debris-examination-update-5_amended.pdf',
    title: 'ATSB, MH370 Debris examination update 5 (AE-2014-054, amended)' },
  upd2016: { name: 'ae-2014-054_mh370-search-and-debris-update_aug2017.pdf', sha: 'c3f82b030894ba81f27866c5918cbb79f42c68a77aefc96e467ad855a30c46a5',
    url: WB + '20210830222929id_/https://www.atsb.gov.au/media/5773389/ae-2014-054_mh370-search-and-debris-update_aug2017.pdf',
    title: 'ATSB, MH370 - Search and debris examination update (2 Nov 2016, amended Aug 2017)' },
  my2018: { name: 'debris-summary-2018.pdf', dir: path.join(ROOT, 'data'), sha: '369b511262cca74dc8b00bd2f272471760f59755acb6d1189b9cf4068c9c1b82',
    url: WB + '20250609113501id_/https://www.mot.gov.my/en/Laporan%20MH%20370/Summary%20of%20Debris%20Recovered%20-%20Updated%2030%20Dec%202018.pdf',
    title: 'Malaysian ICAO Annex 13 Safety Investigation Team for MH370, Summary of Possible MH370 Debris Recovered (updated 30 Dec 2018)' },
};
// Hosted: pdf page (1-based), n = which image on that page in drawing order (1-based), size = expected embedded pixels.
const HOSTED = {
  'item-02': { pdf: 'os2017', page: 113, n: 2, size: '886x513', fig: 'Figure 78: Right wing flap track fairing section', printed: 104, credit: 'Source: ATSB' },
  'item-03': { pdf: 'os2017', page: 114, n: 1, size: '886x591', fig: 'Figure 79: Right horizontal stabilizer panel section', printed: 105, credit: 'Source: ATSB' },
  'item-04': { pdf: 'os2017', page: 113, n: 1, size: '886x591', fig: 'Figure 77: Engine cowling section', printed: 104, credit: 'Source: ATSB' },
  'item-05': { pdf: 'os2017', page: 364, n: 2, size: '649x613', fig: 'Figure 3 b): external facing section of Item 5 (Door R1 stowage closet panel)', printed: '53 of Geoscience Australia Record 2017/11 (Appendix G)',
    credit: 'no per-figure credit printed; Record page: © Commonwealth of Australia (Geoscience Australia) 2017',
    image_credit: 'Photo: Geoscience Australia, Record 2017/11 (Tran et al. 2017), Figure 3b, p. 53, printed as Appendix G of ATSB, The Operational Search for MH370 (3 Oct 2017), PDF p. 364. No per-figure credit printed; © Commonwealth of Australia (Geoscience Australia) 2017. Licence: CC BY 4.0.',
    licence: 'CC BY 4.0 (creativecommons.org/licenses/by/4.0/), per the Record\'s licence page (PDF p.313: "With the exception of the Commonwealth Coat of Arms and where otherwise noted, this product is provided under a Creative Commons Attribution 4.0 International Licence")' },
  'item-10': { pdf: 'upd5', page: 3, n: 1, size: '890x542', fig: 'Figure 1: Left outboard flap trailing edge section showing part identification numbers', printed: 1, credit: 'Source: ATSB' },
  'item-19': { pdf: 'os2017', page: 115, n: 1, size: '886x591', fig: 'Figure 81: Right outboard flap section', printed: 106, credit: 'Source: ATSB' },
};
// Linked: the best published photo of the item and its printed credit.
const LINKED = {
  'item-01': { pdf: 'upd2016', page: 13, printed: 9, fig: 'Figure 7', what: 'ATSB search and debris update (Nov 2016), Figure 7',
    credit: 'Source: Bureau d\'Enquetes et d\'Analyses (BEA), as printed by the ATSB. Third-party copyright, not covered by the ATSB\'s CC licence' },
};
const MY_CREDIT = 'Malaysian ICAO Annex 13 Safety Investigation Team for MH370, Ministry of Transport, Malaysia (no per-photo credit or licence printed)';

async function getPdf(k) {
  const f = PDF[k], p = path.join(f.dir || CACHE, f.name);
  if (!fs.existsSync(p)) {
    console.log('downloading', f.url);
    const r = await fetch(f.url, { signal: AbortSignal.timeout(900000) }); if (!r.ok) throw new Error(f.url + ' ' + r.status);
    fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, Buffer.from(await r.arrayBuffer()));
  }
  const buf = fs.readFileSync(p), sha = crypto.createHash('sha256').update(buf).digest('hex');
  if (sha !== f.sha) throw new Error(f.name + ' changed: SHA-256 ' + sha);
  return buf;
}
(async () => {
  const sharp = require('sharp'), { getDocument, OPS } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const open = async k => getDocument({ data: new Uint8Array(await getPdf(k)), isOffscreenCanvasSupported: false, verbosity: 0 }).promise;
  const docs = {}, doc = async k => docs[k] || (docs[k] = await open(k));
  const items = JSON.parse(fs.readFileSync(path.join(ROOT, 'sources', 'likely-estimates.json'), 'utf8')).debris;
  // Malaysian summary: which PDF page lists each item ("Item N" rows)
  const my = await doc('my2018'), myPage = {};
  for (let p = 1; p <= my.numPages; p++) for (const t of (await (await my.getPage(p)).getTextContent()).items) { const m = t.str.match(/^Item\s*(\d+)/); if (m) myPage[+m[1]] = p; }
  fs.mkdirSync(OUT, { recursive: true });
  for (const f of fs.readdirSync(OUT)) if (/^item-\d+(-full)?\.webp$/.test(f)) fs.unlinkSync(path.join(OUT, f));   // old set (Malaysian photos)
  const out = { built_by: 'src/debris-images.js', rule: 'Hosted only if the printed credit makes the photo ATSB\'s own (CC BY 3.0 AU) or it is in a CC BY 4.0 Geoscience Australia record without another note; all other photos are linked at their archived source page.', sources: Object.fromEntries(Object.entries(PDF).map(([k, f]) => [k, { title: f.title, url: f.url, sha256: f.sha }])), items: {} };
  let bytes = 0;
  for (const d of items) {
    const h = HOSTED[d.id], num = +d.id.replace('item-', '');
    if (h) {
      const page = await (await doc(h.pdf)).getPage(h.page), ops = await page.getOperatorList(), names = [];
      for (let i = 0; i < ops.fnArray.length; i++) if (ops.fnArray[i] === OPS.paintImageXObject) names.push(ops.argsArray[i][0]);
      const id = names[h.n - 1], img = await new Promise(r => (id.startsWith('g_') ? page.commonObjs : page.objs).get(id, r));
      if (`${img.width}x${img.height}` !== h.size) throw new Error(`${d.id}: expected ${h.size}, got ${img.width}x${img.height}`);
      const ch = img.data.length / (img.width * img.height), base = sharp(Buffer.from(img.data), { raw: { width: img.width, height: img.height, channels: ch } });
      const head = path.join(OUT, `${d.id}.webp`), full = path.join(OUT, `${d.id}-full.webp`);
      await base.clone().resize({ width: 400, withoutEnlargement: true }).webp({ quality: 75, effort: 6 }).toFile(head);
      await base.clone().resize({ width: 1200, withoutEnlargement: true }).webp({ quality: 82, effort: 6 }).toFile(full);
      const b = fs.statSync(head).size + fs.statSync(full).size; bytes += b;
      const src = `${PDF[h.pdf].title}, ${h.fig.split(':')[0]}, p. ${h.printed} (PDF p. ${h.page})`;
      out.items[d.id] = { hosted: true, image: `images/debris/${d.id}.webp`, image_full: `images/debris/${d.id}-full.webp`,
        image_credit: h.image_credit || `Photo: ATSB (printed "${h.credit}"). ${src}. Licence: CC BY 3.0 AU.`,
        image_source: `${PDF[h.pdf].url}#page=${h.page}`, caption: h.fig, printed_credit: h.credit, licence: h.licence || ATSB_CC, embedded_px: h.size, bytes: b };
      console.log(d.id, 'hosted', h.size, (b / 1024).toFixed(0) + ' KB', '|', h.credit);
    } else {
      const l = LINKED[d.id];
      if (l) out.items[d.id] = { hosted: false, picture_link: `${PDF[l.pdf].url}#page=${l.page}`, picture_label: `See the photo: ${l.what}, p. ${l.printed}`, picture_credit: l.credit };
      else if (myPage[num]) out.items[d.id] = { hosted: false, picture_link: `${PDF.my2018.url}#page=${myPage[num]}`,
        picture_label: `See the photos: Malaysian debris summary (30 Dec 2018), item ${num}, p. ${myPage[num]}`, picture_credit: MY_CREDIT };
      else { console.log(d.id, 'nothing found'); continue; }
      console.log(d.id, 'link', out.items[d.id].picture_link.split('#')[1], '|', out.items[d.id].picture_credit);
    }
  }
  fs.writeFileSync(path.join(ROOT, 'sources', 'debris-images.json'), JSON.stringify(out, null, 1) + '\n');
  console.log(`${Object.values(out.items).filter(x => x.hosted).length} hosted, ${Object.values(out.items).filter(x => !x.hosted).length} linked, ${(bytes / 1024).toFixed(0)} KB hosted`);
})().catch(e => { console.error(e); process.exit(1); });
