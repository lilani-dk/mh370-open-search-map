// Social previews (1280 x 640) for the subpages, in the style of tools/social-preview.js: the page's own picture on the right
// (the 3D aircraft, the 3D globe with the seven rings, the timeline) and the title laid over the left side, dark theme.
//   node tools/page-previews.js [base-url] [page...]   -> images/preview-<page>.jpg (airplane, arcs, last-minutes, search-tech, about, timeline)
// Needs a local server on BASE and the headless Chrome helper (CHROME_HELPER).
const { open, sleep } = require(process.env.CHROME_HELPER || 'C:/Users/Rapand/Desktop/Coding/maskivo/tools/test/chrome');
const fs = require('fs'), path = require('path');
const BASE = (process.argv[2] || 'http://localhost:8131/').replace(/\/?$/, '/');
const ONLY = process.argv.slice(3);
const URL_TXT = 'lilani-dk.github.io/mh370-open-search-map';

const PAGES = {
  airplane: {
    eyebrow: 'MH370 · 9M-MRO', title: 'The airplane,<br>in 3D',
    lead: 'The cabin by class, the crew at their stations and the cargo in the holds, each fact with its source.',
    // the 3D view over the whole image, the aircraft drawn right of the title; callout boxes off, their dots kept
    setup: `(() => {
      const v = document.getElementById('view');
      for (const el of document.body.children) if (el.tagName !== 'SCRIPT') el.style.display = 'none';
      document.body.appendChild(v);
      Object.assign(v.style, { position: 'fixed', left: '330px', top: '-20px', width: '980px', height: '680px', zIndex: 1, borderRadius: 0, border: 0, background: 'transparent', boxShadow: 'none', margin: 0 });
      v.querySelectorAll('.seg').forEach(e => e.style.visibility = 'hidden');
      v.querySelectorAll('p, .hint, .hintb').forEach(e => e.style.display = 'none');
      // a hidden block where the title sits: the callout placement keeps its boxes out of it, as it does for the buttons
      const keep = document.createElement('div'); keep.className = 'seg';
      Object.assign(keep.style, { position: 'absolute', left: '0', top: '0', width: '300px', height: '100%', visibility: 'hidden' });
      v.appendChild(keep);
      document.body.style.overflow = 'hidden'; window.scrollTo(0, 0);
    })()`,
  },
  arcs: {
    eyebrow: 'MH370 · Inmarsat log', title: 'Seven pings,<br>seven rings',
    lead: 'How the satellite arcs are made: the real numbers from the log, step by step.',
    setup: `(() => {
      const m = document.getElementById('map');
      for (const el of document.body.children) if (el.tagName !== 'SCRIPT') el.style.display = 'none';
      document.body.appendChild(m);
      // the 3D globe (since 2026-12-04), seen from the satellite; a box taller than the image so the globe is drawn larger;
      // the view buttons and the note hidden
      Object.assign(m.style, { position: 'fixed', left: '380px', top: '-300px', width: '960px', height: '1100px', zIndex: 1, borderRadius: 0, border: 0, margin: 0, flex: 'none', minHeight: '0', background: 'transparent', boxShadow: 'none' });
      m.querySelectorAll('.gviews, .gnote').forEach(e => e.style.display = 'none');
      document.body.style.overflow = 'hidden'; window.scrollTo(0, 0);
      window.dispatchEvent(new Event('resize'));
    })()`,
  },
  'last-minutes': {
    eyebrow: 'MH370 · 00:16 to 00:21 UTC', title: 'The last<br>minutes',
    lead: 'From the end of the fuel to the sea, in 3D: what the last two satellite messages say.',
    // the 3D descent view right of the title, the player and the note hidden
    setup: `(() => {
      const v = document.getElementById('ds3d');
      for (const el of document.body.children) if (el.tagName !== 'SCRIPT') el.style.display = 'none';
      document.body.appendChild(v);
      Object.assign(v.style, { position: 'fixed', left: '360px', top: '0', width: '920px', height: '640px', zIndex: 1, borderRadius: 0, border: '0', aspectRatio: 'auto', background: 'none', boxShadow: 'none' });
      v.querySelectorAll('.ds3n').forEach(e => e.style.display = 'none');
      document.body.style.overflow = 'hidden'; window.scrollTo(0, 0);
    })()`,
  },
  'search-tech': {
    eyebrow: 'MH370 · Under water', title: 'How the<br>search works',
    lead: 'Robots that fly over the seabed with sonar, and the towed sonar of 2014-17, in 3D.',
    // the AUV scene right of the title, in its survey step; the player, the labels' era tag and the note hidden
    setup: `(() => {
      document.querySelectorAll('#auvSteps button')[2].click();
      const v = document.getElementById('auv3d');
      for (const el of document.body.children) if (el.tagName !== 'SCRIPT') el.style.display = 'none';
      document.body.appendChild(v);
      Object.assign(v.style, { position: 'fixed', left: '400px', top: '0', width: '900px', height: '640px', zIndex: 1, borderRadius: 0, border: '0', aspectRatio: 'auto', background: 'none', boxShadow: 'none' });
      v.querySelectorAll('.ds3n, .era').forEach(e => e.style.display = 'none');
      document.body.style.overflow = 'hidden'; window.scrollTo(0, 0);
    })()`,
  },
  about: {
    eyebrow: 'MH370 · About', title: 'Every search,<br>open to check',
    lead: 'Every underwater search for MH370 as open layers, each with its source, method and how far to trust it.',
    path: '',   // the map itself, without its controls
    setup: `(() => {
      const m = document.getElementById('map');
      for (const el of document.body.children) if (el.tagName !== 'SCRIPT' && el !== m) el.style.display = 'none';
      Object.assign(m.style, { top: '0', left: '0', bottom: '0' }); window.dispatchEvent(new Event('resize'));
      document.querySelectorAll('.leaflet-control-container').forEach(e => e.style.display = 'none');
      if (window.map) map.setView([-30, 88], 4, { animate: false });
    })()`,
  },
  updates: {
    eyebrow: 'MH370 · What changed', title: 'Updates',
    lead: 'New layers, analyses, data updates and features, newest first.',
    setup: `(() => {
      const t = document.getElementById('list'), r = t.getBoundingClientRect();
      for (const el of document.body.children) if (el.tagName !== 'SCRIPT') el.style.display = 'none';
      document.body.appendChild(t);
      Object.assign(t.style, { position: 'fixed', left: '560px', top: '40px', width: r.width + 'px', zIndex: 1, transform: 'scale(.86)', transformOrigin: '0 0', margin: 0 });
      document.body.style.overflow = 'hidden'; window.scrollTo(0, 0);
    })()`,
  },
  timeline: {
    eyebrow: 'MH370 · 2014 to today', title: 'The MH370<br>timeline',
    lead: 'The flight, the searches, the debris, the reports and the estimates, each with its source.',
    setup: `(() => {
      const t = document.getElementById('tl');
      const r = t.getBoundingClientRect();
      for (const el of document.body.children) if (el.tagName !== 'SCRIPT') el.style.display = 'none';
      document.body.appendChild(t);
      Object.assign(t.style, { position: 'fixed', left: '560px', top: '40px', width: r.width + 'px', zIndex: 1, transform: 'scale(.86)', transformOrigin: '0 0', margin: 0 });
      document.querySelectorAll('#rail').forEach(e => e.style.display = 'none');
      document.body.style.overflow = 'hidden'; window.scrollTo(0, 0);
    })()`,
  },
};

const overlay = (o) => `(() => {
  const d = document.createElement('div');
  d.innerHTML = '<div style="font:600 15px/1 Inter,system-ui,sans-serif;letter-spacing:.14em;color:#7cc4ff;text-transform:uppercase">${o.eyebrow}</div>'
    + '<div style="font:700 64px/1.02 Inter,system-ui,sans-serif;color:#fff;margin-top:18px;letter-spacing:-.02em">${o.title}</div>'
    + '<div style="font:400 23px/1.4 Inter,system-ui,sans-serif;color:#d8e2ee;margin-top:22px;max-width:470px">${o.lead}</div>'
    + '<div style="font:500 17px/1 ui-monospace,Menlo,monospace;color:#9fb3c8;margin-top:30px">${URL_TXT}</div>';
  Object.assign(d.style, { position: 'fixed', inset: '0 auto 0 0', width: '640px', padding: '64px 0 0 64px', zIndex: 9999,
    background: 'linear-gradient(90deg, rgba(8,14,24,.97) 0%, rgba(8,14,24,.9) 60%, rgba(8,14,24,0) 100%)' });
  document.body.appendChild(d);
})()`;

(async () => {
  const p = await open({ width: 1280, height: 640 });
  for (const [name, o] of Object.entries(PAGES)) {
    if (ONLY.length && !ONLY.includes(name)) continue;
    await p.goto(BASE + (o.path ?? name + '/')); await sleep(500);
    await p.eval(`localStorage.setItem('mh370map.theme', 'dark'); location.reload(); 0`); await sleep(5000);
    await p.eval(o.setup + '; 0'); await sleep(3000);
    if (o.after) { await p.eval(o.after + '; 0'); await sleep(300); }
    await p.eval(overlay(o) + '; 0'); await sleep(800);
    const r = await p.send('Page.captureScreenshot', { format: 'png' });
    const png = Buffer.from(r.data, 'base64');
    const out = path.join(__dirname, '..', 'images', 'preview-' + name + '.jpg');
    const j = await require('sharp')(png).jpeg({ quality: 86, mozjpeg: true }).toFile(out);
    console.log('wrote', out, j.size, 'bytes');
  }
  await p.close();
})().catch(e => { console.error(e); process.exit(1); });
