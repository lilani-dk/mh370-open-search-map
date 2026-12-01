// GitHub social preview (1280 x 640) made from the real map: satellite background, the flight, the arcs, the 7th arc,
// the 2014-17 sonar coverage and our fitted routes, with the title laid over the left side
const { open, sleep } = require(process.env.CHROME_HELPER || 'C:/Users/Rapand/Desktop/Coding/maskivo/tools/test/chrome');
const fs = require('fs');
// Needs a local server on BASE (e.g. npx http-server -p 8131) and the headless Chrome helper (CHROME_HELPER).
//   node tools/social-preview.js [base-url]   -> images/social-preview.png, then a JPEG copy (images/social-preview.jpg)
const path = require('path');
const BASE = process.argv[2] || 'http://localhost:8131/';
const OUT = path.join(__dirname, '..', 'images', 'social-preview.png');
(async () => {
  const p = await open({ width: 1280, height: 640 });
  await p.goto(BASE); await sleep(1500);
  await p.eval('localStorage.clear(); location.reload(); 0'); await sleep(5000);
  await p.eval(`[...document.querySelectorAll('#bases button, #bases [data-id], #bases *')].find(b => /Satellite/.test(b.textContent) && b.click) ?.click(); 0`); await sleep(500);
  await p.eval(`(() => {
    const want = ['flight-path-and-events', 'handshake-arcs.geojson', 'flight-paths.geojson'];
    for (const l of ALL) if (['handshake-arcs.geojson', 'flight-paths.geojson'].includes(l.file)) setLayer(l, true);
    for (const l of ALL) if (/oi-ship-live/.test(l.file)) setLayer(l, false);
    refresh();
    document.getElementById('closePanel').click();
    document.querySelectorAll('.leaflet-control-container, #openPanel, .callout, .leaflet-marker-pane .callout').forEach(e => e.style.display = 'none');
    map.setView([-17.5, 74], 4, { animate: false });
  })(); 0`); await sleep(6000);
  // hide the event callout boxes (keep their dots), the attribution and the controls; then the title
  await p.eval(`(() => {
    document.querySelectorAll('.leaflet-tooltip, .co, .callout, [class*="callout"], .leaflet-control-container, #openPanel, .leaflet-marker-icon:not(.ship)').forEach(e => { if (!e.querySelector || !e.closest('.leaflet-overlay-pane')) e.style.display = 'none'; });
    for (const el of document.body.children) if (el.id !== 'map' && el.tagName !== 'SCRIPT') el.style.display = 'none';
    document.querySelectorAll('.leaflet-control-container').forEach(e => e.style.display = 'none');
    const d = document.createElement('div');
    d.innerHTML = '<div style="font:600 15px/1 Inter,system-ui,sans-serif;letter-spacing:.14em;color:#7cc4ff;text-transform:uppercase">Open data · CC BY 4.0</div>'
      + '<div style="font:700 64px/1.02 Inter,system-ui,sans-serif;color:#fff;margin-top:18px;letter-spacing:-.02em">MH370<br>open search map</div>'
      + '<div style="font:400 23px/1.4 Inter,system-ui,sans-serif;color:#d8e2ee;margin-top:22px;max-width:470px">Every search, the satellite arcs, debris drift and new tests, as open, sourced layers you can check and rebuild.</div>'
      + '<div style="font:500 17px/1 ui-monospace,Menlo,monospace;color:#9fb3c8;margin-top:30px">lilani-dk.github.io/mh370-open-search-map</div>';
    Object.assign(d.style, { position: 'fixed', inset: '0 auto 0 0', width: '620px', padding: '64px 0 0 64px', zIndex: 9999,
      background: 'linear-gradient(90deg, rgba(8,14,24,.94) 0%, rgba(8,14,24,.86) 62%, rgba(8,14,24,0) 100%)' });
    document.body.appendChild(d);
    const c = document.createElement('div'); c.textContent = 'Imagery © Esri, Maxar, Earthstar Geographics · Seabed GEBCO';
    Object.assign(c.style, { position: 'fixed', right: '14px', bottom: '10px', zIndex: 9999, font: '400 12px/1 Inter,system-ui,sans-serif', color: 'rgba(255,255,255,.75)', textShadow: '0 1px 2px rgba(0,0,0,.8)' });
    document.body.appendChild(c);
  })(); 0`); await sleep(1200);
  const r = await p.send('Page.captureScreenshot', { format: 'png' });
  fs.mkdirSync(require('path').dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, Buffer.from(r.data, 'base64'));
  console.log('wrote', OUT, fs.statSync(OUT).size, 'bytes');
  const j = await require('sharp')(OUT).jpeg({ quality: 86, mozjpeg: true }).toFile(OUT.replace(/\.png$/, '.jpg'));
  console.log('jpeg', j.size, 'bytes');
  await p.close();
})().catch(e => { console.error(e); process.exit(1); });
