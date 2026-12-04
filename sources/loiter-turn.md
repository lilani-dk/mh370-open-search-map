# What if it circled before turning south? (owner's question, 4 December 2026)

A follow-up to `sources/late-turn.md`. There, a turn after about 18:50 stops fitting, because an aircraft that keeps flying
north-west is too far from the satellite by 19:41. Here it **circles (holds) over one spot** first, and then turns south.

**Short answer:** with a hold, a turn as late as 19:40 still fits the satellite data. The fit is somewhat worse the longer
the hold (χ² 5.93 for an 11-minute hold up to 15.58 for 52 minutes; turning at 18:35 with no hold and the same settings: 6.85,
on 14 values). Every hold starts at about 18:39-18:48, just west of where radar lost it, near 7.62-8.16°N, 93.09-94.2°E.
**The longer the hold, the further north the end on the 7th arc:** from 36.65°S (11 minutes) to 28.51°S (52 minutes).
A hold of 40-50 minutes puts the end at about 29-30°S, where the debris drift points (`sources/drift-*.md`), and north of
the 2014-17 search. This is why "loiter" scenarios have been proposed. The satellite data alone cannot tell a hold from
no hold: no timing falls inside it.

## Method

`src/loiter-turn.js`, on the same flight model as the main fit (`src/flight-paths.js`):

- from the last radar point (18:22 UTC) along airway N571 at a fitted speed, until a fitted time;
- then a hold over one spot (drawn as a point: a holding pattern is a few km across);
- the hold ends and the aircraft turns south at a **held** time: 18:50, 19:00, 19:10, 19:20, 19:30 or 19:40;
- then one steady autopilot mode (LNAV, CTT, CMT or CMH) to the end, track and Mach fitted, best mode kept;
- fitted to every satellite timing (BTO) and frequency (BFO) as in the main fit, except the 18:40 phone-call BFO: a
  circling aircraft points every way, so that value says nothing about the route; ERA5 wind and temperature, FL350,
  BFO bias 150 Hz, BFO standard deviation 7 Hz.

## Results

| Turn (UTC) | Hold from | Hold | Hold at | After the turn | Mach | χ² (14 values) | At 00:19 UTC |
|---|---|---|---|---|---|---|---|
| 18:50 | 18:39:14 | 11 min | 7.62°N, 94.2°E | LNAV 184° | 0.831 | 5.93 | 36.65°S, 90.67°E |
| 19:00 | 18:42:15 | 18 min | 7.81°N, 93.82°E | LNAV 181° | 0.824 | 7.4 | 35°S, 93.02°E |
| 19:10 | 18:44:38 | 25 min | 7.95°N, 93.52°E | CTT 178° | 0.819 | 8.84 | 33.36°S, 95.01°E |
| 19:20 | 18:46:17 | 34 min | 8.05°N, 93.31°E | CTT 175.3° | 0.816 | 10.46 | 31.74°S, 96.73°E |
| 19:30 | 18:47:24 | 43 min | 8.12°N, 93.17°E | CTT 172.7° | 0.814 | 12.69 | 30.13°S, 98.25°E |
| 19:40 | 18:48:00 | 52 min | 8.16°N, 93.09°E | CTT 170.3° | 0.814 | 15.58 | 28.51°S, 99.6°E |

## What it does not say

- Why anyone would circle there. A hold changes where the model ends; it is not evidence that there was one.
- The hold as a fixed point: a real holding pattern drifts with the wind and is a few km across, which changes little here.
- Only one hold and one turn. Holds elsewhere along the route, or after 19:41, are not tried.

## Files

- `src/loiter-turn.js` (the fit), `sources/loiter-turn.json` (every fit, with positions and residuals at each handshake),
  `layers/loiter-turn.geojson` (the layer "If it circled before turning south", in What if, off by default: one line per
  turn time, light to dark purple as it gets later, a dashed ring at the hold, and a dot where each is at 00:19 UTC).
