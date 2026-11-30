// Download VIIRS Boat Detection (VBD v23, global-saa, final, Suomi NPP) nightly CSVs and keep only the rows inside the
// search region. EOG requires a free account and allows scripted downloads only for subscribers, so this script uses a
// Chrome window you are logged into: start Chrome with --remote-debugging-port=9333, log in at eogdata.mines.edu, then
//   node src/fetch-vbd.js data/vbd <from YYYY-MM-DD> <to YYYY-MM-DD>
// Raw file SHA-256 and row counts go to <outDir>/manifest.json (copied to sources/vbd-files.json).
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const [OUT, FROM, TO] = process.argv.slice(2);
const BASE = 'https://eogdata.mines.edu/wwwdata/viirs_products/vbd/v23-pub/global-saa/final/daily/';
const BOX = { lat0: -45, lat1: -20, lon0: 75, lon1: 112 };   // southern Indian Ocean around the 7th arc
fs.mkdirSync(OUT, { recursive: true });
const MAN = path.join(OUT, 'manifest.json');
const man = fs.existsSync(MAN) ? JSON.parse(fs.readFileSync(MAN)) : {};
(async () => {
  const list = await (await fetch('http://127.0.0.1:9333/json/list')).json();
  const t = list.find(x => x.type === 'page' && x.url.includes('mines.edu'));
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => ws.addEventListener('open', r, { once: true }));
  let id = 0; const pend = new Map(); ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } });
  const send = (method, params) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const get = async url => {
    const r = await send('Runtime.evaluate', { expression: `fetch(${JSON.stringify(url)}, {credentials:'include'}).then(async r => { if (!r.ok) return 'ERR ' + r.status; const b = new Uint8Array(await r.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); return btoa(s); })`, awaitPromise: true, returnByValue: true });
    const v = r.result?.result?.value; if (!v || v.startsWith('ERR')) return { err: v || JSON.stringify(r).slice(0, 200) };
    return { buf: Buffer.from(v, 'base64') };
  };
  let header = null;
  for (let d = new Date(FROM + 'T00:00:00Z'); d <= new Date(TO + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + 1)) {
    const ymd = d.toISOString().slice(0, 10).replace(/-/g, ''), name = `VBD_npp_d${ymd}_global-saa_noaa_ops_v23.csv.gz`;
    if (man[ymd]) continue;
    const { buf, err } = await get(BASE + name);
    if (err) { man[ymd] = { missing: err }; console.log(ymd, 'missing', err); continue; }
    const csv = zlib.gunzipSync(buf).toString('utf8').split(/\r?\n/);
    header = csv[0].split(','); const iLat = header.findIndex(h => /^lat/i.test(h)), iLon = header.findIndex(h => /^lon/i.test(h));
    const keep = csv.slice(1).filter(l => { const c = l.split(','); const la = +c[iLat], lo = +c[iLon]; return la >= BOX.lat0 && la <= BOX.lat1 && lo >= BOX.lon0 && lo <= BOX.lon1; });
    fs.writeFileSync(path.join(OUT, ymd + '.csv'), [csv[0], ...keep].join('\n') + '\n');
    man[ymd] = { file: name, sha256: crypto.createHash('sha256').update(buf).digest('hex'), rows_global: csv.length - 2, rows_region: keep.length };
    fs.writeFileSync(MAN, JSON.stringify(man, null, 1));
    console.log(ymd, man[ymd].rows_global, '->', keep.length);
  }
  ws.close();
})().catch(e => { console.error(e); process.exit(1); });
