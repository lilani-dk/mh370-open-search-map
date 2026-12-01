// KEPT FOR THE RECORD ONLY (owner 2026-12-01): the pictures are NOT hosted. The map links to where each picture is
// published instead (picture_link / picture_label / picture_credit, set in src/sightings-layer.js), and nothing in layers/
// or web/ uses this output.
// Pictures for the 2014 satellite-sighting popups (layers/sightings-2014.geojson), DRAFT: written to the git-ignored
// data/sighting-images-draft/ for review.
//   - Pléiades objects of 23 Mar 2014 (70 features): the per-object image chip from the appendix of Geoscience Australia
//     Record 2017/13 (Minchin et al., released by the ATSB in Aug 2017), Figures 22-94. Each chip is the published figure
//     as is (true colour + PCA pair over a wider-context view). The chip is matched to its object by the figure caption
//     ("Figure N: PHR_x Image object m") directly under it on the same page.
//   - Australia, 16 Mar 2014 (one feature, two objects): the two Defence (DIGO/AGO) sheets with DigitalGlobe imagery that
//     AMSA published on 20 Mar 2014 (archived copies).
//   - China, 18 Mar 2014 (one feature): the Gaofen-1 picture Xinhua published on 22 Mar 2014 (source SASTIND).
// Only a plain resize (sharp default kernel), no other processing. Thumbnail 400 px wide, full size up to 1000 px wide.
//   node src/sighting-images.js   -> data/sighting-images-draft/*.webp + sighting-images.json
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'data', 'sighting-images-draft'), SRC = path.join(OUT, 'src');
const WB = 'https://web.archive.org/web/';
const FILES = {
  ga: { name: 'ga-2017.pdf', sha: '1812498a5735463293cc125a3b7d964d823d2d581100af337d8650e1254220bd',
    url: WB + '2018id_/https://www.atsb.gov.au/media/5773373/mh370_satellite-imagery-geoscienceaust-report.pdf' },
  au1: { name: 'DIGO_00718_01_14.jpg', sha: '8bcfad81daf288a03e446ac5d1ba99a7a92ad5a6e62650e443ed365cacd04361',
    url: WB + '20150210232041id_/http://www.amsa.gov.au/media/incidents/images/DIGO_00718_01_14.jpg' },
  au2: { name: 'DIGO_00718_02_14.jpg', sha: 'f30e42fcefc4ba4215f99ec3311b2b70e464cc3d9a7a75b03cf2ea6509d085f9',
    url: WB + '20150210232444id_/http://www.amsa.gov.au/media/incidents/images/DIGO_00718_02_14.jpg' },
  cn: { name: 'xinhua-133206426_13954862988041n.jpg', sha: '2cc936c11772246a620fdc711595f4c49910a02eab44effafb89307d7d5351ce',
    url: WB + '20140322204618id_/http://news.xinhuanet.com/english/china/2014-03/22/133206426_13954862988041n.jpg' },
};
const AMSA_PAGE = WB + '20140325011806/http://www.amsa.gov.au/media/incidents/mh370-search.asp';
const XINHUA_PAGE = WB + '20140322194956/http://news.xinhuanet.com/english/china/2014-03/22/c_133206426.htm';
const GA_LICENCE = 'GA Record 2017/13, p.2 (PDF p.3): "With the exception of the Commonwealth Coat of Arms, and the images marked © CNES, and where otherwise noted, this product is provided under a Creative Commons Attribution 4.0 International Licence." This figure\'s caption reads "(Source: French Military Intelligence Service © CNES)". The report gives no other reuse terms for the CNES images.';
const AU_LICENCE = 'Printed on the sheet: "© DigitalGlobe" (both panels) and the Australian Government Department of Defence (DIGO) banner, "UNCLASSIFIED". AMSA newsroom Terms of use (Mar 2014): newsroom material "may only be reproduced for editorial purposes"; "Bona fide news media organisations only may republish photographs ..."; "Wherever a third party holds copyright in material presented on this website, the copyright remains with that party. Their permission may be required to use the material." No CC licence.';
const CN_LICENCE = 'Xinhua page caption: "Photo source: Xinhua / State Administration of Science, Technology and Industry for National Defense"; the picture carries the Xinhua watermark "新华网 WWW.NEWS.CN". No licence or reuse terms found on the archived page. No CC licence.';

async function file(k) {
  const f = FILES[k], p = path.join(SRC, f.name);
  if (!fs.existsSync(p)) { const r = await fetch(f.url); if (!r.ok) throw new Error(f.url + ' ' + r.status); fs.mkdirSync(SRC, { recursive: true }); fs.writeFileSync(p, Buffer.from(await r.arrayBuffer())); }
  const buf = fs.readFileSync(p), sha = crypto.createHash('sha256').update(buf).digest('hex');
  if (sha !== f.sha) throw new Error(f.name + ' changed: SHA-256 ' + sha);
  return buf;
}
const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];

(async () => {
  const sharp = require('sharp'), { getDocument, OPS } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const map = {}, sizes = [];
  async function write(key, input, credit, source_url, licence_note, extra = {}) {
    const base = sharp(input), meta = await base.metadata();
    const small = path.join(OUT, key + '.webp'), full = path.join(OUT, key + '-full.webp');
    await base.clone().resize({ width: 400, withoutEnlargement: true }).webp({ quality: 75, effort: 6 }).toFile(small);
    await base.clone().resize({ width: 1000, withoutEnlargement: true }).webp({ quality: 82, effort: 6 }).toFile(full);
    const [a, b] = await Promise.all([sharp(small).metadata(), sharp(full).metadata()]);
    sizes.push(fs.statSync(small).size + fs.statSync(full).size);
    return { file: path.relative(ROOT, small).replace(/\\/g, '/'), full: path.relative(ROOT, full).replace(/\\/g, '/'), credit, source_url, licence_note,
      source_px: [meta.width, meta.height], file_px: [a.width, a.height], full_px: [b.width, b.height], ...extra };
  }
  fs.mkdirSync(OUT, { recursive: true });

  // 1. Pléiades chips from the GA report appendix
  const doc = await getDocument({ data: new Uint8Array(await file('ga')), isOffscreenCanvasSupported: false, verbosity: 0 }).promise;
  const chips = {};
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p), tc = await page.getTextContent(), ops = await page.getOperatorList();
    const lines = {}; for (const t of tc.items) { const y = Math.round(t.transform[5]); lines[y] = (lines[y] || '') + t.str; }
    const caps = Object.entries(lines).map(([y, s]) => [+y, s.match(/^Figure\s*(\d+)\s*:\s*PHR_(\d)\s+(?:Image\s+)?objects?\s+(\d+)\b/)]).filter(([, m]) => m)
      .map(([y, m]) => ({ y, fig: +m[1], key: `PHR_${m[2]}-${m[3]}`, text: lines[y].trim() }));
    if (!caps.length) continue;
    const imgs = []; let ctm = [1, 0, 0, 1, 0, 0]; const st = [];
    for (let i = 0; i < ops.fnArray.length; i++) {
      const f = ops.fnArray[i];
      if (f === OPS.save) st.push(ctm); else if (f === OPS.restore) ctm = st.pop() || [1, 0, 0, 1, 0, 0];
      else if (f === OPS.transform) ctm = mul(ctm, ops.argsArray[i]);
      else if (f === OPS.paintImageXObject) imgs.push({ id: ops.argsArray[i][0], bottom: ctm[5], used: false });
    }
    for (const c of caps) {   // the image directly above the caption
      const im = imgs.filter(m => !m.used && m.bottom >= c.y).sort((a, b) => (a.bottom - c.y) - (b.bottom - c.y))[0];
      if (!im) { console.log('no image for', c.text); continue; }
      im.used = true;
      const img = await new Promise(r => (im.id.startsWith('g_') ? page.commonObjs : page.objs).get(im.id, r));
      const ch = img.data.length / (img.width * img.height); if (ch !== 3 && ch !== 4) throw new Error(im.id + ' channels ' + ch);
      const prev = chips[c.key]; if (prev && prev.fig >= 22) continue;   // prefer the appendix copy (Figures 22-94)
      const png = await sharp(Buffer.from(img.data), { raw: { width: img.width, height: img.height, channels: ch } }).png().toBuffer();
      chips[c.key] = { fig: c.fig, page: p, printed: p - 1, caption: c.text, png };
    }
  }
  const S = JSON.parse(fs.readFileSync(path.join(ROOT, 'sources', 'satellite-sightings-2014.json')));
  const want = S.filter(s => s.id.startsWith('FR-PHR')).flatMap(s => s.objects_detail.map(o => `${o.image}-${o.point}`));
  const unmatched = [];
  for (const key of want) {
    const c = chips[key]; if (!c) { unmatched.push(key); continue; }
    map[key] = await write(key.toLowerCase().replace('_', ''), c.png,
      `Image: French Military Intelligence Service © CNES, from Geoscience Australia Record 2017/13 (Minchin et al., 2017), Figure ${c.fig} (p.${c.printed}). Left: natural colour; right: PCA-enhanced (colours not significant); background: wider context, object in red square.`,
      FILES.ga.url, GA_LICENCE, { figure: c.fig, pdf_page: c.page, printed_page: c.printed, caption: c.caption });
  }
  // 2. Australia 16 Mar 2014: object 1 (~24 m) as the popup picture, object 2 (~5 m) as a second picture
  const auCredit = n => `Australian Government Department of Defence (DIGO) sheet DIGO-00718-0${n}-14, imagery © DigitalGlobe (16 Mar 2014 0416Z), released by AMSA 20 Mar 2014.`;
  map['AU-DG-2014-03-16'] = await write('au-dg-2014-03-16-object1', await file('au1'), auCredit(1), FILES.au1.url, AU_LICENCE, {
    page_url: AMSA_PAGE, printed_on_image: 'Object 1 Possibly Associated With MH370 Search; COORDS: 43:58:34S 090:57:37E; Approx 24m',
    more: [await write('au-dg-2014-03-16-object2', await file('au2'), auCredit(2), FILES.au2.url, AU_LICENCE, {
      page_url: AMSA_PAGE, printed_on_image: 'Object 2 Possibly Associated With MH370 Search; COORDS: 44:03:02S 091:13:27E; Approx 5m' })] });
  // 3. China 18 Mar 2014 (Gaofen-1)
  map['CN-GF1-2014-03-18'] = await write('cn-gf1-2014-03-18', await file('cn'),
    'Photo source: Xinhua / State Administration of Science, Technology and Industry for National Defense (SASTIND), Gaofen-1, 18 Mar 2014; published by Xinhua 22 Mar 2014.',
    FILES.cn.url, CN_LICENCE, { page_url: XINHUA_PAGE, printed_on_image: '(90°13′43″E, 44°57′29″S) 长度: 22.5 m [length]; watermark 新华网 WWW.NEWS.CN' });
  // feature index in layers/sightings-2014.geojson, for merging later
  const L = JSON.parse(fs.readFileSync(path.join(ROOT, 'layers', 'sightings-2014.geojson'))).features;
  L.forEach((f, i) => {
    const m = f.properties.what.match(/(PHR_\d) object (\d+)/), k = m ? `${m[1]}-${m[2]}` : f.properties.what.startsWith('Australia') ? 'AU-DG-2014-03-16' : f.properties.what.startsWith('China') ? 'CN-GF1-2014-03-18' : null;
    if (k && map[k]) map[k].feature_index = i;
  });
  const none = L.map((f, i) => [i, f.properties.kind, f.properties.what]).filter(([i]) => !Object.values(map).some(v => v.feature_index === i));
  fs.writeFileSync(path.join(OUT, 'sighting-images.json'), JSON.stringify(map, null, 1) + '\n');
  console.log(`${Object.keys(map).length} of ${L.length} features with a picture; unmatched Pléiades objects: ${unmatched.join(', ') || 'none'}; ${(sizes.reduce((a, b) => a + b, 0) / 1024).toFixed(0)} KB`);
  for (const [i, k, w] of none) console.log('  no picture:', i, k, w.slice(0, 70));
})().catch(e => { console.error(e); process.exit(1); });
