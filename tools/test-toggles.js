// Browser test for the layer panel: every layer switch turns its layer on and off on the map, the quick views set exactly
// their layers, the chips turn layers off, the Evidence factors redraw the chart. Needs a local server on BASE and the
// headless Chrome helper (CHROME_HELPER, default: the one from the Maskivo test kit).
//   node tools/test-toggles.js [base-url]
'use strict';
const BASE = process.argv[2] || 'http://localhost:8131/';
const { open, sleep } = require(process.env.CHROME_HELPER || 'C:/Users/Rapand/Desktop/Coding/maskivo/tools/test/chrome');
(async () => {
  const p = await open({ width: 1400, height: 900 });
  const fails = [], ok = m => console.log('  ok  ', m), bad = (m, d = '') => { fails.push(m); console.log('  FAIL', m, d); };
  await p.goto(BASE); await sleep(1500);
  await p.eval("localStorage.clear(); location.reload(); 0"); await sleep(5000);
  // count map layers that came from a file: active entries whose 'shown' layer is on the map and has content
  const state = () => p.eval(`JSON.stringify((() => { const out = {}; for (const [f, a] of active) { const lay = a.shown; let n = 0; if (lay) { const walk = l => { if (l.getLayers) l.getLayers().forEach(walk); else n++; }; walk(lay); }
    out[f] = { shown: !!lay && map.hasLayer(lay), n }; } return out; })())`).then(JSON.parse);
  const EMPTY_OK = new Set(JSON.parse(await p.eval(`JSON.stringify(ALL.filter(l => l.empty_ok).map(l => l.file))`)));
  const files = JSON.parse(await p.eval(`JSON.stringify(ALL.map(l => [l.file, l.title, !!l.details, !!l.empty_ok]))`));
  console.log(`${files.length} layers`);
  // open every group and every "Details"
  if (process.env.ZOOM) { await p.eval(`map.setView([-34.8, 94.4], ${process.env.ZOOM}); 0`); await sleep(1500); }
  await p.eval(`document.querySelectorAll('.grp.shut .gh').forEach(b => b.click()); document.querySelectorAll('.ldet').forEach(d => d.open = true); 0`);
  await p.eval(`document.querySelector('[data-clear]')?.click(); 0`); await sleep(500);
  for (const [file, title, , emptyOk] of files) {
    const sel = `[...document.querySelectorAll('.lrow input')].find(i => i.getAttribute('aria-label') === ${JSON.stringify(title)})`;
    // 1. click the switch itself
    await p.eval(`(() => { const i = ${sel}; i.scrollIntoView({ block: 'center' }); i.click(); })(); 0`); await sleep(2200);
    let st = await state(), s = st[file];
    if (!s) bad(`${title}: switch did not turn it on (not active)`);
    else if (!s.shown) bad(`${title}: active but not on the map`);
    else if (s.n === 0 && emptyOk) ok(`${title}: on, empty (allowed: fills in during the season)`);
    else if (s.n === 0) bad(`${title}: on the map but empty`);
    else ok(`${title}: on (${s.n} shapes)`);
    const checked = await p.eval(`${sel}.checked`);
    if (!checked) bad(`${title}: switch shows off while the layer is on`);
    // 2. click the row text to turn it off
    await p.eval(`(() => { const i = ${sel}; i.closest('.lrow').querySelector('.lname').click(); })(); 0`); await sleep(500);
    st = await state();
    if (st[file]) bad(`${title}: clicking the row did not turn it off`);
    const vis = await p.eval(`(() => { let on = 0; map.eachLayer(l => { if (l.feature && l.feature.properties && l.feature.properties.layer && (${JSON.stringify(file)}).startsWith(l.feature.properties.layer)) on++; }); return on; })()`);
    if (vis > 0) bad(`${title}: shapes still on the map after turning off (${vis})`);
  }
  // quick views
  const views = JSON.parse(await p.eval(`JSON.stringify(VIEWS)`));
  for (const [name, want] of Object.entries(views)) {
    await p.eval(`document.querySelector('.vchip[data-v=${JSON.stringify(name)}]').click(); 0`); await sleep(3000);
    const st = await state(), on = Object.keys(st).sort(), exp = [...want].sort();
    if (JSON.stringify(on) !== JSON.stringify(exp)) bad(`view "${name}": layers on`, JSON.stringify(on));
    else if (Object.entries(st).some(([f, s]) => !s.shown || (!s.n && !EMPTY_OK.has(f)))) bad(`view "${name}": a layer is active but not drawn`, JSON.stringify(st));
    else ok(`view "${name}": ${on.length} layers drawn`);
    if (!(await p.eval(`document.querySelector('.vchip[data-v=${JSON.stringify(name)}]').getAttribute('aria-pressed') === 'true'`))) bad(`view "${name}": chip not highlighted`);
  }
  // chips: × turns a layer off
  const before = Object.keys(await state()).length;
  await p.eval(`if (!document.querySelector('.ochip')) document.querySelector('#onmap [data-more]').click(); document.querySelector('.ochip button').click(); 0`); await sleep(400);
  const after = Object.keys(await state()).length;
  after === before - 1 ? ok('chip × turns a layer off') : bad('chip × did not turn a layer off', `${before} -> ${after}`);
  await p.eval(`document.querySelector('[data-clear]').click(); 0`); await sleep(400);
  Object.keys(await state()).length === 0 ? ok('Clear turns everything off') : bad('Clear left layers on');
  // the MODIS picker switches the tiles to the chosen day and satellite
  { const t = 'Satellite views, 8-14 March 2014 (MODIS)', sel = `[...document.querySelectorAll('.lrow input')].find(i => i.getAttribute('aria-label') === ${JSON.stringify(t)})`;
    await p.eval(`${sel}.click(); 0`); await sleep(1500);
    await p.eval(`(() => { const r = ${sel}.closest('.lrow'); r.querySelector('[data-d="2014-03-12"]').click(); r.querySelector('[data-s="Terra"]').click(); })(); 0`); await sleep(1500);
    const url = await p.eval(`(l => l._url || (l.options.d + ' ' + l.options.sat))(active.get('modis-2014-03-08.geojson').shown)`);
    /2014-03-12/.test(url) && /Terra/.test(url) ? ok('MODIS picker shows 12 Mar, Terra') : bad('MODIS picker did not switch', url);
    const vis = await p.eval(`getComputedStyle(${sel}.closest('.lrow').querySelector('.gpick')).display`);
    vis !== 'none' ? ok('picker visible while on') : bad('picker hidden while on');
    await p.eval(`${sel}.click(); 0`); await sleep(300); }
  // evidence factors: each switch redraws or says why it changes nothing
  await p.eval(`document.querySelector('[data-tab=evidence]').click(); 0`); await sleep(300);
  const n = +(await p.eval(`document.querySelectorAll('[data-f]').length`));
  for (let i = 0; i < n; i++) {
    const id = await p.eval(`document.querySelectorAll('[data-f]')[${i}].dataset.f`);
    const eff = await p.eval(`document.querySelector('[data-eff="${id}"]').textContent`);
    const before = await p.eval(`document.getElementById('evsvg').innerHTML`);
    await p.eval(`document.querySelectorAll('[data-f]')[${i}].click(); 0`); await sleep(200);
    const after = await p.eval(`document.getElementById('evsvg').innerHTML`);
    if (!eff) bad(`factor ${id}: no effect text`);
    else if (before !== after) ok(`factor ${id} redraws (${eff.slice(0, 60)})`);
    else /No visible effect/.test(eff) ? ok(`factor ${id}: says it has no visible effect now`) : bad(`factor ${id}: nothing changed and no explanation`);
    await p.eval(`document.querySelectorAll('[data-f]')[${i}].click(); 0`); await sleep(100);
  }
  console.log(fails.length ? `\n${fails.length} FAILED` : '\nall passed');
  await p.close(); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
