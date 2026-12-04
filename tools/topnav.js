// Writes the site's top bar (web/topnav.css) into every page, between <!-- topnav --> and <!-- /topnav -->, with the right
// relative links and the current page marked. Run after adding a page or changing the links:  node tools/topnav.js
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const LINKS = [['', 'Map'], ['timeline/', 'Timeline'], ['arcs/', 'Arcs'], ['airplane/', 'Airplane'], ['last-minutes/', 'The last minutes'], ['about/', 'About']];
const SEP_BEFORE = 'last-minutes/';   // a thin line between the explainers and the pages about the flight's end and the map
for (const [dir] of LINKS) {
  const file = path.join(ROOT, dir, 'index.html'); if (!fs.existsSync(file)) { console.warn('missing', file); continue; }
  const up = dir ? '../' : '', fixed = dir ? '' : ' fixed';
  const links = LINKS.map(([d, label]) => (d === SEP_BEFORE ? '<span class="tnav-sep" aria-hidden="true"></span>' : '') +
    `<a href="${up}${d || './'}"${d === dir ? ' aria-current="page"' : ''}>${label}</a>`).join('');
  const bar = `<!-- topnav -->\n<header class="tnav${fixed}"><div class="tnav-in"><a class="tnav-brand" href="${up || './'}"><img src="${up}images/logo.svg" alt="" width="28" height="28"><span>MH370 Open Search Map</span></a>` +
    `<nav class="tnav-links" aria-label="Pages">${links}</nav></div></header>\n` +
    // on a narrow screen the links scroll sideways: start with the current page in view
    `<script>{ const a = document.querySelector('.tnav-links [aria-current]'), n = a && a.parentNode; if (n && a.offsetLeft + a.offsetWidth > n.clientWidth - 24) n.scrollLeft = a.offsetLeft - 12; }</script>\n<!-- /topnav -->`;
  let s = fs.readFileSync(file, 'utf8');
  const css = `<link rel="stylesheet" href="${up}web/topnav.css">`;
  if (!s.includes(css)) s = s.replace('</head>', css + '\n</head>');
  if (/<!-- topnav -->[\s\S]*?<!-- \/topnav -->/.test(s)) s = s.replace(/<!-- topnav -->[\s\S]*?<!-- \/topnav -->/, bar);
  else s = s.replace(/<body([^>]*)>\n?/, m => m.trimEnd() + '\n' + bar + '\n');
  fs.writeFileSync(file, s); console.log('nav ->', path.relative(ROOT, file));
}
