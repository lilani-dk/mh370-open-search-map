// Browser test for the time slider, the measuring tool and "What's new" (About tab). Needs a local server on BASE and the
// headless Chrome helper (CHROME_HELPER, default: the one from the Maskivo test kit). SHOTS=<folder> also saves screenshots
// (desktop and 390 px wide, light and dark) as ui-*.png there.
//   node tools/test-ui.js [base-url]
'use strict';
const fs = require('fs'), path = require('path');
const BASE = process.argv[2] || 'http://localhost:8131/';
const SHOTS = process.env.SHOTS || '';
const GL = ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];   // WebGL in headless Chrome (software), for the Globe view
const { open, sleep } = require(process.env.CHROME_HELPER || 'C:/Users/Rapand/Desktop/Coding/maskivo/tools/test/chrome');
const fails = [], ok = m => console.log('  ok  ', m), bad = (m, d = '') => { fails.push(m); console.log('  FAIL', m, d); };
const check = (cond, m, d) => cond ? ok(m) : bad(m, d);
const R = 6371.0088, rad = d => d * Math.PI / 180;
const hav = (a, b) => 2 * R * Math.asin(Math.sqrt(Math.sin(rad(b[0] - a[0]) / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(rad(b[1] - a[1]) / 2) ** 2));

async function page(width, height) {
  const p = await open({ width, height });
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: "window.__errs = []; addEventListener('error', e => __errs.push(String(e.message)));" });
  await p.goto(BASE); await sleep(1200);
  await p.eval("localStorage.clear(); location.reload(); 0"); await sleep(4500);
  return p;
}
// real mouse input at a point on the screen
async function click(p, x, y) {
  await p.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  await p.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 });
  await p.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1 });
  await sleep(250);
}
const screenXY = (p, ll) => p.eval(`(() => { const r = map.getContainer().getBoundingClientRect(), c = map.latLngToContainerPoint(${JSON.stringify(ll)}); return [r.left + c.x, r.top + c.y]; })()`);
const on = (p, file, v = true) => p.eval(`setLayer(byFile[${JSON.stringify(file)}], ${v}); 0`);
// shapes of a layer now on the map (hidden ones are taken out of their group)
// the satellite (layers/inmarsat-3f1.geojson, brought along by the arc layers) is always shown, so it is not counted
const shown = (p, file) => p.eval(`(() => { const a = active.get(${JSON.stringify(file)}); if (!a || !a.shown || !map.hasLayer(a.shown)) return 0; let n = 0;
  const walk = l => { if (l instanceof L.LayerGroup) l.eachLayer(walk); else if (map.hasLayer(l) && !(l._p && /^sat/.test(l._p.kind))) n++; }; walk(a.shown); return n; })()`);
const setT = async (p, i) => { await p.eval(`(r => { r.value = ${i}; r.dispatchEvent(new Event('input', { bubbles: true })); })(document.getElementById('tbRange')); 0`); await sleep(700); };
const stopOf = (p, iso) => p.eval(`STOPS.findIndex(s => s.t >= Date.parse(${JSON.stringify(iso)}))`);
async function shot(p, name) {
  if (!SHOTS) return;
  const { data } = await p.send('Page.captureScreenshot', { format: 'png' });
  const f = path.join(SHOTS, `${process.env.SHOT_PREFIX || 'ui'}-${name}.png`); fs.writeFileSync(f, Buffer.from(data, 'base64')); console.log('  shot', f);
}

(async () => {
  if (process.env.ONLY !== 'new' && process.env.ONLY !== 'globe') {   // ONLY=new: just the tour, glossary, share, embed, data and default-view checks; ONLY=globe: just the Globe view
  const p = await page(1400, 900);
  await p.eval(`document.querySelector('[data-clear]').click(); map.setView([-33, 95], 5); 0`); await sleep(800);

  console.log('time slider');
  check(await p.eval(`tNow === null && document.getElementById('tbBody').hidden && document.getElementById('tbLabel').textContent === 'Time: all dates'`), 'off by default (all dates), collapsed');
  await p.eval(`document.getElementById('tbToggle').click(); 0`); await sleep(200);
  check(await p.eval(`!document.getElementById('tbBody').hidden && document.getElementById('tbToggle').getAttribute('aria-expanded') === 'true'`), 'opens from the pill');
  check(await p.eval(`TALL === BASE_N && new Date(STOPS[TALL - 1].t).toISOString().slice(0, 10) === '2014-04-30' && document.getElementById('tbEnd').textContent === '30 Apr'`), 'without the drift paths the range ends 30 Apr 2014');
  const files = ['aerial-2014-traced.geojson', 'debris.geojson', 'sightings-2014.geojson', 'drift-paths.geojson', 'flight-path.geojson', 'arc7.geojson', 'atsb-2014-2017-all-coverage.geojson', 'ships-2014.geojson'];
  for (const f of files) await on(p, f); await sleep(4000);
  const all = {}; for (const f of files) all[f] = await shown(p, f);
  console.log('  shapes at "all":', JSON.stringify(all));
  const i20 = await stopOf(p, '2014-03-20T23:00:00Z'), i30a = await p.eval('I_APR30'), i17 = await stopOf(p, '2014-03-07T17:00:00Z'), i20h = await stopOf(p, '2014-03-07T20:00:00Z');
  // aerial search: the days up to 20 March only (traced days start 18 March)
  await setT(p, i20);
  const want20 = await p.eval(`active.get('aerial-2014-traced.geojson').shown._tAll.filter(s => s._t <= Date.UTC(2014, 2, 20, 23, 59)).length`);
  const a20 = await shown(p, 'aerial-2014-traced.geojson');
  check(a20 === want20 && a20 > 0 && a20 < all['aerial-2014-traced.geojson'], `20 Mar: aerial search shows ${a20} of ${all['aerial-2014-traced.geojson']} days' areas`, `want ${want20}`);
  check(await p.eval(`document.getElementById('tbLabel').textContent`) === 'Time: 20 Mar 2014', 'label says 20 Mar 2014');
  check(/hidden/.test(await p.eval(`document.getElementById('tbNote').textContent`)), 'note counts the hidden shapes');
  check(await shown(p, 'debris.geojson') === 0, '20 Mar: no debris yet (found 2015+)');
  check(await shown(p, 'atsb-2014-2017-all-coverage.geojson') === 0, '20 Mar: no 2014-17 sonar coverage yet (since Oct 2014)');
  const s20 = await shown(p, 'sightings-2014.geojson');
  check(s20 > 0 && s20 < all['sightings-2014.geojson'], `20 Mar: sightings so far ${s20} of ${all['sightings-2014.geojson']}`);
  const cut = await p.eval(`(() => { const s = active.get('drift-paths.geojson').shown._tAll.find(x => x._p.kind === 'drift-path' && map.hasLayer(x)); return s ? [s.getLatLngs().length, s._orig.length] : null; })()`);
  check(cut && cut[0] < cut[1], '20 Mar: drift paths are cut back to the first days', JSON.stringify(cut));
  const ship = await p.eval(`(() => { const s = active.get('ships-2014.geojson').shown._tAll.find(x => x._p.kind === 'ship-path'); return [s.getLatLngs().length, s._orig.length]; })()`);
  check(ship[0] > 1 && ship[0] < ship[1], `20 Mar: the 2014 ship track runs to its events so far (${ship[0]} of ${ship[1]} points)`);
  // the flight night
  await setT(p, i17);
  const ev17 = await p.eval(`active.get('flight-path.geojson').shown.getLayers().map(g => g.getLayers ? g.getLayers().filter(s => s._p.kind === 'event').map(s => s._p.time) : []).flat()`);
  check(ev17.includes('16:42') && !ev17.includes('17:07'), '7 Mar 17:00 UTC: take-off shown, later tracking events hidden', JSON.stringify(ev17));
  const undated = await p.eval(`active.get('sightings-2014.geojson').shown._tAll.filter(s => s._t == null).length`);   // the derived arc stretch has no date
  check(await shown(p, 'arc7.geojson') === 0 && await shown(p, 'sightings-2014.geojson') === undated, '7 Mar 17:00: no 7th arc, no dated sightings yet');
  await setT(p, i20h + 5);
  check(await shown(p, 'arc7.geojson') > 0, '8 Mar 01:00: the 7th arc is there');
  // MODIS follows the slider on 8-14 March, hidden before the first pass
  await on(p, 'modis-2014-03-08.geojson'); await sleep(800);
  await setT(p, await stopOf(p, '2014-03-10T23:00:00Z'));
  const url = await p.eval(`(a => a.shown && a.shown._url)(active.get('modis-2014-03-08.geojson'))`);
  check(/2014-03-10/.test(url || ''), '10 Mar: MODIS shows 10 March', url);
  check(await p.eval(`document.querySelector('.gpick [data-d="2014-03-10"]').getAttribute('aria-pressed') === 'true'`), 'MODIS day picker follows');
  await setT(p, i20h);
  check(await p.eval(`active.get('modis-2014-03-08.geojson').shown === null`), '7 Mar 20:00: no MODIS picture yet');
  await on(p, 'modis-2014-03-08.geojson', false);
  // 30 April, then All
  await setT(p, i30a);
  check(await shown(p, 'debris.geojson') === 0, '30 Apr: debris still hidden');
  await p.eval(`document.getElementById('tbAll').click(); 0`); await sleep(700);
  const back = {}; for (const f of files) back[f] = await shown(p, f);
  check(JSON.stringify(back) === JSON.stringify(all), 'All: every shape is back', JSON.stringify(back));
  check(await p.eval(`(() => { const s = active.get('drift-paths.geojson').shown._tAll.find(x => x._p.kind === 'drift-path'); return s.getLatLngs().length === s._orig.length; })()`), 'All: drift paths whole again');
  // step buttons and play
  await p.eval(`document.getElementById('tbPrev').click(); 0`); await sleep(300);
  check(await p.eval('tIdx === TALL - 1'), 'step back from All goes to the last date');
  await setT(p, 0); await p.eval(`document.getElementById('tbPlay').click(); 0`); await sleep(1800);
  const ti = await p.eval('tIdx'); await p.eval(`document.getElementById('tbPlay').click(); 0`);
  check(ti >= 2 && await p.eval(`document.getElementById('tbPlay').getAttribute('aria-label')`) === 'Play', `play advances (${ti} steps) and pauses`);
  // keyboard: the slider takes arrow keys
  await p.eval(`document.getElementById('tbRange').focus(); 0`);
  for (const t of ['rawKeyDown', 'keyUp']) await p.send('Input.dispatchKeyEvent', { type: t, key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 });
  await sleep(300);
  check(await p.eval('tIdx') === ti + 1, 'arrow key moves the slider');
  // a layer switched on while the slider is set follows it
  await setT(p, i20); await on(p, 'oi-2025-ship.geojson'); await sleep(2500);
  check(await shown(p, 'oi-2025-ship.geojson') === 0, 'a layer switched on later follows the slider (2025 ships hidden on 20 Mar 2014)');
  await on(p, 'oi-2025-ship.geojson', false);

  console.log('time slider: drift paths grow to their finds');
  const D = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'layers', 'drift-paths.geojson'), 'utf8'));
  const finds = D.features.map(f => (/found (\d{4}-\d{2}-\d{2})/.exec(f.properties.find || '') || [])[1]).filter(Boolean).sort(), lastFind = finds[finds.length - 1];
  const dLabel = d => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const endDay = await p.eval(`new Date(STOPS[TALL - 1].t).toISOString().slice(0, 10)`);
  check(endDay === lastFind, `drift paths on: the range runs to the last find (${lastFind})`, endDay);
  check(await p.eval(`document.getElementById('tbEnd').textContent`) === dLabel(lastFind), 'range end label shows it');
  // one path: whole on its find date, not yet the day before; its debris marker appears that day
  const pf = await p.eval(`(() => { const g = active.get('drift-paths.geojson').shown, s = g._tAll.find(x => x._p.typical); window.__pth = s; return new Date(s._end).toISOString().slice(0, 10); })()`);
  const plen = `(() => { const s = window.__pth, len = a => a.reduce((t, q, i) => i ? t + a[i - 1].distanceTo(q) : 0, 0);
    return [map.hasLayer(s) ? len(s.getLatLngs()) : 0, len(s._orig), active.get('debris.geojson').shown._tAll.filter(x => x._p.kind === 'debris' && x._t === s._end).map(x => map.hasLayer(x))]; })()`;
  const iFind = await p.eval(`timeStopOfDay('${pf}')`);
  await setT(p, iFind - 1); const before = await p.eval(plen);
  await setT(p, iFind); const at = await p.eval(plen);
  check(Math.abs(at[0] - at[1]) < 1, `on its find date (${pf}) the path has its full length (${(at[0] / 1000).toFixed(0)} of ${(at[1] / 1000).toFixed(0)} km)`);
  check(before[0] < at[1] && before[0] > .95 * at[1], 'the day before it is just short of the beach');
  check(at[2].length > 0 && at[2].every(Boolean) && !before[2].some(Boolean), 'the debris marker appears on its find date');
  await setT(p, await p.eval(`timeStopOfDay('2015-01-15')`)); const mid = await p.eval(plen);
  const fExp = (Date.UTC(2015, 0, 15, 23, 59) - Date.UTC(2014, 2, 8, 0, 19)) / (Date.parse(pf) - Date.UTC(2014, 2, 8, 0, 19));
  check(Math.abs(mid[0] / mid[1] - fExp) < .01, `in between it grows evenly (${(100 * mid[0] / mid[1]).toFixed(0)}% on 15 Jan 2015)`);
  check(await p.eval(`document.getElementById('tbLabel').textContent`) === 'Time: 15 Jan 2015', 'label shows day month year after 2014');
  // steps and play: a week after 30 April
  await setT(p, await p.eval('I_APR30 + 1')); await p.eval(`document.getElementById('tbNext').click(); 0`); await sleep(300);
  check(await p.eval('tIdx === I_APR30 + 8'), 'after 30 Apr the step forward is a week');
  await p.eval(`document.getElementById('tbPrev').click(); 0`); await sleep(300);
  check(await p.eval('tIdx === I_APR30 + 1'), 'and the step back a week');
  await p.eval(`document.getElementById('tbPrev').click(); 0`); await sleep(300);
  check(await p.eval('tIdx === I_APR30'), 'a step back never skips 30 Apr');
  await p.eval(`document.getElementById('tbPlay').click(); 0`); await sleep(1650); await p.eval(`document.getElementById('tbPlay').click(); 0`);
  const moved = await p.eval('tIdx - I_APR30');
  check(moved >= 14 && moved % 7 === 0, `play runs a week per tick after 30 Apr (${moved} days in 2 ticks)`);
  // the range follows the layer; the date stays if it is still inside
  await setT(p, i20); await on(p, 'drift-paths.geojson', false); await sleep(700);
  check(await p.eval(`TALL === BASE_N && tIdx === ${i20} && document.getElementById('tbEnd').textContent === '30 Apr'`), 'drift paths off: range back to 30 Apr, 20 Mar kept');
  await on(p, 'drift-paths.geojson'); await sleep(2500);
  check(await p.eval(`TALL > BASE_N && tIdx === ${i20}`), 'drift paths on again: range grows, 20 Mar kept');
  await setT(p, await p.eval(`timeStopOfDay('2016-01-15')`)); await on(p, 'drift-paths.geojson', false); await sleep(700);
  check(await p.eval(`tIdx === I_APR30 && document.getElementById('tbLabel').textContent === 'Time: 30 Apr 2014'`), 'a date outside the shorter range is clamped to 30 Apr');
  await p.eval(`document.getElementById('tbAll').click(); 0`); await on(p, 'drift-paths.geojson'); await sleep(2500);
  check(await p.eval(`tNow === null && tIdx === TALL && TALL > BASE_N`), '"All" stays "All" when the range grows');

  console.log('time slider: info popover');
  check(await p.eval(`!document.getElementById('tbBody').contains(document.getElementById('tbNote')) && document.getElementById('tbPop').hidden`), 'the bar holds no text block; the note is in a closed popover');
  await p.eval(`document.getElementById('tbInfo').click(); 0`); await sleep(200);
  check(await p.eval(`!document.getElementById('tbPop').hidden && document.getElementById('tbInfo').getAttribute('aria-expanded') === 'true' && /Everything is shown/.test(document.getElementById('tbNote').textContent)`), '(i) opens the popover with the explanation');
  for (const t of ['rawKeyDown', 'keyUp']) await p.send('Input.dispatchKeyEvent', { type: t, key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await sleep(200);
  check(await p.eval(`document.getElementById('tbPop').hidden && document.activeElement === document.getElementById('tbInfo')`), 'Esc closes it and focus returns to (i)');
  await p.eval(`document.getElementById('tbInfo').click(); 0`); await sleep(200);
  await click(p, 1000, 120); await p.eval('map.closePopup(); 0');
  check(await p.eval(`document.getElementById('tbPop').hidden`), 'a click outside closes it');
  if (SHOTS) {
    await p.eval(`document.querySelector('[data-clear]').click(); 0`); await sleep(300);
    for (const f of ['drift-paths.geojson', 'debris.geojson', 'arc7.geojson']) await on(p, f);
    await p.eval(`map.setView([-22, 75], 4, { animate: false }); 0`); await sleep(2500);
    await setT(p, await p.eval(`timeStopOfDay('2015-12-27')`)); await p.eval(`document.getElementById('tbInfo').click(); 0`); await sleep(1200);
    await p.eval(`setTheme('light'); 0`); await sleep(300); await shot(p, 'desktop-drift-light');
    await p.eval(`setTheme('dark'); 0`); await sleep(300); await shot(p, 'desktop-drift-dark'); await p.eval(`setTheme('light'); document.getElementById('tbInfo').click(); 0`);
  }
  if (SHOTS) {
    await p.eval(`document.querySelector('[data-clear]').click(); 0`); await sleep(300);
    for (const f of ['aerial-2014-traced.geojson', 'sightings-2014.geojson', 'arc7.geojson', 'drift-paths.geojson', 'ships-2014.geojson', 'flight-path.geojson']) await on(p, f);
    await setT(p, await stopOf(p, '2014-03-23T23:00:00Z')); await sleep(2500);
  } else await p.eval(`document.getElementById('tbAll').click(); 0`);

  console.log('measuring tool');
  await p.eval(`map.closePopup(); map.setView([-35, 95], 6, { animate: false }); 0`); await sleep(1200);
  await p.eval(`document.getElementById('measure').click(); 0`); await sleep(200);
  check(await p.eval(`!document.getElementById('mcard').hidden && document.getElementById('measure').getAttribute('aria-pressed') === 'true' && document.getElementById('map').classList.contains('measuring')`), 'ruler opens the measuring card');
  const A = [-31, 97], B = [-39, 97];
  const [ax, ay] = await screenXY(p, A), [bx, by] = await screenXY(p, B);
  await click(p, ax, ay); await click(p, bx, by);
  const pts = await p.eval(`meas.pts.map(q => [q.lat, q.lng])`);
  const exp = hav(A, B), got = +(await p.eval(`document.getElementById('mTotal').dataset.km`)), viaPts = hav(pts[0], pts[1]);
  check(pts.length === 2 && Math.abs(got - viaPts) < 0.01, `two clicks: ${got.toFixed(1)} km, the great-circle distance between the clicked points`);
  check(Math.abs(got - exp) / exp < 0.004, `matches the known distance ${exp.toFixed(1)} km within 0.4% (pixel rounding)`, got);
  const txt = await p.eval(`document.getElementById('mTotal').textContent`), nm = +(txt.match(/([\d,.]+) NM/) || [0, '0'])[1].replace(/,/g, '');
  check(Math.abs(nm - got / 1.852) < 0.1 && /km/.test(txt), `total in km and NM: ${txt}`);
  check(await p.eval(`document.querySelectorAll('#mSegs li').length`) === 1, 'one segment listed');
  // a click right on a dot adds a point: no popup, no magnet
  await on(p, 'sightings-2014.geojson'); await sleep(2500);
  const dot = await p.eval(`(() => { let d = null; const b = map.getBounds().pad(-.15); map.eachLayer(l => { if (!d && l instanceof L.CircleMarker && l.getPopup && l.getPopup() && b.contains(l.getLatLng())) d = l.getLatLng(); }); return d && [d.lat, d.lng]; })()`);
  if (!dot) bad('no sighting dot in view to test with');
  else {
    const [dx, dy] = await screenXY(p, dot); await click(p, dx + 3, dy + 2);
    check(await p.eval(`!document.querySelector('.leaflet-popup') && meas.pts.length === 3 && !document.getElementById('map').classList.contains('neardot')`), 'click on a dot while measuring: a point, no popup, no magnet');
    check(await p.eval(`document.querySelectorAll('#mSegs li').length`) === 2, 'two segments listed');
    if (SHOTS) { await p.eval(`setTheme('light'); 0`); await sleep(400); await shot(p, 'desktop-light'); await p.eval(`setTheme('dark'); 0`); await sleep(400); await shot(p, 'desktop-dark'); await p.eval(`setTheme('light'); 0`); }
    await p.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await p.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await sleep(250);
    check(await p.eval(`!!meas && meas.done && !document.getElementById('map').classList.contains('measuring') && !document.getElementById('mcard').hidden`), 'Esc ends measuring, the result stays');
    await click(p, dx + 3, dy + 2); await sleep(300);
    check(await p.eval(`!!document.querySelector('.leaflet-popup') && meas.pts.length === 3`), 'after Esc a click on the dot opens its popup again');
    await p.eval(`map.closePopup(); document.getElementById('mX').click(); 0`); await sleep(200);
    check(await p.eval(`meas === null && document.getElementById('mcard').hidden && document.getElementById('measure').getAttribute('aria-pressed') === 'false'`), '× removes the line and closes the card');
  }

  console.log('updates and glossary dialogs');
  const C = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'web', 'changelog.json'), 'utf8')), E = C.entries;
  await p.eval(`document.getElementById('aboutBtn').click(); 0`); await sleep(300);
  check(await p.eval('document.querySelectorAll("#news ol li").length') === Math.min(3, E.length), 'About shows the latest 3 updates');
  check(await p.eval('document.querySelector("#news li .newstitle").textContent') === E[0].title, 'newest update first, its title');
  check(/\d{1,2} [A-Z][a-z]+ \d{4}/.test(await p.eval('document.querySelector("#news time").textContent')), 'dates in plain words');
  await p.eval('document.querySelector("#news [data-upd]").click(); 0'); await sleep(300);
  check(await p.eval('document.getElementById("updDlg").open'), '"See all updates" opens the Updates dialog');
  check(await p.eval('document.querySelectorAll("#updBody .upditem").length') === E.length, 'the dialog lists every entry');
  check(await p.eval('getComputedStyle(document.getElementById("updDlg"), "::backdrop").backdropFilter') !== 'none', 'the map is blurred behind it');
  await p.eval('document.querySelector(".updchips [data-uf=analysis]").click(); 0'); await sleep(200);
  check(await p.eval('document.querySelectorAll("#updBody .upditem").length') === E.filter(x => x.type === 'analysis').length, 'the Analyses chip filters the list');
  check(await p.eval('!!document.querySelector("#updBody a[href=\'https://github.com/lilani-dk/mh370-open-search-map/commits/main\']")'), 'link to the full history on GitHub');
  await p.eval('document.querySelector(".updchips [data-uf=\'\']").click(); 0'); await sleep(200);
  const si = E.findIndex(x => x.layers.includes('ss'));
  await p.eval('document.querySelector(".updshow[data-i=\'' + si + '\']").click(); 0'); await sleep(1500);
  check(await p.eval('!document.getElementById("updDlg").open && active.has("sea-state-2014.geojson")'), '"Show on map" closes the dialog and switches its layers on');
  await p.eval('setLayer(byFile["sea-state-2014.geojson"], false); document.getElementById("updBtn").click(); 0'); await sleep(300);
  check(await p.eval('document.getElementById("updDlg").open && document.querySelector("#updBtn .dot").hidden'), 'the toolbar button opens it; no unread dot after');
  await p.eval('document.getElementById("updX").click(); document.querySelector("[data-gloss]").click(); 0'); await sleep(300);
  check(await p.eval('document.getElementById("glossDlg").open && document.querySelectorAll("#glossList dt").length >= 15'), '"Open the glossary" opens its own dialog with every term');
  await p.eval('const q = document.getElementById("glossQ"); q.value = "sonar"; q.dispatchEvent(new Event("input")); 0'); await sleep(200);
  const glossShown = await p.eval('[...document.querySelectorAll("#glossList dt")].filter(d => !d.hidden).length'), allTerms = await p.eval('document.querySelectorAll("#glossList dt").length');
  check(glossShown > 0 && glossShown < allTerms, 'the glossary search narrows the list (' + glossShown + ' of ' + allTerms + ')');
  await p.eval('document.getElementById("glossX").click(); 0'); await sleep(200);
  // small text check: nothing under 12 px in the new controls
  const tiny = await p.eval(`[...document.querySelectorAll('#tbar *, #mcard *, #news *, #updDlg *, #glossDlg *')].filter(e => e.offsetParent && e.childNodes.length && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12).map(e => e.className || e.tagName)`);
  check(!tiny.length, 'no text under 12 px in the new controls', JSON.stringify(tiny));
  if (SHOTS) { await shot(p, 'desktop-about-light'); await p.eval(`setTheme('dark'); 0`); await sleep(300); await shot(p, 'desktop-about-dark'); }
  const errs = await p.eval('__errs'); check(!errs.length, 'no script errors', JSON.stringify(errs));
  await p.close();

  console.log('phone width (390 px)');
  const m = await page(390, 844);
  check(await m.eval(`document.getElementById('panel').classList.contains('closed')`), 'panel starts closed');
  const box = await m.eval(`(() => { const r = document.getElementById('tbar').getBoundingClientRect(), c = document.querySelector('.ctl').getBoundingClientRect(); return [r.left, r.right, r.top, c.left]; })()`);
  check(box[0] >= 16 && box[1] <= box[3] - 4, 'time pill fits beside the map buttons', JSON.stringify(box));
  await m.eval(`document.getElementById('tbToggle').click(); 0`); await sleep(200);
  const ob = await m.eval(`(() => { const r = document.getElementById('tbar').getBoundingClientRect(), c = document.querySelector('.ctl').getBoundingClientRect(); return [r.left, r.right, c.left, document.documentElement.scrollWidth]; })()`);
  check(ob[1] <= ob[2] && ob[3] <= 390, 'open time bar fits, no sideways scroll', JSON.stringify(ob));
  for (const f of ['aerial-2014-traced.geojson', 'sightings-2014.geojson', 'arc7.geojson', 'ships-2014.geojson']) await on(m, f);
  await m.eval(`map.setView([-36, 95], 4, { animate: false }); 0`); await sleep(2500);
  await on(m, 'drift-paths.geojson'); await on(m, 'debris.geojson'); await sleep(2500);
  await setT(m, await m.eval(`timeStopOfDay('2015-12-27')`)); await m.eval(`document.getElementById('tbInfo').click(); 0`); await sleep(1000);
  const pb = await m.eval(`(() => { const r = document.getElementById('tbPop').getBoundingClientRect(); return [r.left, r.right, r.top, r.bottom, innerHeight]; })()`);
  check(!await m.eval(`document.getElementById('tbPop').hidden`) && pb[0] >= 16 && pb[1] <= 374 && pb[3] < pb[4], 'info popover fits on a phone', JSON.stringify(pb));
  await m.eval(`setTheme('light'); 0`); await sleep(300); await shot(m, 'phone-drift-light'); await m.eval(`setTheme('dark'); 0`); await sleep(300); await shot(m, 'phone-drift-dark');
  await m.eval(`setTheme('auto'); document.getElementById('tbInfo').click(); 0`); await on(m, 'drift-paths.geojson', false); await on(m, 'debris.geojson', false); await sleep(500);
  await setT(m, await stopOf(m, '2014-03-23T23:00:00Z'));
  await m.eval(`document.getElementById('measure').click(); 0`); await sleep(200);
  for (const ll of [[-30, 92], [-38, 98], [-42, 90]]) { const [x, y] = await screenXY(m, ll); await click(m, x, y); }
  const mb = await m.eval(`(() => { const r = document.getElementById('mcard').getBoundingClientRect(); return [r.left, r.right, r.bottom, innerHeight]; })()`);
  check(mb[0] >= 16 && mb[1] <= 374 && mb[2] < mb[3], 'measuring card fits on a phone', JSON.stringify(mb));
  check(await m.eval(`meas.pts.length`) === 3, 'taps add points on a phone');
  await m.eval(`setTheme('light'); 0`); await sleep(400); await shot(m, 'phone-light'); await m.eval(`setTheme('dark'); 0`); await sleep(400); await shot(m, 'phone-dark');
  await m.eval(`document.getElementById('mX').click(); document.getElementById('openPanel').click(); document.getElementById('aboutBtn').click(); 0`); await sleep(500);
  await m.eval(`document.getElementById('news').scrollIntoView(); 0`); await sleep(300);
  await shot(m, 'phone-about-dark'); await m.eval(`setTheme('light'); 0`); await sleep(300); await shot(m, 'phone-about-light');
  const merrs = await m.eval('__errs'); check(!merrs.length, 'no script errors (phone)', JSON.stringify(merrs));
  await m.close();
  }

  // ---------------- tour, glossary, share links, embed, data download, contact, default view (owner 2026-12-01)
  const fresh = async (q, width = 1400, height = 900) => {   // a first visit: no saved choices, no hash
    const x = await open({ width, height, args: GL });
    await x.send('Page.addScriptToEvaluateOnNewDocument', { source: "window.__errs = []; addEventListener('error', e => __errs.push(String(e.message)));" });
    await x.goto(BASE); await sleep(800);
    await x.eval(`localStorage.clear(); history.replaceState(null, '', location.pathname); location.reload(); 0`); await sleep(4500);
    return x;
  };
  const inView = (x, ll, padL = 0, padB = 0) => x.eval(`(() => { const c = map.latLngToContainerPoint(${JSON.stringify(ll)}), s = map.getSize(); return c.x >= ${padL} && c.x <= s.x && c.y >= 0 && c.y <= s.y - ${padB}; })()`);
  const KL = [2.75, 101.71], ARC39 = [-39.0, 87.8], IGARI = [6.94, 103.58];

  if (process.env.ONLY !== 'globe') {
  console.log('default view');
  const d = await fresh();
  check(await inView(d, KL, 392) && await inView(d, ARC39, 392), 'first visit: Kuala Lumpur and the 7th arc end at 39°S in view, clear of the panel');
  check(await d.eval(`!document.getElementById('tourAsk').hidden`), 'first visit: the tour is offered (small card)');
  check(await d.eval(`/^#[\\d.]+\\/-?[\\d.]+\\/-?[\\d.]+\\/l=[\\w.]+\\/b=relief$/.test(location.hash)`), 'the address bar holds view, layers and background', await d.eval('location.hash'));
  await d.eval(`map.setView([-35, 92], 7, { animate: false }); document.querySelector('.vchip[data-v="Overview"]').click(); 0`); await sleep(1500);
  check(await inView(d, KL, 392) && await inView(d, ARC39, 392), 'the "Overview" quick view goes back to the same view');
  if (SHOTS) { await d.eval(`setTheme('light'); 0`); await sleep(1500); await shot(d, 'default-desktop-light'); }
  // the time bar stays where it is when the panel is closed (owner 2026-12-01: no jump), collapsed and opened
  const tbox = () => d.eval(`JSON.stringify((r => [r.left, r.top, r.width, r.height].map(Math.round))(document.getElementById('tbar').getBoundingClientRect()))`);
  for (const opened of [false, true]) {
    if (opened) { await d.eval(`document.getElementById('tbToggle').click(); 0`); await sleep(300); }
    const a = await tbox(); await d.eval(`openP(false); 0`); await sleep(400); const b = await tbox(); await d.eval(`openP(true); 0`); await sleep(400);
    check(a === b, `time bar ${opened ? 'opened' : 'collapsed'}: same place with the panel open and closed ${a}`, b);
  }
  await d.eval(`document.getElementById('tbToggle').click(); 0`); await sleep(200);

  console.log('guided tour');
  await d.eval(`document.getElementById('tourNo').click(); 0`); await sleep(200);
  check(await d.eval(`document.getElementById('tourAsk').hidden && localStorage.getItem('mh370map.tour') === 'seen'`), '"No thanks" hides the offer and remembers it');
  await d.eval(`setLayer(byFile['debris.geojson'], true); map.setView([-30, 70], 5, { animate: false }); document.querySelector('.tabs [data-tab=style]').click(); 0`); await sleep(1500);
  const pre = await d.eval(`JSON.stringify({ a: [...active.keys()].sort(), c: [map.getCenter().lat.toFixed(3), map.getCenter().lng.toFixed(3)], z: map.getZoom(), tab: document.querySelector('.tabs [aria-selected=true]').dataset.tab })`);
  await d.eval(`document.querySelector('[data-pane=layers] [data-tour]').click(); 0`); await sleep(1500);
  check(await d.eval(`!document.getElementById('tour').hidden && document.activeElement === document.getElementById('tourT') && document.getElementById('tourN').textContent === 'Step 1 of 8'`), '"Start here" opens step 1 of 8, focus on its title');
  check(await d.eval(`[...active.keys()].join() === 'flight-path.geojson'`) && await inView(d, IGARI) && await inView(d, KL), 'step 1: the flight only, Kuala Lumpur and IGARI in view');
  if (SHOTS) await shot(d, 'tour-step1-light');
  await d.eval(`document.getElementById('tourNext').click(); document.getElementById('tourNext').click(); 0`); await sleep(1500);
  check(await d.eval(`active.has('handshake-arcs.geojson') && active.has('arc7.geojson') && document.getElementById('tourN').textContent === 'Step 3 of 8'`) && await inView(d, ARC39), 'step 3: the arcs and the 7th arc, all in view');
  await d.eval(`document.querySelector('#tourDots [data-i="5"]').click(); 0`); await sleep(1500);
  check(await d.eval(`document.querySelector('.tabs [aria-selected=true]').dataset.tab === 'evidence' && !document.getElementById('panel').classList.contains('closed') && document.querySelector('#tourDots [aria-current=step]').dataset.i === '5'`), 'a step dot jumps to step 6: the Evidence tab opens');
  if (SHOTS) { await d.eval(`setTheme('dark'); 0`); await sleep(400); await shot(d, 'tour-step6-dark'); await d.eval(`setTheme('light'); 0`); }
  await d.eval(`document.querySelector('#tourDots [data-i="3"]').click(); 0`); await sleep(1200);
  const s4 = await d.eval(`[...active.keys()].sort().join()`);
  check(s4 === ['arc7.geojson', 'atsb-2014-2017-all-coverage.geojson', 'oi-2018-coverage-traced.geojson', 'oi-2025-zone.geojson'].join(), 'step 4: the three searches', s4);
  for (let i = 0; i < 5; i++) { await d.eval(`document.getElementById('tourNext').click(); 0`); await sleep(150); }   // step 4 to 8, then Done
  await sleep(1500);
  const post = await d.eval(`JSON.stringify({ a: [...active.keys()].sort(), c: [map.getCenter().lat.toFixed(3), map.getCenter().lng.toFixed(3)], z: map.getZoom(), tab: document.querySelector('.tabs [aria-selected=true]').dataset.tab })`);
  check(await d.eval(`document.getElementById('tour').hidden`) && post === pre, 'Done: the layers, view and tab from before the tour are back', post);
  check(await d.eval(`document.activeElement === document.getElementById('map')`), 'focus goes to the map when "Start here" is no longer shown (the Map style tab is back)');
  await d.eval(`document.querySelector('.tabs [data-tab=layers]').click(); document.querySelector('[data-pane=layers] [data-tour]').click(); 0`); await sleep(800);
  await d.eval(`document.getElementById('tourX').click(); 0`); await sleep(600);
  check(await d.eval(`document.activeElement.matches('[data-pane=layers] [data-tour]')`), 'closing returns focus to "Start here"');
  await d.eval(`document.querySelector('[data-pane=layers] [data-tour]').click(); 0`); await sleep(800);
  for (const t of ['rawKeyDown', 'keyUp']) await d.send('Input.dispatchKeyEvent', { type: t, key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await sleep(800);
  check(await d.eval(`document.getElementById('tour').hidden && JSON.stringify([...active.keys()].sort()) === ${JSON.stringify(JSON.stringify(JSON.parse(pre).a))}`), 'Esc closes the tour and restores the layers');
  check(!JSON.parse(await d.eval(`JSON.stringify(Object.keys(JSON.parse(localStorage.getItem('mh370map.layers') || '{}')))`)).some(f => /flight-paths|oi-2025-zone|residual/.test(f)), 'the tour saves none of its layers');

  console.log('glossary');
  const g1 = await d.eval(`(() => { const r = [...document.querySelectorAll('.lrow')].find(x => /handshake/.test(x.querySelector('.sub')?.textContent || '')); const q = r && r.querySelectorAll('.gq[data-g=handshake]'); return q ? q.length : -1; })()`);
  check(g1 === 1, 'a layer note gets one "?" after "handshake"');
  const hsOn = await d.eval(`active.has('handshake-arcs.geojson')`);
  await d.eval(`document.querySelector('.tabs [data-tab=layers]').click(); document.querySelector('.lrow .gq[data-g=handshake]').scrollIntoView({ block: 'center' }); 0`); await sleep(400);
  await d.eval(`(b => { b.focus(); b.click(); })(document.querySelector('.lrow .gq[data-g=handshake]')); 0`); await sleep(300);
  check(await d.eval(`!document.getElementById('gpop').hidden && document.getElementById('gpopT').textContent === 'Handshake' && active.has('handshake-arcs.geojson') === ${hsOn}`), '"?" opens the explanation in our popover, without switching the layer');
  for (const t of ['rawKeyDown', 'keyUp']) await d.send('Input.dispatchKeyEvent', { type: t, key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await sleep(200);
  check(await d.eval(`document.getElementById('gpop').hidden && document.activeElement.matches('.gq[data-g=handshake]')`), 'Esc closes it, focus back on "?"');
  await on(d, 'sonar-contacts-2014-17.geojson'); await sleep(2500);
  await d.eval(`(() => { let s; active.get('sonar-contacts-2014-17.geojson').shown.eachLayer(l => { s = s || l; }); map.setView(s.getLatLng(), 8, { animate: false }); })(); 0`); await sleep(2500);
  await d.eval(`(() => { let s; active.get('sonar-contacts-2014-17.geojson').shown.eachLayer(l => { s = s || l; }); s.openPopup(); })(); 0`); await sleep(800);
  const pq = JSON.parse(await d.eval(`JSON.stringify([...document.querySelectorAll('.leaflet-popup .gq')].map(b => b.dataset.g))`));
  check(pq.includes('contact') && new Set(pq).size === pq.length, `a popup gets "?" after known terms, once each (${pq.join(', ')})`);
  await d.eval(`document.querySelector('.leaflet-popup .gq[data-g=contact]').click(); 0`); await sleep(300);
  check(await d.eval(`!document.getElementById('gpop').hidden && /618 Class 3/.test(document.getElementById('gpopX').textContent)`), 'the popup "?" explains the contact classes');
  if (SHOTS) { await shot(d, 'glossary-popup-light'); await d.eval(`setTheme('dark'); 0`); await sleep(300); await shot(d, 'glossary-popup-dark'); await d.eval(`setTheme('light'); 0`); }
  await click(d, 1000, 850); await d.eval(`map.closePopup(); 0`);
  check(await d.eval(`document.getElementById('gpop').hidden`), 'a click outside closes it');
  await d.eval(`document.getElementById('aboutBtn').click(); 0`); await sleep(200);
  check(await d.eval(`document.querySelectorAll('#glossList dt').length`) >= 15, 'the glossary dialog lists every term');

  console.log('contact and data download');
  check(await d.eval(`document.getElementById('discordLink').getAttribute('href') === 'https://discord.gg/q5pMdAAwxy' && !document.querySelector('a[href^="mailto:"]')`), 'About: contact is the Discord server, no email');
  const dl = await d.eval(`fetch(document.getElementById('dlAll').getAttribute('href'), { method: 'HEAD' }).then(r => r.status + ' ' + r.headers.get('content-length'))`);
  check(/^200/.test(dl) && /MB/.test(await d.eval(`document.getElementById('dlAll').textContent`)), `"Download all data (ZIP)" link works (${await d.eval(`document.getElementById('dlAll').textContent`)})`);
  {
    const zf = path.join(__dirname, '..', 'web', 'mh370-open-search-map-data.zip'), z = fs.readFileSync(zf), meta = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'web', 'data-bundle.json'), 'utf8'));
    const e = z.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06])), n = z.readUInt16LE(e + 10); let o = z.readUInt32LE(e + 16); const names = [];
    for (let i = 0; i < n; i++) { const nl = z.readUInt16LE(o + 28), xl = z.readUInt16LE(o + 30), cl = z.readUInt16LE(o + 32); names.push(z.toString('utf8', o + 46, o + 46 + nl)); o += 46 + nl + xl + cl; }
    const geo = fs.readdirSync(path.join(__dirname, '..', 'layers')).filter(f => f.endsWith('.geojson'));
    check(z.length < 25 * 1048576 && n === meta.files && geo.every(f => names.includes('mh370-open-search-map-data/layers/' + f)) && ['SOURCES.md', 'LICENSE-DATA.md', 'sources/drift.md'].every(f => names.includes('mh370-open-search-map-data/' + f)),
      `ZIP: ${n} files (${(z.length / 1048576).toFixed(1)} MB), every layer, SOURCES.md, LICENSE-DATA.md and the method notes`);
  }

  console.log('share links');
  await d.eval(`document.querySelector('[data-clear]').click(); setLayer(byFile['debris.geojson'], true); setLayer(byFile['sightings-2014.geojson'], true); document.querySelector('.base[data-id=ocean]').click(); map.setView([-25, 70], 4, { animate: false }); 0`); await sleep(1500);
  const link = await d.eval(`location.href.split('#')[0] + hashNow()`);
  check(/\/l=db\.si\/b=ocean$/.test(link) && (await d.eval('location.href')) === link, `share link holds the layers and background: ${link.split('#')[1]}`);
  // someone else opens it, with other saved choices
  const o2 = await open({ width: 1400, height: 900 });
  await o2.goto(BASE); await sleep(600);
  await o2.eval(`localStorage.setItem('mh370map.layers', JSON.stringify({ 'arc7.geojson': true, 'glide-band.geojson': true })); localStorage.setItem('mh370map.base', 'dark'); 0`);
  await o2.goto('about:blank'); await o2.goto(link); await sleep(4500);
  check(await o2.eval(`[...active.keys()].sort().join() === 'debris.geojson,sightings-2014.geojson' && baseId === 'ocean' && map.getZoom() === 4`), 'opening it turns on exactly its layers and background, over saved choices');
  check(await o2.eval(`localStorage.getItem('mh370map.base') === 'dark' && document.getElementById('tourAsk').hidden`), 'the visit does not overwrite saved choices; no tour offer on a shared link');
  await o2.goto('about:blank'); await o2.goto(BASE + '#6/-34.500/92.000'); await sleep(4500);
  check(await o2.eval(`active.has('glide-band.geojson') && active.has('arc7.geojson') && baseId === 'dark' && map.getZoom() === 6`), 'an old #zoom/lat/lon link still works (saved layers, its view)');
  await o2.close();

  console.log('embed');
  await d.eval(`document.getElementById('embed').click(); 0`); await sleep(300);
  const code = await d.eval(`document.getElementById('eCode').value`);
  check(!await d.eval(`document.getElementById('ecard').hidden`) && /^<iframe src="http:\/\/localhost:8131\/\?embed#4\/.*\/l=db\.si\/b=ocean" /.test(code), 'Embed gives an <iframe> of this view and its layers', code);
  if (SHOTS) await shot(d, 'embed-card-light');
  for (const t of ['rawKeyDown', 'keyUp']) await d.send('Input.dispatchKeyEvent', { type: t, key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await sleep(200);
  check(await d.eval(`document.getElementById('ecard').hidden`), 'Esc closes the embed card');
  const derrs = await d.eval('__errs'); check(!derrs.length, 'no script errors', JSON.stringify(derrs));
  await d.close();
  const em = await open({ width: 640, height: 480 });
  await em.send('Page.addScriptToEvaluateOnNewDocument', { source: "window.__errs = []; addEventListener('error', e => __errs.push(String(e.message)));" });
  await em.goto(code.match(/src="([^"]+)"/)[1]); await sleep(4500);
  check(await em.eval(`getComputedStyle(document.getElementById('panel')).display === 'none' && getComputedStyle(document.getElementById('openPanel')).display === 'none' && getComputedStyle(document.getElementById('tbar')).display === 'none'`), 'embed: no panel, no time bar');
  check(await em.eval(`[...active.keys()].sort().join() === 'debris.geojson,sightings-2014.geojson' && baseId === 'ocean'`), 'embed: the link\'s layers and background');
  check(await em.eval(`(a => getComputedStyle(a).display !== 'none' && /\\/l=db\\.si\\/b=ocean$/.test(a.href) && !/embed/.test(a.href) && a.target === '_blank')(document.getElementById('fullLink'))`), 'embed: "Open the full map" link to the same view');
  check(await em.eval(`getComputedStyle(document.querySelector('.leaflet-control-attribution')).display !== 'none'`), 'embed: attribution shown');
  check(await em.eval(`localStorage.length === 0 && document.getElementById('tourAsk').hidden`), 'embed: saves nothing, no tour offer');
  const eerrs = await em.eval('__errs'); check(!eerrs.length, 'no script errors (embed)', JSON.stringify(eerrs));
  if (SHOTS) { await em.eval(`setTheme('light'); 0`); await sleep(300); await shot(em, 'embed-light'); await em.eval(`setTheme('dark'); 0`); await sleep(300); await shot(em, 'embed-dark'); }
  await em.close();

  console.log('phone (390 px): default view, tour, glossary');
  const ph = await fresh(undefined, 390, 844);
  check(await inView(ph, KL, 0, 90) && await inView(ph, ARC39, 0, 90), 'phone first visit: Kuala Lumpur and the 7th arc end in view, above the bottom bar');
  const ak = await ph.eval(`(() => { const r = document.getElementById('tourAsk').getBoundingClientRect(), c = document.querySelector('.ctl').getBoundingClientRect(); return [r.left, r.right, c.left, !document.getElementById('tourAsk').hidden]; })()`);
  check(ak[3] && ak[0] >= 16 && ak[1] <= ak[2], 'phone: the tour offer fits beside the map buttons', JSON.stringify(ak));
  if (SHOTS) { await ph.eval(`setTheme('light'); 0`); await sleep(1000); await shot(ph, 'default-phone-light'); }
  await ph.eval(`document.getElementById('tourGo').click(); 0`); await sleep(1500);
  await ph.eval(`document.getElementById('tourNext').click(); document.getElementById('tourNext').click(); 0`); await sleep(1500);
  const tb = await ph.eval(`(() => { const r = document.getElementById('tour').getBoundingClientRect(); return [r.left, r.right, r.bottom, innerHeight, document.documentElement.scrollWidth]; })()`);
  check(tb[0] >= 16 && tb[1] <= 374 && tb[2] < tb[3] * .6 && tb[4] <= 390, 'phone: the tour card fits at the top', JSON.stringify(tb));
  check(await inView(ph, ARC39, 0, 90), 'phone: step 3 shows the 7th arc end');
  if (SHOTS) { await shot(ph, 'tour-phone-light'); await ph.eval(`setTheme('dark'); 0`); await sleep(400); await shot(ph, 'tour-phone-dark'); }
  await ph.eval(`document.getElementById('tourX').click(); document.getElementById('openPanel').click(); document.getElementById('aboutBtn').click(); 0`); await sleep(600);
  await ph.eval(`document.querySelector('.about [data-gloss]').scrollIntoView({ block: 'start' }); 0`); await sleep(300);
  if (SHOTS) { await shot(ph, 'about-glossary-phone-dark'); await ph.eval(`setTheme('light'); 0`); await sleep(300); await shot(ph, 'about-glossary-phone-light'); }
  await ph.eval(`document.querySelector('.contact').scrollIntoView({ block: 'center' }); 0`); await sleep(300);
  if (SHOTS) await shot(ph, 'about-contact-phone-light');
  const tiny2 = await ph.eval(`[...document.querySelectorAll('#tour *, #tourAsk *, #gpop *, .gloss *, .contact *, .tourbtn *, #ecard *, .dlnote')].filter(e => e.offsetParent && e.childNodes.length && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12).map(e => e.className || e.tagName)`);
  check(!tiny2.length, 'no text under 12 px in the new parts', JSON.stringify(tiny2));
  const perrs = await ph.eval('__errs'); check(!perrs.length, 'no script errors (phone)', JSON.stringify(perrs));
  await ph.close();
  }

  // ---------------- Globe view (CesiumJS, owner 2026-12-01): opens lazily, draws the layers that are on, popups, switching
  // back, links with /g=1, embed, phone. Headless Chrome draws WebGL in software (SwiftShader), so it is slow but real.
  const gshot = async (x, name) => { if (!SHOTS) return; const { data } = await x.send('Page.captureScreenshot', { format: 'png' });
    const f = path.join(SHOTS, `globe-${name}.png`); fs.writeFileSync(f, Buffer.from(data, 'base64')); console.log('  shot', f); };
  const gready = async (x, ms = 60000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await x.eval(`window.G && MODE === 'globe' && G.stats().ready`)) return true; await sleep(250); } return false; };
  const gstats = x => x.eval(`JSON.stringify(G.stats())`).then(JSON.parse);
  const near = (a, b, t) => Math.abs(a - b) <= t;
  console.log('globe');
  const g = await fresh();
  await g.eval(`document.getElementById('tourNo').click(); setTheme('light'); 0`);
  check(await g.eval(`!window.Cesium && !window.G && !document.querySelector('script[src*="cesium"]')`), 'flat map by default: CesiumJS is not loaded');
  const flat0 = JSON.parse(await g.eval(`JSON.stringify({ c: map.getCenter(), z: map.getZoom(), a: [...active.keys()].sort() })`));
  await g.eval(`document.getElementById('globeBtn').click(); 0`);
  check(await gready(g), 'Globe opens and draws (all layer data sources ready)');
  check(await g.eval(`MODE === 'globe' && document.body.classList.contains('globe') && getComputedStyle(document.getElementById('globe')).display === 'block' && !!document.querySelector('#globe canvas')`), 'the globe canvas replaces the flat map');
  check(await g.eval(`(s => !!s && s.integrity.startsWith('sha384-') && /cesium@1\\.147\\.0/.test(s.src))(document.querySelector('script[src*="Cesium.js"]'))`), 'CesiumJS from a pinned CDN version with an SRI hash');
  let gs = await gstats(g);
  console.log('  entities per layer:', JSON.stringify(gs.layers));
  check(JSON.stringify(Object.keys(gs.layers).sort()) === JSON.stringify(flat0.a) && Object.values(gs.layers).every(n => n > 0), `the default layers are drawn (${flat0.a.length} layers, ${Object.values(gs.layers).reduce((a, b) => a + b, 0)} entities)`);
  check(gs.layers['arc7.geojson'] >= 34 && gs.layers['arc7.geojson'] <= 38 && gs.layers['flight-path.geojson'] >= 10 && gs.layers['oi-ship-live.geojson'] >= 1, 'entity counts: 3 arcs (+ the satellite: its track, dot, line down in 28 pieces, icon and 4 lines to the arc), the flight path with its event dots, the ship');
  const gv0 = JSON.parse(await g.eval(`JSON.stringify(G.view())`));
  check(near(gv0.center.lat, flat0.c.lat, .02) && near(gv0.center.lng, flat0.c.lng, .02) && near(gv0.zoom, flat0.z, .05), `switching keeps the view (centre ${gv0.center.lat.toFixed(2)}, ${gv0.center.lng.toFixed(2)}, zoom ${gv0.zoom.toFixed(2)})`);
  check(await g.eval(`/\\/b=relief\\/g=1$/.test(location.hash) && document.getElementById('globeBtn').getAttribute('aria-pressed') === 'true' && document.querySelector('#viewMode [data-v=globe]').getAttribute('aria-pressed') === 'true'`), 'the link records the mode (/g=1); the buttons show Globe', await g.eval('location.hash'));
  check(await g.eval(`getComputedStyle(document.getElementById('tbar')).display === 'none' && document.getElementById('measure').offsetParent === null && getComputedStyle(document.getElementById('gbar')).display !== 'none'`), 'time slider and ruler hidden (flat map only); the globe bar shows');
  await g.eval(`document.getElementById('gbToggle').click(); 0`); await sleep(300);
  check(await g.eval(`/Flat map only/.test(document.getElementById('gbBody').textContent) && /15 times deeper/.test(document.getElementById('gbWhy').textContent)`), 'the globe bar says what is flat-map only and that depth is exaggerated ×15');
  if (SHOTS) { await sleep(2500); await gshot(g, 'desktop-default-light'); }
  // the search area's seabed in 3D: tilted, the sonar coverage and contacts on the seabed
  await g.eval(`document.getElementById('gbToggle').click(); setLayer(byFile['sonar-contacts-2014-17.geojson'], true); setLayer(byFile['steep-patches.geojson'], true); G.look(-35.6, 92.6, 7.5, -38, 25); 0`);
  await gready(g); await sleep(9000);
  gs = await gstats(g);
  const hgt = await g.eval(`(() => { const C = Cesium, h = G.widget.scene.globe.getHeight(C.Cartographic.fromDegrees(92.6, -35.6)); return h == null ? null : Math.round(h); })()`);
  check(gs.terrainTiles > 20 && hgt != null && hgt < -1500, `the seabed is 3D: ${gs.terrainTiles} terrain tiles; at 35.6°S 92.6°E the surface is drawn at ${hgt} m (${Math.round(hgt / 15)} m depth ×15)`);
  check(await g.eval(`G.view().pitch > -45 && G.view().pitch < -30 && document.getElementById('tilt').getAttribute('aria-pressed') === 'true'`), 'tilted view (the tilt button shows it)');
  if (SHOTS) { await gshot(g, 'seabed-3d-light'); await g.eval(`setTheme('dark'); 0`); await sleep(400); await gshot(g, 'seabed-3d-dark'); await g.eval(`setTheme('light'); 0`); }
  await g.eval(`(r => { r.value = 1; r.dispatchEvent(new Event('input', { bubbles: true })); })(document.getElementById('gbExag')); 0`); await sleep(300);
  check(await g.eval(`G.stats().exaggeration === 1 && /true scale/.test(document.getElementById('gbLabel').textContent)`), 'exaggeration ×1 gives the true scale, and the label says so');
  if (SHOTS) { await sleep(2500); await gshot(g, 'seabed-true-scale-light'); }
  await g.eval(`(r => { r.value = 15; r.dispatchEvent(new Event('input', { bubbles: true })); })(document.getElementById('gbExag')); 0`); await sleep(4000);
  // a popup on a point (a 2014-17 contact on the seabed), by a real click, once the terrain under it has finished loading
  // (finer terrain tiles move a seabed dot on the screen)
  for (let i = 0; i < 80 && !await g.eval('G.widget.scene.globe.tilesLoaded'); i++) await sleep(250);
  await sleep(1000);
  const cw = await g.eval(`(() => { const ds = G.widget.dataSources; for (let i = 0; i < ds.length; i++) { const d = ds.get(i); if (!d.show || !/contacts/.test(d.name)) continue;
    for (const e of d.entities.values) { const w = G.winOf(e); if (w && w.x > 460 && w.x < 1300 && w.y > 120 && w.y < 780) return [w.x, w.y, e._p.what]; } } return null; })()`);
  if (!cw) bad('no contact dot in view to click');
  else {
    await click(g, cw[0] + 3, cw[1] - 2); await sleep(800);
    check(await g.eval(`!document.getElementById('gpp').hidden && document.querySelector('#gpp h4').textContent.startsWith(${JSON.stringify(cw[2].slice(0, 20))}) && !!document.querySelector('#gpp .pp dl dd') && !!document.querySelector('#gpp a.dl[href^="layers/sonar-contacts"]')`), `a click on a point opens its popup: "${cw[2]}"`);
    check(await g.eval(`(() => { const r = document.getElementById('gpp').getBoundingClientRect(); return r.left >= 392 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; })()`), 'the popup sits clear of the panel, inside the window');
    check(await g.eval(`document.querySelectorAll('#gpp .gq').length > 0`), 'the popup gets the glossary "?" marks');
    if (SHOTS) { await gshot(g, 'popup-light'); await g.eval(`setTheme('dark'); 0`); await sleep(400); await gshot(g, 'popup-dark'); await g.eval(`setTheme('light'); 0`); }
    for (const t of ['rawKeyDown', 'keyUp']) await g.send('Input.dispatchKeyEvent', { type: t, key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await sleep(200);
    check(await g.eval(`document.getElementById('gpp').hidden`), 'Esc closes it');
  }
  // heavy layers: the sonar re-scan (900 features) and the drift paths
  await g.eval(`setLayer(byFile['sonar-scan.geojson'], true); setLayer(byFile['drift-paths.geojson'], true); 0`);
  const t0 = Date.now(); const hr = await gready(g); const tb = Date.now() - t0; gs = await gstats(g);
  check(hr && gs.layers['sonar-scan.geojson'] > 900 && gs.layers['drift-paths.geojson'] === 90, `heavy layers drawn in ${(tb / 1000).toFixed(1)} s: sonar re-scan ${gs.layers['sonar-scan.geojson']} entities, drift paths ${gs.layers['drift-paths.geojson']}`);
  await g.eval(`setLayer(byFile['drift-paths.geojson'], false); 0`); await sleep(500);
  check(!('drift-paths.geojson' in (await gstats(g)).layers) && await g.eval(`(() => { const ds = G.widget.dataSources; for (let i = 0; i < ds.length; i++) if (/drift-paths/.test(ds.get(i).name) && ds.get(i).show) return false; return true; })()`), 'a layer switched off leaves the globe');
  // back to the flat map: same view, same layers
  const gv1 = JSON.parse(await g.eval(`JSON.stringify(G.view())`)), act1 = await g.eval(`[...active.keys()].sort().join()`);
  const glink = await g.eval(`location.href`);
  await g.eval(`document.getElementById('globeBtn').click(); 0`); await sleep(2500);
  const fl = JSON.parse(await g.eval(`JSON.stringify({ m: MODE, c: map.getCenter(), z: map.getZoom(), a: [...active.keys()].sort().join(), on: [...active.values()].every(a => a.shown && map.hasLayer(a.shown)), vis: getComputedStyle(document.getElementById('map')).visibility, h: location.hash })`));
  check(fl.m === 'flat' && fl.vis === 'visible' && near(fl.c.lat, gv1.center.lat, .02) && near(fl.c.lng, gv1.center.lng, .02) && near(fl.z, gv1.zoom, .26), `back to the flat map at the same place (zoom ${gv1.zoom.toFixed(2)} -> ${fl.z})`);
  check(fl.a === act1 && fl.on && !/\/g=/.test(fl.h), 'with the same layers on the map, and the link without /g=');
  const gerrs = await g.eval('__errs'); check(!gerrs.length, 'no script errors (globe)', JSON.stringify(gerrs));
  await g.close();
  // a shared link with /g=1 opens the Globe view, tilted as it was
  const gl = await open({ width: 1400, height: 900, args: GL });
  await gl.send('Page.addScriptToEvaluateOnNewDocument', { source: "window.__errs = []; addEventListener('error', e => __errs.push(String(e.message)));" });
  await gl.goto(BASE); await sleep(500); await gl.eval(`localStorage.setItem('mh370map.tour', 'seen'); 0`);
  await gl.goto('about:blank'); await gl.goto(glink);
  check(await gready(gl), 'a link with /g=1 opens the Globe view', glink.split('#')[1]);
  const lv = JSON.parse(await gl.eval(`JSON.stringify({ v: G.view(), a: [...active.keys()].sort().join() })`));
  check(lv.a === act1 && near(lv.v.center.lat, gv1.center.lat, .02) && near(lv.v.center.lng, gv1.center.lng, .02) && near(lv.v.pitch, gv1.pitch, 1.5) && near(lv.v.heading, gv1.heading, 1.5), `with its layers and view (pitch ${lv.v.pitch.toFixed(0)}°, heading ${lv.v.heading.toFixed(0)}°)`);
  await gl.goto('about:blank'); await gl.goto(BASE + '#6/-34.500/92.000/l=a7.sv/b=ocean'); await sleep(4000);
  check(await gl.eval(`MODE === 'flat' && !window.G && baseId === 'ocean'`), 'an old link without /g= opens the flat map');
  const glerrs = await gl.eval('__errs'); check(!glerrs.length, 'no script errors (link)', JSON.stringify(glerrs));
  await gl.close();
  // embed with the globe
  const ge = await open({ width: 640, height: 480, args: GL });
  await ge.send('Page.addScriptToEvaluateOnNewDocument', { source: "window.__errs = []; addEventListener('error', e => __errs.push(String(e.message)));" });
  await ge.goto(BASE + '?embed#5/-33.000/92.000/l=a7.sv.fl/b=relief/g=1');
  check(await gready(ge) && await ge.eval(`getComputedStyle(document.getElementById('panel')).display === 'none' && /g=1/.test(document.getElementById('fullLink').href)`), 'embed mode can show the Globe; "Open the full map" keeps /g=1');
  if (SHOTS) { await sleep(2500); await gshot(ge, 'embed-light'); }
  await ge.close();
  // phone
  const gp = await fresh(undefined, 390, 844);
  await gp.eval(`document.getElementById('tourNo').click(); setTheme('light'); 0`);
  await gp.eval(`document.getElementById('globeBtn').click(); 0`);
  check(await gready(gp), 'phone: Globe opens');
  const pb2 = await gp.eval(`(() => { const r = document.getElementById('gbar').getBoundingClientRect(), c = document.querySelector('.ctl').getBoundingClientRect(); return [r.left, r.right, c.left, document.documentElement.scrollWidth]; })()`);
  check(pb2[0] >= 16 && pb2[1] <= pb2[2] && pb2[3] <= 390, 'phone: the globe bar fits beside the map buttons', JSON.stringify(pb2));
  if (SHOTS) { await sleep(3000); await gshot(gp, 'phone-light'); }
  await gp.eval(`G.look(-35.6, 92.6, 6.5, -40, 20); setLayer(byFile['sonar-contacts-2014-17.geojson'], true); 0`); await gready(gp); await sleep(8000);
  const pw = await gp.eval(`(() => { const ds = G.widget.dataSources; for (let i = 0; i < ds.length; i++) { const d = ds.get(i); if (!d.show || !/contacts/.test(d.name)) continue;
    for (const e of d.entities.values) { const w = G.winOf(e); if (w && w.x > 40 && w.x < 330 && w.y > 300 && w.y < 700) return [w.x, w.y]; } } return null; })()`);
  if (pw) { await click(gp, pw[0], pw[1]); await sleep(800);
    check(await gp.eval(`(() => { const r = document.getElementById('gpp').getBoundingClientRect(); return !document.getElementById('gpp').hidden && r.left >= 0 && r.right <= 390 && r.top >= 0 && r.bottom <= innerHeight; })()`), 'phone: a tap opens the popup, inside the screen'); }
  if (SHOTS) { await gshot(gp, 'phone-seabed-light'); await gp.eval(`setTheme('dark'); 0`); await sleep(400); await gshot(gp, 'phone-seabed-dark'); }
  const gperrs = await gp.eval('__errs'); check(!gperrs.length, 'no script errors (globe phone)', JSON.stringify(gperrs));
  await gp.close();

  console.log(fails.length ? `\n${fails.length} FAILED` : '\nall passed');
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
