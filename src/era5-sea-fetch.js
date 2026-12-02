// Download ERA5 sea state on the morning of 8 March 2014 (waves, swell, 10 m wind; Copernicus Climate Data Store, CDS API).
//   node src/era5-sea-fetch.js    -> data/era5/era5-sea-2014-03-08.zip (git-ignored; unzip into data/era5/sea/). Used by src/sea-state.js.
// Needs a free CDS account with the ERA5 licence accepted, and the API key in ~/.cdsapirc ("key: ..."). The key is read here
// only and is never printed. The CDS returns a ZIP (waves 0.5 deg and wind 0.25 deg come as two netCDF files): saved as .zip.
// ERA5: Hersbach et al. (2020), doi:10.24381/cds.adbb2d47 (single levels, hourly; waves on a 0.5 deg grid).
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'data', 'era5'), FILE = path.join(OUT, 'era5-sea-2014-03-08.zip');
const API = 'https://cds.climate.copernicus.eu/api/retrieve/v1';

function key() {
  const txt = fs.readFileSync(path.join(os.homedir(), '.cdsapirc'), 'utf8'), m = txt.match(/^\s*key\s*:\s*(\S+)\s*$/m);
  if (!m) throw new Error('no "key:" line in ~/.cdsapirc');
  return m[1];
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function main() {
  if (fs.existsSync(FILE)) { console.log('exists', FILE, fs.statSync(FILE).size, 'bytes'); return; }
  fs.mkdirSync(OUT, { recursive: true });
  const H = { 'PRIVATE-TOKEN': key(), 'Content-Type': 'application/json' };
  const fmt = process.argv.includes('--grib') ? 'grib' : 'netcdf';
  const inputs = { product_type: ['reanalysis'], variable: ['significant_height_of_combined_wind_waves_and_swell', 'significant_height_of_wind_waves', 'significant_height_of_total_swell', 'mean_wave_direction', 'mean_wave_period', '10m_u_component_of_wind', '10m_v_component_of_wind'],
    year: ['2014'], month: ['03'], day: ['08'], time: ['00:00', '01:00', '02:00', '03:00', '06:00', '12:00'],
    data_format: fmt, download_format: 'unarchived', area: [-15, 80, -45, 112] };
  const r = await fetch(`${API}/processes/reanalysis-era5-single-levels/execution`, { method: 'POST', headers: H, body: JSON.stringify({ inputs }) });
  const body = await r.text();
  if (!r.ok) { console.error('submit failed', r.status, body.slice(0, 1500)); process.exit(1); }
  const job = JSON.parse(body), id = job.jobID; console.log('job', id, job.status);
  let st = job.status;
  for (let i = 0; i < 720 && !['successful', 'failed', 'dismissed'].includes(st); i++) {
    await sleep(10000);
    const q = await fetch(`${API}/jobs/${id}`, { headers: H }); const j = await q.json(); if (j.status !== st) console.log(new Date().toISOString().slice(11, 19), 'status', j.status); st = j.status;
  }
  if (st !== 'successful') { const q = await fetch(`${API}/jobs/${id}/results`, { headers: H }); console.error('job ended', st, (await q.text()).slice(0, 1500)); process.exit(1); }
  const res = await (await fetch(`${API}/jobs/${id}/results`, { headers: H })).json(), href = res.asset && res.asset.value && res.asset.value.href;
  if (!href) { console.error('no asset in results', JSON.stringify(res).slice(0, 800)); process.exit(1); }
  const d = await fetch(href); if (!d.ok) { console.error('download failed', d.status); process.exit(1); }
  const buf = Buffer.from(await d.arrayBuffer()), dest = fmt === 'grib' ? FILE.replace(/\.nc$/, '.grib') : FILE;
  fs.writeFileSync(dest, buf); console.log('saved', dest, buf.length, 'bytes; first bytes', buf.slice(0, 8).toString('hex'));
}
main().catch(e => { console.error(e.message); process.exit(1); });
