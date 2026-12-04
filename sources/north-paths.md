# What if MH370 went north? (timing only)

The owner's question (4 December 2026): suppose the aircraft turned north after it left radar, and the data that says
"south" is wrong. Where on the arcs would it have been, and which way would it have flown?

**Short answer:** the satellite *timing* (BTO, the arcs) alone also fits a northern route, though less well than the
southern one. The northern route runs up the Bay of Bengal, over Bangladesh / eastern India, Nepal and western Tibet, and ends in
southern Kazakhstan at 00:19 UTC. It is the satellite *frequency* (BFO), the radar silence and the debris that rule it
out. The map layer **"If it went north (timing only)"** shows it, off by default.

## Method

`src/north-paths.js`, on the same flight model as the main route fit (`src/flight-paths.js`, `sources/flight-paths.md`):

- from the last radar point (18:22 UTC), one turn at any time between 18:25:30 and 19:30, then a steady autopilot mode
  (LNAV great circle, constant true track, constant magnetic track or constant magnetic heading) at constant speed;
- the new track may point anywhere from west-north-west through north to east-north-east (280-430°);
- fitted to the 7 BTO timings only: the BFO is given no weight on purpose; FL350, no wind (the ERA5 winds here
  cover only the southern Indian Ocean);
- a grid search, then a simplex refinement of the best starts, per mode;
- for a fair comparison, the same timing-only fit pointing south (150-215°), `node src/north-paths.js --south`.

## Results

| Mode | Turn (UTC) | Track | Speed (kt) | χ² (BTO) | 00:19 UTC |
|---|---|---|---|---|---|
| LNAV | 18:40:33 | 337.7° | 430 | 19.95 | 44.28°N, 73.7°E |
| LNAV | 18:53:53 | 340.7° | 424 | 24.1 | 43.57°N, 76.91°E |
| CTT | 18:43:29 | 338.9° | 408 | 25.48 | 43.36°N, 78.03°E |
| CMT | 18:43:38 | 340.6° | 398 | 27.29 | 42.91°N, 79.67°E |
| CMH | 18:43:38 | 340.6° | 398 | 27.29 | 42.91°N, 79.67°E |

The same fit pointing south: best χ² **11** (LNAV, turn 18:44:53, track 184°, 479 kt, ending 36.69°S, 90.69°E).
So the timing alone already prefers the south: χ² 19.95 against 11 on 7 timings with 4 fitted numbers. Both are high
because there is no wind in this fit, so the gap is a hint, not proof; the timing alone does not rule the north out.

Where the best northern and southern fits meet each arc (residuals: BTO in µs, data scatter about 29 µs; BFO in Hz,
data scatter about 7 Hz, *not fitted*):

| Handshake | North | BTO | BFO | South | BTO | BFO |
|---|---|---|---|---|---|---|
| 19:41:03 | 14.46°N, 91.03°E | -42 | 73 | 0.19°N, 93.65°E | -29 | -7 |
| 20:41:05 | 21.05°N, 88.04°E | 70 | 63 | 7.76°S, 93.1°E | 45 | 1 |
| 21:41:27 | 27.62°N, 84.77°E | 30 | 31 | 15.76°S, 92.52°E | 28 | 0 |
| 22:41:22 | 34.05°N, 81.11°E | -89 | -12 | 23.7°S, 91.9°E | -66 | -1 |
| 00:11:00 | 43.41°N, 74.43°E | 16 | -75 | 35.57°S, 90.81°E | 11 | 0 |
| 00:19:29 | 44.28°N, 73.7°E | 65 | (descent) | 36.69°S, 90.69°E | 52 | (descent) |

## Why it is ruled out

1. **The frequency (BFO).** With the timing fixed, the northern route misses the measured frequency by 31-73 Hz at
   19:41-21:41 and 75 Hz at 00:11; the southern route stays within 7 Hz. A northbound aircraft moving away from the
   satellite (over the equator at 64.5°E) would shift the frequency the other way. This is the evidence Inmarsat and
   the ATSB used in March 2014 to choose the south.
2. **Radar.** The route crosses the Bay of Bengal coast, India, Nepal, China and Kazakhstan, all with military radar.
   No country reported an unidentified aircraft (see the layers "Radars around the route" and "Airspace borders").
3. **Debris.** 19 pieces confirmed or likely from MH370 washed up in the western Indian Ocean (Réunion, Mozambique,
   Madagascar, Mauritius, Tanzania, South Africa) from July 2015. They cannot have come from Central Asia.

## Files

- `src/north-paths.js` (the fit), `sources/north-paths.json` (all fits with positions and residuals at every handshake,
  and `south_reference`), `layers/north-paths.geojson` (the layer: every northern fit as a dashed line, the best one bolder,
  and the best fit's position at handshakes 2-7).
