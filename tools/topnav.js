// Writes the site's navigation (web/topnav.css: floating icon cards down the left edge, a tab bar on phones) into every page, between
// <!-- topnav --> and <!-- /topnav -->, with the right relative links and the current page marked.
// Run after adding a page or changing the links:  node tools/topnav.js
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
// [folder, label, title, icon (Lucide, ISC)]
const LINKS = [
  ['', 'Map', 'The map', '<path d="M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z"/><path d="M15 5.764v15"/><path d="M9 3.236v15"/>'],
  ['timeline/', 'Timeline', 'Everything from the first data to today', '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>'],
  ['arcs/', 'Arcs', 'How the satellite arcs are made', '<path d="M4 10a7.31 7.31 0 0 0 10 10Z"/><path d="m9 15 3-3"/><path d="M17 13a6 6 0 0 0-6-6"/><path d="M21 13A10 10 0 0 0 11 3"/>'],
  ['airplane/', 'Airplane', 'The airplane, 9M-MRO, in 3D', '<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>'],
  ['last-minutes/', 'Last minutes', 'The last minutes, from the side', '<path d="M16 17h6v-6"/><path d="m22 17-8.5-8.5-5 5L2 7"/>'],
  ['search-tech/', 'The search', 'How the deep-sea search works', '<path d="M19.07 4.93A10 10 0 0 0 6.99 3.34"/><path d="M4 6h.01"/><path d="M2.29 9.62A10 10 0 1 0 21.31 8.35"/><path d="M16.24 7.76A6 6 0 1 0 8.23 16.67"/><path d="M12 18h.01"/><path d="M17.99 11.66A6 6 0 0 1 15.77 16.67"/><path d="M12 12h.01"/><path d="m13.41 10.59 5.66-5.66"/>'],
  ['debris/', 'Debris', 'Every examined piece of debris', '<path d="M15.39 4.39a1 1 0 0 0 1.68-.474 2.5 2.5 0 1 1 3.014 3.015 1 1 0 0 0-.474 1.68l1.683 1.682a2.414 2.414 0 0 1 0 3.414L19.61 15.39a1 1 0 0 1-1.68-.474 2.5 2.5 0 1 0-3.014 3.015 1 1 0 0 1 .474 1.68l-1.683 1.682a2.414 2.414 0 0 1-3.414 0L8.61 19.61a1 1 0 0 0-1.68.474 2.5 2.5 0 1 1-3.014-3.015 1 1 0 0 0 .474-1.68l-1.683-1.682a2.414 2.414 0 0 1 0-3.414L4.39 8.61a1 1 0 0 1 1.68.474 2.5 2.5 0 1 0 3.014-3.015 1 1 0 0 1-.474-1.68l1.683-1.682a2.414 2.414 0 0 1 3.414 0z"/>'],
  ['theories/', 'Theories', 'Theories, tested against the evidence', '<path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="M7 21h10"/><path d="M12 3v18"/><path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/>'],
  ['media/', 'Media', 'Media and credit: how to use and credit the map', '<path d="M20.2 6 3 11l-.9-2.4c-.3-1.1.3-2.2 1.3-2.5l13.5-4c1.1-.3 2.2.3 2.5 1.3Z"/><path d="m6.2 5.3 3.1 3.9"/><path d="m12.4 3.4 3.1 4"/><path d="M3 11h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>'],
  ['updates/', 'Updates', 'Updates: what changed on the map', '<path d="M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z"/><path d="M7 11h10"/><path d="M7 15h6"/><path d="M7 7h8"/>'],
  ['about/', 'About', 'About this map', '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>'],
];
const SPLIT = 'media/';   // two cards, like the map's toolbar groups: the explainers (owner 2026-12-05: The last minutes and The search joined them, then Debris and Theories), then Media, Updates and About
for (const [dir] of LINKS) {
  const file = path.join(ROOT, dir, 'index.html'); if (!fs.existsSync(file)) { console.warn('missing', file); continue; }
  const up = dir ? '../' : '';
  const link = ([d, label, title, icon]) => `<a href="${up}${d || './'}" aria-label="${title}"${d === dir ? ' aria-current="page"' : ''}><svg aria-hidden="true" viewBox="0 0 24 24">${icon}</svg><span class="tl" aria-hidden="true">${label}</span>${d === 'updates/' ? '<span class="ndot" data-updot hidden></span>' : ''}</a>`;
  const k = LINKS.findIndex(l => l[0] === SPLIT);
  const bar = `<!-- topnav -->
<header class="tnav"><div class="tnav-in"><div class="tnav-card tnav-bcard"><a class="tnav-brand" href="${up || './'}" aria-label="MH370 Open Search Map"><img src="${up}images/logo.svg" alt="" width="28" height="28"><span class="tl" aria-hidden="true">MH370 Open Search Map</span></a></div>` +
    `<nav class="tnav-links" aria-label="Pages"><div class="tnav-card">${LINKS.slice(0, k).map(link).join('')}</div><div class="tnav-card">${LINKS.slice(k).map(link).join('')}</div></nav></div></header>
` +
    // a dot on Updates while the newest entry is newer than the last visit to Updates (the first visit starts the count)
    // phones: the tab bar scrolls sideways, so bring the current page's tab into view
    `<script>addEventListener('load', () => { const n = document.querySelector('.tnav-links'), c = n && n.querySelector('[aria-current]'); if (n && c && n.scrollWidth > n.clientWidth) n.scrollLeft = c.offsetLeft - (n.clientWidth - c.offsetWidth) / 2; });
(async () => { try { const k = 'mh370map.updseen', seen = localStorage.getItem(k); if (/[?]embed/.test(location.search) || /\\/updates\\/$/.test(location.pathname)) return;
  const n = ((await (await fetch('${up}web/changelog.json', { cache: 'no-cache' })).json()).entries || [])[0]?.date; if (!n) return;
  if (!seen) localStorage.setItem(k, n); else if (n > seen) document.querySelectorAll('.tnav [data-updot]').forEach(d => d.hidden = false); } catch {} })();</script>
<!-- /topnav -->`;
  let s = fs.readFileSync(file, 'utf8');
  const css = `<link rel="stylesheet" href="${up}web/topnav.css">`;
  if (!s.includes(css)) s = s.replace('</head>', css + '\n</head>');
  if (/<!-- topnav -->[\s\S]*?<!-- \/topnav -->/.test(s)) s = s.replace(/<!-- topnav -->[\s\S]*?<!-- \/topnav -->/, bar);
  else s = s.replace(/<body([^>]*)>\n?/, m => m.trimEnd() + '\n' + bar + '\n');
  fs.writeFileSync(file, s); console.log('nav ->', path.relative(ROOT, file));
}
