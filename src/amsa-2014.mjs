// One ship from AMSA's public vessel tracking archive (March 2014) that was crossing the 7th arc around 00:19 UTC on
// 8 March 2014 (GitHub issue #7). The archive is anonymised: each ship is a craft ID, with length, beam and draught but no
// name. Reads only the needed columns of the March 2014 file over HTTP range requests and keeps this one ship's
// position reports for 7 March 12:00 to 8 March 12:00 UTC. No bulk AMSA data is stored in the repo.
// Data: AMSA and IMOS, "Australian Search and Rescue Region: Vessel Tracking - Aggregated data product (2012 - ongoing)",
// https://catalogue-imos.aodn.org.au/geonetwork/srv/api/records/2a5739e7-0cb8-444a-b83b-b2bc841b0ce8, CC BY-NC 4.0.
//   node src/amsa-2014.mjs   -> sources/amsa-2014-ship.json (then node src/ships-layer.js)
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import { asyncBufferFromUrl, parquetReadObjects } from 'hyparquet';
import { compressors } from 'hyparquet-compressors';
const ROOT = process.env.MH370_ROOT || path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const URL = 'https://data-uplift-public.s3.ap-southeast-2.amazonaws.com/stored/datauplift/amsa/dataset/year=2014/source=cts_srr_03_2014_thinned_pt.shp/0.parquet';
const CRAFT = 252872945n, FROM = Date.parse('2014-03-07T12:00:00Z'), TO = Date.parse('2014-03-08T12:00:00Z');

const file = await asyncBufferFromUrl({ url: URL });
const rows = await parquetReadObjects({ file, compressors, columns: ['craftID', 'decimalLatitude', 'decimalLongitude', 'course', 'speed', 'type', 'length', 'beam', 'draught', 'eventDate'] });
const mine = rows.filter(r => r.craftID === CRAFT).sort((a, b) => a.eventDate - b.eventDate);
// rows that carry the ship's size are static reports, logged with speed 0 and a position that can lag; keep the moving reports
const size = mine.find(r => r.length > 0);
const reports = mine.filter(r => r.speed > 0 && +r.eventDate >= FROM && +r.eventDate <= TO)
  .map(r => ({ utc: r.eventDate.toISOString().slice(0, 19).replace('T', ' '), lat: r.decimalLatitude, lon: r.decimalLongitude, speed_kn: r.speed, course_deg: r.course }));
const out = { about: 'One anonymised ship from AMSA\'s March 2014 vessel tracking archive, crossing the 7th arc near 00:19 UTC on 8 March 2014 (GitHub issue #7). Moving position reports from 7 March 12:00 to 8 March 12:00 UTC.',
  craft_id: String(CRAFT), type: size.type, length_m: size.length, beam_m: size.beam, draught_m: size.draught, reports_in_march: mine.length,
  source: 'AMSA and IMOS, Australian Search and Rescue Region: Vessel Tracking - Aggregated data product (2012 - ongoing), file cts_srr_03_2014_thinned_pt',
  url: URL, record: 'https://catalogue-imos.aodn.org.au/geonetwork/srv/api/records/2a5739e7-0cb8-444a-b83b-b2bc841b0ce8', licence: 'CC BY-NC 4.0 (AMSA, IMOS)',
  reports };
fs.writeFileSync(path.join(ROOT, 'sources', 'amsa-2014-ship.json'), JSON.stringify(out, null, 1) + '\n');
console.log(`craft ${CRAFT}: ${size.type}, ${size.length} x ${size.beam} m, draught ${size.draught} m; ${reports.length} moving reports kept`);
for (const r of reports) console.log(' ', r.utc, r.lat, r.lon, r.speed_kn + ' kn', r.course_deg + '°');
