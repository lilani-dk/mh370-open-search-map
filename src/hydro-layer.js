// Map layer for phase 2 (sources/hydro.md): the 7th arc coloured by what the Perth Canyon sea-noise loggers can say about an
// impact there (sources/hydro-arc.json), Kadri's 2024 HA01 candidate, and the two spectrograms (the 01:33 control, the
// window where Kadri's candidate would have arrived) as popup pictures.
//   node src/hydro-scan.js && node src/hydro-arc.js && node src/hydro-layer.js -> layers/hydro-perth-canyon.geojson, images/hydro/*.webp
'use strict';
const fs = require('fs'), path = require('path'), sharp = require('sharp');
const ROOT = path.join(__dirname, '..'), A = JSON.parse(fs.readFileSync(path.join(ROOT, 'sources', 'hydro-arc.json')));
const licence = 'Recordings: IMOS / Curtin University CMST (CC BY 4.0); bathymetry ETOPO 2022 (NOAA); analysis and layer CC BY 4.0';
const SRC = 'IMOS Passive Acoustic Observatories, MH370 data pack (Perth Canyon loggers 3315 and 3376), https://imos-data.s3-ap-southeast-2.amazonaws.com/IMOS/ANMN/Acoustic/MH370.zip; ETOPO 2022 15" bathymetry; src/hydro-arc.js';
(async () => {
  fs.mkdirSync(path.join(ROOT, 'images', 'hydro'), { recursive: true });
  const pics = { control: ['3315-012936.png', 'Perth Canyon logger 3315, 01:29:36-01:34:43 UTC, 0-300 Hz (low at the bottom). The bright patch near the right is the signal Curtin reported at 01:33:44 UTC: this is what a distant sound looks like here.'],
    kadri: ['3376-005003.png', 'Perth Canyon logger 3376, 00:50:03-00:55:10 UTC, 0-300 Hz. Kadri\'s 2024 candidate would have arrived between 00:50:29 and 00:54:01: only the normal background is there.'] };
  const img = {};
  for (const [k, [f, cap]] of Object.entries(pics)) {
    const src = path.join(ROOT, 'data', 'imos', 'spec', f);
    await sharp(src).resize({ width: 511, height: 300, fit: 'fill' }).webp({ quality: 55 }).toFile(path.join(ROOT, 'images', 'hydro', k + '.webp'));
    await sharp(src).resize({ width: 1000, height: 490, fit: 'fill' }).webp({ quality: 60 }).toFile(path.join(ROOT, 'images', 'hydro', k + '-full.webp'));
    img[k] = { image: `images/hydro/${k}.webp`, image_full: `images/hydro/${k}-full.webp`, image_credit: `${cap} Data: IMOS / Curtin University CMST, CC BY 4.0.` };
  }
  // arc stretches by status (fast end: impact 00:19:30-00:22:00)
  const status = r => !r.couples_well ? 'poor' : r.fast.recorded >= 0.99 ? (r.fast.heard.length ? 'heard' : 'silent') : r.fast.recorded > 0.01 ? 'partly' : 'gap';
  const WHAT = { silent: 'The seabed would have carried an impact\'s sound to Perth Canyon, a logger was recording when it would have arrived, and nothing was heard: an impact here is less likely (if it was a fast end, 00:19-00:22 UTC).',
    partly: 'The seabed would have carried the sound, but the loggers recorded only part of the time it would have arrived: a weak constraint.',
    gap: 'The seabed would have carried the sound, but neither logger was recording when it would have arrived.',
    poor: 'Deep water or a seabed that does not slope towards Perth Canyon: a surface impact here would hardly reach the deep sound channel, so silence at Perth Canyon says nothing.',
    heard: 'Something was heard at the right time: see the popup.' };
  const COL = { silent: 'argues against', partly: 'weak', gap: 'no recording', poor: 'no information', heard: 'heard' };
  const features = [];
  let cur = null;
  for (const r of A.rows) { const s = status(r);
    if (!cur || cur.s !== s) { if (cur) features.push(cur.f); cur = { s, f: { type: 'Feature', geometry: { type: 'LineString', coordinates: [[r.lon, r.lat]] }, properties: {
      layer: 'hydro-perth-canyon', kind: 'hydro-arc', status: COL[s], what: `7th arc, ${Math.abs(r.lat)}°S: ${COL[s]}`, reasoning: WHAT[s], method: 'derived',
      basis: `Shallowest water within 20 km ${r.shallowest_within_20km_m} m; seabed ${r.slope_to_receiver_m_per_km > 0 ? 'deepens' : 'rises'} towards Perth Canyon (${r.slope_to_receiver_m_per_km} m per km over 100 km); ${r.km_to_perth_canyon} km away. Fast end: sound would arrive ${r.fast.arrive} UTC, ${Math.round(r.fast.recorded * 100)} % of that recorded. Long glide (to 00:35): ${r.glide.arrive} UTC, ${Math.round(r.glide.recorded * 100)} % recorded.`,
      source: SRC, licence } } }; }
    else { cur.f.geometry.coordinates.push([r.lon, r.lat]); cur.f.properties.what = `7th arc, ${Math.abs(cur.f.geometry.coordinates[0][1])}-${Math.abs(r.lat)}°S: ${COL[s]}`; } }
  if (cur) features.push(cur.f);
  // join neighbouring stretches so the line has no gaps
  for (let i = 1; i < features.length; i++) features[i].geometry.coordinates.unshift(features[i - 1].geometry.coordinates.at(-1));
  for (const f of features) if (f.geometry.coordinates.length === 1) f.geometry.coordinates.push(f.geometry.coordinates[0]);
  const K = A.kadri_2024;
  features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [K.source_lon, K.source_lat] }, properties: {
    layer: 'hydro-perth-canyon', kind: 'hydro-candidate', what: 'Kadri 2024: possible impact sound at HA01 (bearing 306°), checked against Perth Canyon',
    reasoning: `Kadri (Cardiff University, 2024) found a candidate at the CTBTO station HA01 (Cape Leeuwin) at 00:52-00:54 UTC on a bearing of 306°, which meets the 7th arc 1,586 km away, here. A sound from here (made ${K.source_time} UTC) would have reached Perth Canyon at ${K.arrival_at_perth_canyon} UTC. Logger 3376 recorded that whole window (00:50:03-00:55:10) and nothing was heard above the background. Our check of the 01:33 signal shows these loggers do hear distant sounds (+15 dB). Limit: HA01 sits in the deep sound channel and is more sensitive; a faint signal there could stay below Perth Canyon's noise, and our coupling rule also rates the seabed here as poor. So this argues against the candidate but does not rule it out.`,
    method: 'derived', source: `${SRC}; Kadri U. (2024), as summarised in research_notes`, licence, ...img.kadri } });
  features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [115.01, -31.86] }, properties: {
    layer: 'hydro-perth-canyon', kind: 'hydro-receiver', what: 'Perth Canyon sea-noise loggers 3315 and 3376 (IMOS / Curtin)',
    reasoning: 'Two loggers 3 km apart, each recording 5 minutes in every 15 at 6 kHz, offset so together they cover about two-thirds of the time. They recorded the signal Curtin analysed in 2014 (01:33:44 UTC); our own processing finds it at 01:33:39 (+15 dB, 8-30 Hz). Apart from that, between 00:00 and 02:20 UTC on 8 March 2014 only one other short sound (02:24 UTC) stands out.',
    method: 'observed', source: SRC, licence, ...img.control } });
  fs.writeFileSync(path.join(ROOT, 'layers', 'hydro-perth-canyon.geojson'), JSON.stringify({ type: 'FeatureCollection', features }) + '\n');
  console.log(features.length, 'features;', features.filter(f => f.properties.kind === 'hydro-arc').map(f => `${f.properties.status}:${f.geometry.coordinates[0][1]}..${f.geometry.coordinates.at(-1)[1]}`).join(' '));
})().catch(e => { console.error(e); process.exit(1); });
