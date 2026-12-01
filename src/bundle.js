// "Download all data": one ZIP with every layer (layers/*.geojson and layers/index.json), SOURCES.md, LICENSE-DATA.md and
// the method notes (sources/*.md), written to web/mh370-open-search-map-data.zip with a small web/data-bundle.json (size,
// file count, date) that the map's About tab reads. No dependencies: a plain ZIP writer on Node's own zlib (deflate).
//   node src/bundle.js
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'web', 'mh370-open-search-map-data.zip'), MAX = 25 * 1024 * 1024;
const PREFIX = 'mh370-open-search-map-data/';

const list = dir => fs.readdirSync(path.join(ROOT, dir)).sort();
const files = [
  ...list('layers').filter(f => f.endsWith('.geojson') || f === 'index.json').map(f => 'layers/' + f),
  'SOURCES.md', 'LICENSE-DATA.md',
  ...list('sources').filter(f => f.endsWith('.md')).map(f => 'sources/' + f),
].filter(f => fs.existsSync(path.join(ROOT, f)));

const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc32 = buf => { let c = -1; for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 0xff] ^ (c >>> 8); return (c ^ -1) >>> 0; };
// DOS date and time of each file's last change
const dos = d => [((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xffff, (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xffff];

const parts = [], central = []; let offset = 0;
for (const f of files) {
  const data = fs.readFileSync(path.join(ROOT, f)), packed = zlib.deflateRawSync(data, { level: 9 });
  const deflate = packed.length < data.length, body = deflate ? packed : data, name = Buffer.from(PREFIX + f, 'utf8');
  const [time, date] = dos(fs.statSync(path.join(ROOT, f)).mtime), crc = crc32(data);
  const head = Buffer.alloc(30);
  head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(20, 4); head.writeUInt16LE(0x0800, 6); head.writeUInt16LE(deflate ? 8 : 0, 8);
  head.writeUInt16LE(time, 10); head.writeUInt16LE(date, 12); head.writeUInt32LE(crc, 14); head.writeUInt32LE(body.length, 18);
  head.writeUInt32LE(data.length, 22); head.writeUInt16LE(name.length, 26); head.writeUInt16LE(0, 28);
  const cen = Buffer.alloc(46);
  cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(20, 4); cen.writeUInt16LE(20, 6); cen.writeUInt16LE(0x0800, 8); cen.writeUInt16LE(deflate ? 8 : 0, 10);
  cen.writeUInt16LE(time, 12); cen.writeUInt16LE(date, 14); cen.writeUInt32LE(crc, 16); cen.writeUInt32LE(body.length, 20); cen.writeUInt32LE(data.length, 24);
  cen.writeUInt16LE(name.length, 28); cen.writeUInt32LE(offset, 42);
  parts.push(head, name, body); central.push(cen, name);
  offset += head.length + name.length + body.length;
}
const cdir = Buffer.concat(central), end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
end.writeUInt32LE(cdir.length, 12); end.writeUInt32LE(offset, 16);
const zip = Buffer.concat([...parts, cdir, end]);
if (zip.length > MAX) { console.error(`ZIP is ${(zip.length / 1048576).toFixed(1)} MB, over the 25 MB limit: not written`); process.exit(1); }
fs.writeFileSync(OUT, zip);
fs.writeFileSync(path.join(ROOT, 'web', 'data-bundle.json'), JSON.stringify({ file: 'web/' + path.basename(OUT), bytes: zip.length, files: files.length, built: new Date().toISOString().slice(0, 10) }, null, 1) + '\n');
console.log(`web/${path.basename(OUT)}: ${files.length} files, ${(zip.length / 1048576).toFixed(1)} MB`);
