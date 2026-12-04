// Free ocean data for the drift ensemble (sources/drift-ensemble.md). Resumable: files that exist are skipped.
//   node src/ens-fetch.js bran     BRAN2020 daily surface currents (CSIRO/BoM, NCI THREDDS NCSS; 0.1 deg, every 3rd point =
//                                  0.3 deg; top level 2.5 m), one file per month and component -> data/ens/bran/{u,v}_YYYY_MM.nc
//   node src/ens-fetch.js hycom    HYCOM GOFS 3.1 surface currents at 12:00 UTC daily (HYCOM consortium, ncss.hycom.org; 1/12
//                                  deg, every 3rd point = 0.24 deg): expt_53.X reanalysis to 31 Dec 2015, then expt_56.3
//                                  analysis to 30 Sep 2016 and expt_57.2 to 31 Dec 2016 -> data/ens/hycom/YYYYMMDD.nc
//   node src/ens-fetch.js stokes   ERA5 surface Stokes drift (u/v), 6-hourly, 0.5 deg (Copernicus CDS; needs ~/.cdsapirc,
//                                  the key is read here only and never printed), one request per month -> data/ens/stokes/YYYY_MM.nc
// Region 50 S - 0, 20 - 120 E; period 8 March 2014 - 31 December 2016 (as src/drift.js).
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'data', 'ens');
const BOX = { north: 0, south: -50, west: 20, east: 120 };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const months = () => { const m = []; for (let y = 2014; y <= 2016; y++) for (let k = 1; k <= 12; k++) if (!(y === 2014 && k < 3)) m.push([y, String(k).padStart(2, '0')]); return m; };
async function get(url, dest, tries = 4) {
  for (let i = 1; i <= tries; i++) {
    try { const ac = new AbortController(), to = setTimeout(() => ac.abort(), 900000); const r = await fetch(url, { signal: ac.signal, redirect: 'follow' }); clearTimeout(to);
      if (!r.ok) throw new Error('HTTP ' + r.status); const b = Buffer.from(await r.arrayBuffer());
      if (b.slice(1, 4).toString() !== 'HDF') throw new Error('not netCDF4: ' + b.slice(0, 80).toString());
      fs.writeFileSync(dest + '.part', b); fs.renameSync(dest + '.part', dest); return b.length; }
    catch (e) { console.log('  retry', i, path.basename(dest), e.message.slice(0, 120)); await sleep(5000 * i); }
  }
  throw new Error('failed ' + url);
}
async function bran() {
  const dir = path.join(OUT, 'bran'); fs.mkdirSync(dir, { recursive: true });
  for (const [y, m] of months()) for (const c of ['u', 'v']) {
    const dest = path.join(dir, `${c}_${y}_${m}.nc`); if (fs.existsSync(dest)) continue;
    const url = `https://thredds.nci.org.au/thredds/ncss/grid/gb6/BRAN/BRAN2020/daily/ocean_${c}_${y}_${m}.nc?var=${c}&north=${BOX.north}&south=${BOX.south}&west=${BOX.west}&east=${BOX.east}&horizStride=3&vertCoord=2.5&temporal=all&accept=netcdf4`;
    const t = Date.now(), n = await get(url, dest); console.log('bran', c, y, m, n, 'bytes', ((Date.now() - t) / 1000).toFixed(0), 's');
  }
}
async function hycom() {
  const dir = path.join(OUT, 'hycom'); fs.mkdirSync(dir, { recursive: true });
  const expt = d => d < '2016-01-01' ? ['GLBv0.08/expt_53.X/data/' + d.slice(0, 4), ''] : d < '2016-10-01' ? ['GLBv0.08/expt_56.3', ''] : ['GLBv0.08/expt_57.2', ''];
  const days = []; for (let t = Date.UTC(2014, 2, 8); t <= Date.UTC(2016, 11, 31); t += 864e5) days.push(new Date(t).toISOString().slice(0, 10));
  const queue = days.filter(d => !fs.existsSync(path.join(dir, d.replace(/-/g, '') + '.nc')));
  console.log('hycom: ', queue.length, 'days to fetch');
  const worker = async () => { while (queue.length) { const d = queue.shift(), dest = path.join(dir, d.replace(/-/g, '') + '.nc'), [e] = expt(d);
    const url = `https://ncss.hycom.org/thredds/ncss/${e}?var=water_u&var=water_v&north=${BOX.north}&south=${BOX.south}&west=${BOX.west}&east=${BOX.east}&horizStride=3&time=${d}T12:00:00Z&vertCoord=0&accept=netcdf4`;
    try { const n = await get(url, dest); if (Math.random() < 0.05) console.log('hycom', d, n, 'bytes'); } catch (err) { console.log('hycom FAILED', d, err.message.slice(0, 100)); } } };
  await Promise.all(Array.from({ length: +(process.env.HYCOM_WORKERS || 3) }, worker));   // HYCOM_WORKERS parallel requests
}
async function stokes() {
  const dir = path.join(OUT, 'stokes'); fs.mkdirSync(dir, { recursive: true });
  const txt = fs.readFileSync(path.join(os.homedir(), '.cdsapirc'), 'utf8'), km = txt.match(/^\s*key\s*:\s*(\S+)\s*$/m); if (!km) throw new Error('no key in ~/.cdsapirc');
  const API = 'https://cds.climate.copernicus.eu/api/retrieve/v1', H = { 'PRIVATE-TOKEN': km[1], 'Content-Type': 'application/json' };
  for (const [y, m] of months()) {
    const dest = path.join(dir, `${y}_${m}.nc`); if (fs.existsSync(dest)) continue;
    const nd = new Date(Date.UTC(+y, +m, 0)).getUTCDate();
    const inputs = { product_type: ['reanalysis'], variable: ['u_component_stokes_drift', 'v_component_stokes_drift'], year: [String(y)], month: [m],
      day: Array.from({ length: nd }, (_, i) => String(i + 1).padStart(2, '0')), time: ['00:00', '06:00', '12:00', '18:00'],
      data_format: 'netcdf', download_format: 'unarchived', area: [BOX.north, BOX.west, BOX.south, BOX.east] };
    const r = await fetch(`${API}/processes/reanalysis-era5-single-levels/execution`, { method: 'POST', headers: H, body: JSON.stringify({ inputs }) });
    if (!r.ok) { console.log('stokes submit failed', y, m, r.status, (await r.text()).slice(0, 300)); return; }
    const id = (await r.json()).jobID; let st = 'accepted';
    for (let i = 0; i < 1080 && !['successful', 'failed', 'dismissed', 'rejected'].includes(st); i++) { await sleep(10000); st = (await (await fetch(`${API}/jobs/${id}`, { headers: H })).json()).status; }
    if (st !== 'successful') { console.log('stokes job', y, m, st); return; }
    const res = await (await fetch(`${API}/jobs/${id}/results`, { headers: H })).json(), href = res.asset?.value?.href;
    const b = Buffer.from(await (await fetch(href)).arrayBuffer()); fs.writeFileSync(dest, b); console.log('stokes', y, m, b.length, 'bytes');
  }
}
// stokes-years / wind-years: three yearly requests in turn (Mar-Dec 2014, 2015, 2016) -> data/ens/stokes/YYYY.nc; quicker
// when the CDS queue is long. src/drift-fields.js reads every file in data/ens/stokes and places fields by their own times.
async function stokesYears(kind = 'stokes') {   // kind 'wind': ERA5 10 m wind on a 0.5 deg grid -> data/ens/wind/YYYY.nc (an independent wind for the ensemble)
  const dir = path.join(OUT, kind); fs.mkdirSync(dir, { recursive: true });
  const txt = fs.readFileSync(path.join(os.homedir(), '.cdsapirc'), 'utf8'), km = txt.match(/^\s*key\s*:\s*(\S+)\s*$/m); if (!km) throw new Error('no key in ~/.cdsapirc');
  const API = 'https://cds.climate.copernicus.eu/api/retrieve/v1', H = { 'PRIVATE-TOKEN': km[1], 'Content-Type': 'application/json' };
  const one = async (y, months) => { const dest = path.join(dir, y + '.nc'); if (fs.existsSync(dest)) return;
    const inputs = { product_type: ['reanalysis'], variable: kind === 'wind' ? ['10m_u_component_of_wind', '10m_v_component_of_wind'] : ['u_component_stokes_drift', 'v_component_stokes_drift'], year: [String(y)], month: months, ...(kind === 'wind' ? { grid: ['0.5', '0.5'] } : {}),
      day: Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0')), time: ['00:00', '06:00', '12:00', '18:00'], data_format: 'netcdf', download_format: 'unarchived', area: [BOX.north, BOX.west, BOX.south, BOX.east] };
    const r = await fetch(API + '/processes/reanalysis-era5-single-levels/execution', { method: 'POST', headers: H, body: JSON.stringify({ inputs }) });
    if (!r.ok) { console.log(kind, y, 'submit failed', r.status, (await r.text()).slice(0, 300)); return; }
    const id = (await r.json()).jobID; let st = 'accepted'; console.log(kind, y, 'submitted');
    for (let i = 0; i < 4320 && !['successful', 'failed', 'dismissed', 'rejected'].includes(st); i++) { await sleep(20000); st = (await (await fetch(API + '/jobs/' + id, { headers: H })).json()).status; }
    if (st !== 'successful') { console.log(kind, y, st); return; }
    const href = (await (await fetch(API + '/jobs/' + id + '/results', { headers: H })).json()).asset?.value?.href;
    const b = Buffer.from(await (await fetch(href)).arrayBuffer()); fs.writeFileSync(dest, b); console.log(kind, y, b.length, 'bytes'); };
  const m = a => a.map(k => String(k).padStart(2, '0'));
  // one at a time: the CDS allows a single queued request per user and dataset (parallel ones are 'rejected')
  await one(2014, m([3, 4, 5, 6, 7, 8, 9, 10, 11, 12])); await one(2015, m([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])); await one(2016, m([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]));
}
// ccmp: CCMP v3.1 ocean surface winds (Remote Sensing Systems; NASA PO.DAAC, OPeNDAP subset with the Earthdata token, read
// from ../earthdata-token.txt and never printed): 10 m u/v at 00/06/12/18 UTC, 0.25 deg, every 2nd point = 0.5 deg, 50.125 S -
// 0.125 S, 19.875-119.875 E -> data/ens/ccmp/YYYYMMDD.nc. A satellite-based wind, independent of MERRA-2 (drift ensemble WIND=ccmp).
async function ccmp() {
  const dir = path.join(OUT, 'ccmp'); fs.mkdirSync(dir, { recursive: true });
  const T = fs.readFileSync(path.join(ROOT, '..', 'earthdata-token.txt'), 'utf8').trim();
  const days = []; for (let t = Date.UTC(2014, 2, 8); t <= Date.UTC(2016, 11, 31); t += 864e5) days.push(new Date(t).toISOString().slice(0, 10).replace(/-/g, ''));
  const queue = days.filter(d => !fs.existsSync(path.join(dir, d + '.nc'))); console.log('ccmp:', queue.length, 'days to fetch');
  const S = '[159:2:359][79:2:479]', ce = encodeURIComponent(`/uwnd[0:3]${S};/vwnd[0:3]${S};/latitude[159:2:359];/longitude[79:2:479];/time[0:3]`);
  const worker = async () => { while (queue.length) { const d = queue.shift(), dest = path.join(dir, d + '.nc');
    const url = `https://opendap.earthdata.nasa.gov/collections/C2916514952-POCLOUD/granules/CCMP_Wind_Analysis_${d}_V03.1_L4.dap.nc4?dap4.ce=${ce}`;
    for (let i = 1; i <= 4; i++) { try { const r = await fetch(url, { headers: { Authorization: 'Bearer ' + T } }); if (!r.ok) throw new Error('HTTP ' + r.status);
      const b = Buffer.from(await r.arrayBuffer()); if (b.slice(1, 4).toString() !== 'HDF') throw new Error('not netCDF4');
      fs.writeFileSync(dest + '.part', b); fs.renameSync(dest + '.part', dest); if (Math.random() < 0.03) console.log('ccmp', d, b.length); break; }
      catch (e) { console.log('  retry', i, d, e.message.slice(0, 80)); if (i === 4) console.log('ccmp FAILED', d); await sleep(4000 * i); } } } };
  await Promise.all(Array.from({ length: 4 }, worker));
}
const what = process.argv[2];   // 'era5-years': Stokes then wind, one request at a time
const era5Years = async () => { await stokesYears('stokes'); await stokesYears('wind'); };
({ bran, hycom, stokes, 'stokes-years': () => stokesYears('stokes'), 'wind-years': () => stokesYears('wind'), 'era5-years': era5Years, ccmp })[what]().then(() => console.log(what, 'done')).catch(e => { console.error(e.message); process.exit(1); });
