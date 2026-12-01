// Browser test for the time slider, the measuring tool and "What's new" (About tab). Needs a local server on BASE and the
// headless Chrome helper (CHROME_HELPER, default: the one from the Maskivo test kit). SHOTS=<folder> also saves screenshots
// (desktop and 390 px wide, light and dark) as ui-*.png there.
//   node tools/test-ui.js [base-url]
'use strict';
const fs = require('fs'), path = require('path');
const BASE = process.argv[2] || 'http://localhost:8131/';
const SHOTS = process.env.SHOTS || '';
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
const shown = (p, file) => p.eval(`(() => { const a = active.get(${JSON.stringify(file)}); if (!a || !a.shown || !map.hasLayer(a.shown)) return 0; let n = 0;
  const walk = l => { if (l instanceof L.LayerGroup) l.eachLayer(walk); else if (map.hasLayer(l)) n++; }; walk(a.shown); return n; })()`);
const setT = async (p, i) => { await p.eval(`(r => { r.value = ${i}; r.dispatchEvent(new Event('input', { bubbles: true })); })(document.getElementById('tbRange')); 0`); await sleep(700); };
const stopOf = (p, iso) => p.eval(`STOPS.findIndex(s => s.t >= Date.parse(${JSON.stringify(iso)}))`);
async function shot(p, name) {
  if (!SHOTS) return;
  const { data } = await p.send('Page.captureScreenshot', { format: 'png' });
  const f = path.join(SHOTS, `${process.env.SHOT_PREFIX || 'ui'}-${name}.png`); fs.writeFileSync(f, Buffer.from(data, 'base64')); console.log('  shot', f);
}

(async () => {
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

  console.log("what's new");
  const C = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'web', 'changes.json'), 'utf8'));
  await p.eval(`document.querySelector('[data-tab=about]').click(); 0`); await sleep(300);
  const n0 = await p.eval(`document.querySelectorAll('#news ol li').length`);
  check(n0 === Math.min(6, C.changes.length), `list shows ${n0} changes first`);
  check(await p.eval(`document.querySelector('#news li span').textContent`) === C.changes[0].text, 'newest change first, its subject line');
  await p.eval(`document.querySelector('#news .newsmore')?.click(); 0`); await sleep(200);
  const n1 = await p.eval(`document.querySelectorAll('#news ol li').length`);
  check(n1 === Math.min(15, C.changes.length), `"Show more" lists ${n1}`);
  check(await p.eval(`!!document.querySelector('#news a[href="https://github.com/lilani-dk/mh370-open-search-map/commits/main"]')`), 'link to the full history on GitHub');
  check(/\d{1,2} [A-Z][a-z]{2} \d{4}/.test(await p.eval(`document.querySelector('#news time').textContent`)), 'dates in plain words');
  // small text check: nothing under 12 px in the new controls
  const tiny = await p.eval(`[...document.querySelectorAll('#tbar *, #mcard *, #news *')].filter(e => e.offsetParent && e.childNodes.length && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12).map(e => e.className || e.tagName)`);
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
  await m.eval(`document.getElementById('mX').click(); document.getElementById('openPanel').click(); document.querySelector('[data-tab=about]').click(); 0`); await sleep(500);
  await m.eval(`document.getElementById('news').scrollIntoView(); 0`); await sleep(300);
  await shot(m, 'phone-about-dark'); await m.eval(`setTheme('light'); 0`); await sleep(300); await shot(m, 'phone-about-light');
  const merrs = await m.eval('__errs'); check(!merrs.length, 'no script errors (phone)', JSON.stringify(merrs));
  await m.close();

  console.log(fails.length ? `\n${fails.length} FAILED` : '\nall passed');
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
