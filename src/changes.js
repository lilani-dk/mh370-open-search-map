// "What's new" in the map's About tab: the newest commits of this repository as dated plain lines, written to
// web/changes.json (date and subject line of each commit, newest first). Run it before committing a change to the map:
//   node src/changes.js [count]      (default 15)
'use strict';
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), N = Math.max(1, +process.argv[2] || 15);
const log = execFileSync('git', ['log', '-n', String(N), '--format=%ad|%s', '--date=short'], { cwd: ROOT, encoding: 'utf8' });
const changes = log.split(/\r?\n/).filter(Boolean).map(l => { const i = l.indexOf('|'); return { date: l.slice(0, i), text: l.slice(i + 1).trim() }; });
fs.writeFileSync(path.join(ROOT, 'web', 'changes.json'), JSON.stringify({ generated: new Date().toISOString().slice(0, 10), history: 'https://github.com/lilani-dk/mh370-open-search-map/commits/main', changes }, null, 1) + '\n');
console.log(`web/changes.json: ${changes.length} changes, newest ${changes[0] ? changes[0].date + ' ' + changes[0].text : 'none'}`);
