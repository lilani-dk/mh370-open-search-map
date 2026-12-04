# What if it circled after 19:41? (owner's question, 4 December 2026)

A follow-up to `sources/loiter-turn.md` (a hold before the turn south). Here the aircraft turns south as in the main fit,
and circles over one spot for a while **after** the 19:41 handshake (arc 2), then flies on.

**Short answer:** holds of 15 to 45 minutes fit the satellite data. Holds of 60 minutes or more do not. The holds that fit fall
between about 19:42 and 20:51 UTC, a little south of the equator west of Sumatra, and they end the flight further north on the 7th arc
than no hold (31.8-35.5°S against 38.18°S). The 15-minute hold even fits better than no hold, but it has two more
numbers to tune (when the hold starts, and the track after it) and one value fewer to match (the 20:41 frequency falls inside the
hold), so that is no evidence of a hold. The satellite data does not need one.

## Method

`src/hold-after.js`, on the same flight model as the main fit (`src/flight-paths.js`):

- one turn south between 18:25:30 and 18:39:53, then one steady autopilot mode (LNAV, CTT, CMT or CMH), as in the main fit;
  every satellite value is used, the 18:40 phone-call frequency included;
- a hold over one spot (drawn as a point: a holding pattern is a few km across) of a **held** length: 15, 30, 45, 60 or 90
  minutes, starting at a fitted time after 19:41 and ending at least 10 minutes before 00:19;
- after the hold the same mode and Mach again, with its track fitted again;
- a satellite timing (BTO) inside the hold is taken at the hold point; a frequency (BFO) inside the hold is left out (a
  circling aircraft points every way); ERA5 wind and temperature, FL350, BFO bias 150 Hz, BFO standard deviation 7 Hz.

## Results

| Hold | When (UTC) | Where | Route | Mach | χ² (values) | At 00:19 UTC |
|---|---|---|---|---|---|---|
| none |  |  | LNAV, turn 18:38:48, 187.1° | 0.834 | 6.96 (15) | 38.18°S, 88.1°E |
| 15 min | 20:36:26-20:51:26 | 6.9°S, 93.24°E | LNAV, turn 18:37:45, 184° then 173.9° | 0.745 | 1.11 (14) | 32.08°S, 96.32°E |
| 30 min | 19:44:22-20:14:22 | 3.41°S, 93.29°E | LNAV, turn 18:25:37, 194.5° then 181.5° | 0.808 | 3.33 (15) | 35.49°S, 92.32°E |
| 45 min | 19:42:03-20:27:03 | 2.54°S, 93.54°E | LNAV, turn 18:26:35, 193.5° then 174.8° | 0.774 | 8.7 (15) | 31.84°S, 96.57°E |
| 60 min | 19:53:00-20:53:00 | 0.78°S, 94.1°E | CMT, turn 18:39:53, 180.2° then 160.6° | 0.715 | 41.24 (14) | 23.13°S, 103.07°E |
| 90 min | 19:42:03-21:12:03 | 0.07°S, 94.26°E | LNAV, turn 18:29:16, 189° then 132.9° | 0.6 | 157.24 (14) | 11.92°S, 107.31°E |

## What it does not say

- Why anyone would circle there; that there was a hold. With two extra numbers to tune, a better fit is easy to get.
- The hold as a fixed point; holds at more than one place; a change of height or speed for the hold (it would burn fuel
  faster, which the fixed end time at 00:19 does not check).

## Files

- `src/hold-after.js` (the fit), `sources/hold-after.json` (every fit, with positions and residuals at each handshake),
  `layers/hold-after.geojson` (the layer "If it circled after 19:41", in What if, off by default: one line per hold length,
  light to dark green, grey dashed for no hold, a dashed ring at the hold, and a dot where each is at 00:19 UTC).
