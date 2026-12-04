// End of flight: how likely is it that nobody was flying at the end (w)? An explicit, auditable weighing of the published
// evidence instead of one number. Each piece of evidence gets a likelihood ratio LR = P(evidence | nobody flying) /
// P(evidence | someone flying), as a RANGE (my judgement from the cited sources; every range is in EVIDENCE below and can be
// changed). The prior is deliberately agnostic: P(nobody flying) uniform 0.2-0.8. Monte Carlo over the prior and the LRs
// (log-uniform within each range) gives a distribution of w, used by `node src/combined.js --global=N --eof-evidence`.
//   node src/end-of-flight.js   -> sources/end-of-flight.json
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const EVIDENCE = [
  { id: 'final-bfo', lr: [3, 20],
    what: 'Final BFOs: descending at 2,900-15,200 ft/min at 00:19:29 and 13,800-25,300 ft/min 8 s later (ATSB, The Operational Search for MH370, 2017, p.101)',
    for_no_pilot: 'An accelerating, steep descent is what the end-of-flight simulations without a pilot produce ("high rates of descent broadly consistent with the BFO analysis", First Principles Review 2016 p.16). ATSB: these rates "ruled out a controlled unpowered glide with the intent to extend range".',
    for_pilot: 'A pilot could have dived and then recovered into a glide or a ditching (Ulich et al. 2020; Blelly & Marchand 2023). The two BFOs cover only 8 seconds.',
    why_range: 'Low end 3: a deliberate dive followed by a recovery fits the BFOs too, so the ratio cannot be large. High end 20: a pilot trying to glide or ditch would not normally enter a 15,000-25,000 ft/min dive.' },
  { id: 'flaps', lr: [1.2, 3],
    what: 'Right outboard flap (Pemba) and flaperon: flaps "most likely in a retracted position" (ATSB debris examination, 2 Nov 2016; ATSB 2017 p.101)',
    for_no_pilot: 'With nobody flying, the flaps stay retracted.',
    for_pilot: 'A ditching would normally be flown with flaps extended (ATSB: a controlled ditching "very unlikely"); a glide for the longest distance would keep them retracted. Vance (2018) reads the flaperon damage as a flaps-down ditching; Kenyon and Exner & Thompson (2021) read the debris as flutter in a high-speed descent.',
    why_range: 'If half of piloted ends are ditchings with flaps down and half are glides with flaps up, the ratio is about 1.6-2; the range allows for the "most likely" being uncertain (1.2) and for ditching being the more likely piloted end (3).' },
  { id: 'debris-break-up', lr: [1, 3],
    what: 'The debris: small fragments, cabin interior pieces, and pieces from both wings and the tail (Malaysian Safety Investigation Report 2018, debris summary; ATSB debris reports 2016-2017)',
    for_no_pilot: 'A high-energy impact breaks the aircraft into many small pieces, which matches the find list.',
    for_pilot: 'A successful ditching would leave the fuselage largely intact, but a ditching can also fail and break up; the find list is a few dozen pieces out of tens of thousands.',
    why_range: '1 = the fragment evidence says nothing; 3 = it moderately favours a high-energy impact. Not more, because the analyses are not peer reviewed and the pieces were not re-examined after 2018.' },
  { id: 'no-inputs-for-hours', lr: [0.5, 2],
    what: 'The flight from about 18:40 to fuel exhaustion fits steady autopilot paths with no intervention (sources/flight-paths.md; DSTG 2016)',
    for_no_pilot: 'Hours without any sign of input fit an aircraft with nobody acting at the end.',
    for_pilot: 'A pilot who planned the flight could also have let the autopilot fly until fuel ran out and then taken control.',
    why_range: 'Either reading is possible; the range is centred on 1.' },
];
const PRIOR = [0.2, 0.8];
function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function sampleW(rnd) { const p = PRIOR[0] + (PRIOR[1] - PRIOR[0]) * rnd(); let lr = 1; for (const e of EVIDENCE) lr *= Math.exp(Math.log(e.lr[0]) + (Math.log(e.lr[1]) - Math.log(e.lr[0])) * rnd());
  const odds = p / (1 - p) * lr; return odds / (1 + odds); }
module.exports = { sampleW, EVIDENCE, PRIOR };
if (require.main === module) {
  const rnd = mulberry32(7), n = 200000, w = []; for (let i = 0; i < n; i++) w.push(sampleW(rnd)); w.sort((a, b) => a - b);
  const q = p => +w[Math.floor(p * (n - 1))].toFixed(3), lrq = (() => { const r = mulberry32(8), a = []; for (let i = 0; i < n; i++) { let l = 1; for (const e of EVIDENCE) l *= Math.exp(Math.log(e.lr[0]) + (Math.log(e.lr[1]) - Math.log(e.lr[0])) * r()); a.push(l); } a.sort((x, y) => x - y); return p => +a[Math.floor(p * (n - 1))].toFixed(1); })();
  const out = { built: new Date().toISOString().slice(0, 10), script: 'src/end-of-flight.js', prior_no_pilot: PRIOR, evidence: EVIDENCE,
    combined_lr: { p05: lrq(0.05), median: lrq(0.5), p95: lrq(0.95) }, w_no_pilot: { p05: q(0.05), p25: q(0.25), median: q(0.5), p75: q(0.75), p95: q(0.95), mean: +(w.reduce((a, b) => a + b, 0) / n).toFixed(3) },
    no_pilot_kernel: { choice: 'narrow (First Principles Review)', why: 'First Principles Review (ATSB, Dec 2016) p.16-17: the debris (flaps retracted), the final BFOs (unstable flight path) and new simulations ("likely to be within 15 NM of the 7th arc") gave "significantly more weight to the aircraft being located closer to the arc", and "99% of the DST Group analysis results lie within 25 NM"; the DSTG kernel (15 NM disc + 30 NM tail, Davey et al. 2016) came before that evidence. The arc altitude puts the true arc slightly north-west of the 40,000 ft reference arc (footnote 3), not modelled here.' } };
  fs.writeFileSync(path.join(ROOT, 'sources', 'end-of-flight.json'), JSON.stringify(out, null, 1) + '\n');
  console.log('combined LR', JSON.stringify(out.combined_lr), ' w(no pilot)', JSON.stringify(out.w_no_pilot));
}
