// MH370 debris catalogue: one row per piece with the facts that matter for a drift or end-of-flight model, each with its
// source. Facts were read from the official reports on 3 December 2026 (links in SOURCES; nothing is copied here).
//   tier         identification confidence (Malaysian ICAO team summary, 30 Dec 2018) and the weight used in the drift
//                ensemble's tier variant (src/drift-ensemble.js)
//   found        official find date (sources/likely-estimates.json, unchanged) and any earlier dated sighting
//   afloat_min   the shortest time afloat the fouling allows: largest barnacle / 1.45 mm per day (fastest Lepas growth,
//                Mesaglio et al. 2021) or an organism age given by Geoscience Australia. A lower bound only.
//   side         aircraft side; failure     damage mode as the official appendix describes it
// node src/debris-catalogue.js  -> sources/debris-catalogue.json (+ prints the tallies used in sources/debris-catalogue.md)
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), S = f => path.join(ROOT, 'sources', f);
const LE = JSON.parse(fs.readFileSync(S('likely-estimates.json')));
const TIER = { confirmed: 1, 'almost certain': 0.95, 'highly likely': 0.8, likely: 0.5 };
const LEPAS_MAX_MM_DAY = 1.45;

const SOURCES = {
  MOT18: 'Malaysian ICAO Annex 13 team, Summary of possible MH370 debris recovered, 30 Dec 2018 - https://www.mot.gov.my/en/Laporan%20MH%20370/Summary%20of%20Debris%20Recovered%20-%20Updated%2030%20Dec%202018.pdf',
  SIR: 'Malaysian Safety Investigation Report, 2 Jul 2018, section 1.12.3 - https://www.mot.gov.my/en/MH370%20Investigation%20Report/01-Report/MH370SafetyInvestigationReport.pdf',
  APP: 'SIR debris appendices 1.12D-1.12W, section 4 Structure Examination (Appendices Sets 4 and 5 on mot.gov.my)',
  'ATSB-U1': 'ATSB debris examination update 1, 19 Apr 2016 - https://www.atsb.gov.au/sites/default/files/media/5773385/debris-examination-update-1_amended.pdf',
  'ATSB-U2': 'ATSB debris examination update 2, 12 May 2016 - https://www.atsb.gov.au/sites/default/files/media/5773386/debris-examination-update-2_amended.pdf',
  'ATSB-U3': 'ATSB debris examination update 3, 15 Sep 2016 - https://www.atsb.gov.au/sites/default/files/media/5773387/debris-examination-update-3_amended.pdf',
  'ATSB-U5': 'ATSB debris examination update 5, 6 Oct 2016 - https://www.atsb.gov.au/sites/default/files/media/5773388/debris-examination-update-5_amended.pdf',
  'ATSB-N16': 'ATSB, MH370 search and debris examination update, 2 Nov 2016, pp. 13-20',
  GA: 'Tran et al. 2017, Geoscience Australia Record 2017/11 (Appendix G of ATSB, The Operational Search for MH370, 3 Oct 2017), doi:10.11636/Record.2017.011',
  DD: 'De Deckker, Appendix F of the same ATSB report',
  POUP: 'Poupin, 12 Aug 2015, SIR Appendix 2.6A (marine biologist report)',
  UNSW21: 'Mesaglio et al. 2021, Marine Biology; UNSW release - https://www.unsw.edu.au/newsroom/news/2021/02/could-a-common-barnacle-help-find-missing-persons-lost-at-sea-',
  ET21: 'Exner & Thompson, Debris Analysis: Article recovered at Jeffreys Bay, 7 Mar 2021 (independent)',
  GG22: 'Gibson & Godfrey, Debris Analysis - Main Landing Gear Trunnion Door Panel, 12 Dec 2022 (independent)',
  CT18: 'Changing Times, 30 Nov 2018 (press) - https://changingtimes.media/2018/11/30/mh370-next-of-kin-hand-over-debris-found-in-madagascar-to-malaysias-transport-minister/',
  CT25: 'Changing Times, 11 Dec 2025 (press) - https://changingtimes.media/2025/12/11/mh370-debris-discovery-refutes-deliberate-ditching-theory-investigators-say/',
  AR23: 'AirlineRatings, 13 Dec 2023 (press) - https://www.airlineratings.com/articles/new-forensic-mh370-report-confirms-debris',
};

// part: wing | wing fairing (flap support fairings) | stabiliser | fin | fuselage | engine | fairing | cabin | unknown. side: R | L | ? | cabin
const PIECES = [
  { id: 'item-01', part: 'wing', side: 'R', fouling: 'Lepas anatifera striata colony, up to 36 mm (SIR, POUP)', lepas_max_mm: 36,
    failure: 'hinge fittings fractured, leading-edge dents, trailing edge broken; probably at or near neutral at separation (ATSB-N16)', src: ['MOT18', 'SIR', 'POUP', 'ATSB-N16'] },
  { id: 'item-02', part: 'wing fairing', side: 'R', fouling: 'one juvenile Lepas (unsized), juvenile pearl oyster, bryozoans: weeks (GA)', organism_days: null,
    failure: 'not described', note: 'found Dec 2015, reported to the authorities in Mar 2016; the AP gives 30 Dec near Xai-Xai', src: ['MOT18', 'ATSB-U1', 'GA'] },
  { id: 'item-03', part: 'stabiliser', side: 'R', fouling: 'Lepas, vermetid Petaloconchus renisectus 8-12 months old, living on the part before beaching (GA)', organism_days: 240,
    failure: 'not described', src: ['MOT18', 'ATSB-U1', 'GA'] },
  { id: 'item-04', part: 'engine', side: '?', fouling: 'barnacles on the 23 Dec 2015 photograph; 66 attachment scars by Apr 2016 (GA); none sized',
    earliest_seen: '2015-12-23', earliest_seen_src: 'ATSB-U2 (photograph by S. Lueckhoff)', failure: 'not described', src: ['MOT18', 'ATSB-U2', 'GA'] },
  { id: 'item-05', part: 'cabin', side: 'cabin', fouling: '386 Lepas anatifa anatifera, 1.39-20.05 mm; GA: afloat at least 45-105 days, likely 45-50', lepas_max_mm: 20.05, organism_days: 45,
    failure: 'not described', src: ['MOT18', 'ATSB-U2', 'GA', 'DD'] },
  { id: 'item-06', part: 'engine', side: '?', failure: 'tension (laminate), core not crushed', note: 'right-hand cowl half of an unknown engine', src: ['MOT18', 'SIR', 'APP'] },
  { id: 'item-07', part: 'fairing', side: '?', failure: 'tension: fibres pulled, no kink, core not crushed', src: ['MOT18', 'APP'] },
  { id: 'item-08', part: 'wing fairing', side: '?', side_inferred: 'L', failure: 'tension: fibres pulled out, no excessive crush', note: 'No. 1 fairing is on the left wing by numbering; not stated in the report', src: ['MOT18', 'APP'] },
  { id: 'item-09', part: 'wing', side: 'L', failure: 'tension: fibres pulled, no kink, core not crushed', src: ['MOT18', 'APP'] },
  { id: 'item-10', part: 'wing', side: 'L', failure: 'not analysed', note: 'date 8 or 10 May 2016 (SIR / MOT18)', src: ['MOT18', 'SIR', 'ATSB-U5'] },
  { id: 'item-11', part: 'cabin', side: 'cabin', failure: 'not described', src: ['MOT18', 'SIR'] },
  { id: 'item-12', part: 'unknown', side: '?', failure: 'tension: laminate pulled out, core not crushed', note: 'the SIR slides list it as not identifiable', src: ['MOT18', 'APP'] },
  { id: 'item-15', part: 'wing', side: 'R', failure: 'net tension along fastener holes; fasteners torn out', src: ['MOT18', 'APP'] },
  { id: 'item-16', part: 'cabin', side: 'cabin', failure: 'none noted', src: ['MOT18', 'APP'] },
  { id: 'item-18', part: 'fuselage', side: 'R', failure: 'tension: fibres pulled, no kink; intact at the hinge edge', src: ['MOT18', 'APP', 'GG22'] },
  { id: 'item-19', part: 'wing', side: 'R', failure: 'flap retracted at separation (ATSB-N16); seal pan punctured from outside', note: 'date 20 or 21 Jun 2016', src: ['MOT18', 'ATSB-U3', 'ATSB-N16'] },
  { id: 'item-20', part: 'fairing', side: 'R', failure: 'tension: fibres pulled away, no kink', src: ['MOT18', 'APP'] },
  { id: 'item-22', part: 'fin', side: 'R', failure: 'compression: inner skin fractured, internal laminate squashed, outer skin buckled', src: ['MOT18', 'APP'] },
  { id: 'item-26', part: 'wing', side: 'R', failure: 'tension overload of the hinge fitting', src: ['MOT18', 'APP'] },
  { id: 'item-27', part: 'wing fairing', side: 'R', failure: 'fastener pull-through, bracket broken with twist', src: ['MOT18', 'APP'] },
  { id: 'item-31', part: 'cabin', side: 'cabin', failure: 'shattered floor panel, inserts ripped off (independent and press accounts only)', note: 'found between late 2016 and late 2017', src: ['MOT18', 'CT18'] },
];
// pieces never examined by the investigation (photographs and independent reports only); not in any model here
const UNEXAMINED = [
  { id: 'X-1', item: 'Right inboard spoiler fragment (No. 8 or 9)', found: '2020-08', place: 'Ferreira Town, Jeffreys Bay, South Africa', lat: -34.041, lon: 24.91, side: 'R',
    status: 'photographs only; South African CAA took custody', claim: 'separated at the rear-spar attachments, consistent with spanwise flexing of the right wing', src: ['ET21'] },
  { id: 'X-2', item: 'Leading-edge fragment ("NO STEP 2")', found: 'unknown (reported Dec 2025)', place: 'near Evatra, south-east Madagascar', lat: -25, lon: 47, side: 'R (claimed)',
    status: 'photo assessment only', claim: 'right-wing inboard leading-edge panel', src: ['CT25'] },
  { id: 'X-3', item: 'Panel, possibly left main landing gear trunnion door ("Tataly")', found: '2017-03', place: 'Antsiraka South Beach, Madagascar', lat: -16.862, lon: 49.726, side: 'L (claimed)',
    status: 'independent report; barnacles when found, not sized', claim: 'four punctures from the inside', src: ['GG22'] },
  { id: 'X-4', item: 'Panel ("BrokenO")', found: '2019', place: 'Madagascar', lat: null, lon: null, side: '?', status: 'independent report, not read here', claim: 'highly likely from MH370', src: ['AR23'] },
];

const DAY = 864e5, T0 = Date.UTC(2014, 2, 8);
const tierOf = c => { const k = Object.keys(TIER).find(t => (c || '').toLowerCase().startsWith(t)); return k || 'likely'; };
const rows = PIECES.map(p => {
  const d = LE.debris.find(e => e.id === p.id); if (!d) throw new Error('not in likely-estimates: ' + p.id);
  const tier = tierOf(d.classification), daysFound = Math.round((Date.parse(d.found) - T0) / DAY);
  const fromLepas = p.lepas_max_mm ? Math.ceil(p.lepas_max_mm / LEPAS_MAX_MM_DAY) : null;
  const afloatMin = Math.max(fromLepas || 0, p.organism_days || 0) || null;
  const lastDate = p.earliest_seen || d.found, daysLast = Math.round((Date.parse(lastDate) - T0) / DAY);
  return { id: p.id, item: d.item, place: d.place, country: d.country, lat: d.lat, lon: d.lon,
    tier, tier_weight: TIER[tier], found: d.found, ...(d.found_precision ? { found_precision: d.found_precision } : {}),
    earliest_seen: p.earliest_seen || null, ...(p.earliest_seen_src ? { earliest_seen_src: p.earliest_seen_src } : {}),
    arrival_upper_bound_day: daysLast, arrival_upper_bound_gain_days: daysFound - daysLast,
    part: p.part, side: p.side, ...(p.side_inferred ? { side_inferred: p.side_inferred } : {}),
    fouling: p.fouling || 'none recorded', lepas_max_mm: p.lepas_max_mm || null, afloat_min_days: afloatMin,
    afloat_min_basis: afloatMin ? (fromLepas && fromLepas >= (p.organism_days || 0) ? `${p.lepas_max_mm} mm / ${LEPAS_MAX_MM_DAY} mm per day` : `organism age (GA)`) : null,
    afloat_bound_slack_days: afloatMin ? daysLast - afloatMin : null,
    failure: p.failure, ...(p.note ? { note: p.note } : {}), sources: p.src };
});
// side tally: external pieces with a stated side; wing+stabiliser only for the binomial check
const ext = rows.filter(r => r.side !== 'cabin');
const tally = { right: ext.filter(r => r.side === 'R').map(r => r.id), left: ext.filter(r => r.side === 'L').map(r => r.id), undetermined: ext.filter(r => r.side === '?').map(r => r.id), cabin: rows.filter(r => r.side === 'cabin').map(r => r.id) };
const binom2 = (k, n) => { const C = (n, k) => { let c = 1; for (let i = 1; i <= k; i++) c = c * (n - k + i) / i; return c; }; let p = 0; for (let i = 0; i <= Math.min(k, n - k); i++) p += C(n, i); return Math.min(1, 2 * p / 2 ** n); };
const wingR = rows.filter(r => r.side === 'R' && ['wing', 'wing fairing', 'stabiliser'].includes(r.part)).length, wingL = rows.filter(r => r.side === 'L' && ['wing', 'wing fairing', 'stabiliser'].includes(r.part)).length;
const sideTest = {
  all_external: { right: tally.right.length, left: tally.left.length, p_two_sided: +binom2(tally.left.length, tally.right.length + tally.left.length).toFixed(4) },
  wing_flap_fairing_stabiliser: { right: wingR, left: wingL, p_two_sided: +binom2(Math.min(wingR, wingL), wingR + wingL).toFixed(4) },
  with_item08_left: { right: tally.right.length, left: tally.left.length + 1, p_two_sided: +binom2(tally.left.length + 1, tally.right.length + tally.left.length + 1).toFixed(4) },
  note: 'two-sided binomial test of equal shedding from both sides; a test of the counts only. Right and left pieces may differ in number, size and buoyancy.',
};
const failure = {};
for (const r of rows) { const m = /^tension|net tension/.test(r.failure) ? 'tension / fibre pull-out' : /^compression/.test(r.failure) ? 'compression' : /pull-through/.test(r.failure) ? 'fastener pull-through' : /^not|^none/.test(r.failure) ? 'not described' : 'other (see row)'; (failure[m] = failure[m] || []).push(r.id); }
const tiers = Object.fromEntries(Object.keys(TIER).map(t => [t, rows.filter(r => r.tier === t).map(r => r.id)]));
const out = { built: new Date().toISOString().slice(0, 10), script: 'src/debris-catalogue.js', lepas_max_growth_mm_per_day: LEPAS_MAX_MM_DAY, tier_weights: TIER,
  pieces: rows, unexamined: UNEXAMINED, tiers, side_tally: tally, side_test: sideTest, failure_modes: failure, sources: SOURCES };
fs.writeFileSync(S('debris-catalogue.json'), JSON.stringify(out, null, 1) + '\n');
console.log('tiers', JSON.stringify(Object.fromEntries(Object.entries(tiers).map(([k, v]) => [k, v.length]))));
console.log('side', JSON.stringify(sideTest));
console.log('failure', JSON.stringify(Object.fromEntries(Object.entries(failure).map(([k, v]) => [k, v.length]))));
for (const r of rows.filter(r => r.afloat_min_days || r.earliest_seen)) console.log(r.id, 'afloat>=', r.afloat_min_days, r.afloat_min_basis || '', 'slack', r.afloat_bound_slack_days, 'earlier by', r.arrival_upper_bound_gain_days);
