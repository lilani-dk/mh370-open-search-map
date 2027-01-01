# What if the satellite light was MH370? (1 January 2027)

In December 2026 Bobby Ulich and Fredrik Bodin proposed a single light in the Suomi NPP VIIRS Day/Night Band as MH370.
It was seen at 18:55:37 UTC on 7 March 2014. Their position is 5.35385°N 94.21238°E, corrected for an aircraft at FL380;
at sea level it shows at 5.36855°N 94.12915°E. This is an **analyst claim, not official and not our estimate**. The
authors themselves call it a hypothesis supported by circumstantial evidence and do not rule out a passing ship.

**Short answer:** from the light, a constant true track of 186° or 187° fits the satellite timing rings. Both routes end
on the 7th arc near 37.4-37.9°S. That seabed, and the whole square the authors propose, was already covered by the
2014-17 sonar search. If the light was MH370 and the wreck is not inside that searched ground, what is left on the route
is a long glide past the searched edge, about 57 NM straight on, which meets our own SE-strip leads.

## Method

`src/light-route.js`, recomputing GitHub issue #2 (Nekoo1107) from this map's own layers:

- start at the light at 18:55:37 UTC;
- fly one constant true track (a rhumb line) of 184° to 188°;
- let the ground speed change linearly in time, and fit its start and end values;
- fit to handshake arcs 2-6 (`layers/handshake-arcs.geojson`, 35,000 ft) and the ATSB reference 7th arc
  (`layers/arc7.geojson`, 40,000 ft), minimising the RMS distance from the route's position at each handshake time to
  that arc;
- timing (BTO) only: no frequencies (BFO), wind, temperature or fuel, as in the issue.

The point drawn at the end of each route is where the fitted route is at 00:19:29, as in the issue. It lies 2-4 km from
the arc itself. The strict crossing of the arc is listed in `sources/light-route.json`.

## Results

| Track | RMS to arcs 2-7 | Ground speed, start to end | At 00:19:29 | Issue #2 | Apart |
|---|---|---|---|---|---|
| 184° | 17.9 km | 441 to 490 kt | 36.40°S 91.10°E | 36.40°S 91.10°E | 0.2 km |
| 185° | 12.1 km | 467 to 477 kt | 36.93°S 90.26°E | 36.93°S 90.26°E | 0.3 km |
| **186°** | **8.2 km** | 494 to 463 kt | **37.45°S 89.40°E** | 37.45°S 89.40°E | 0.4 km |
| **187°** | **10.2 km** | 521 to 449 kt | **37.94°S 88.51°E** | 37.94°S 88.51°E | 0.5 km |
| 188° | 16.7 km | 549 to 435 kt | 38.43°S 87.60°E | 38.43°S 87.60°E | 0.6 km |

The RMS values and speeds match issue #2; the end points agree within 0.6 km. Only 186° and 187° are drawn.

**Coverage** (`layers/atsb-2014-2017-all-coverage.geojson`):

- a 15 NM circle around each end point is 100% inside the 2014-17 sonar coverage;
- straight on from the 186° end point, coverage runs on for 57.5 NM (187°: 58.5 NM); within 20° either side its edge
  lies 46-90 NM away (187°: 47-91 NM);
- the authors' square, drawn as 90 x 90 km around 37.4°S 89.5°E, is 100% inside the coverage outline. Its corners were
  never published, so the drawn square is approximate. MH370 Map estimates about 99% side-scan coverage of the square.

**SE-strip leads** (`sources/combined.md`), from the 186° / 187° end points: #3 (38.70°S 88.94°E) 78 / 50 NM, #5
(38.18°S 89.82°E) 48 / 63 NM, #6 (38.96°S 88.46°E) 101 / 61 NM. All three lie outside the searched area. The leads come
from our combined model for other reasons. The light adds no evidence for them by itself.

**No line from the radar.** The refined 18:22:12 radar point (6.583°N 96.329°E) is 146 NM from the light, 33.4 minutes
earlier. That is about 263 kt in a straight line, far below cruise speed, so no line is drawn between them.

## Caveats

- GitHub issue #6 (Nekoo1107, a contributor's own test on 2023-2025 data): Boeing 777s seen side-on, as a southbound
  MH370 would have been, were detected by VIIRS in 34 of 168 passes (20%), and in 18 of 127 over sea (14%). The
  authors' "7 of 7" detections were all seen from behind or ahead.
- Ricardo Pinho's open audit gives a 12.6% chance that some light falls this close to a compatible route by
  coincidence (as cited in issue #2). The audit's "accept" label is a self-audit, not peer review.
- On 28 December 2026 the authors dropped their glide circle, and Ulich ranked 34.2°S ahead of 37.4°S.

## Sources

- B. Ulich and F. Bodin, case site: https://hay.works/case/mh370
- V. Iannello, Was MH370 detected by an Earth observation satellite?, 13 Dec 2026:
  https://mh370.radiantphysics.com/2026/12/13/was-mh370-detected-by-an-earth-observation-satellite/
- R. Pinho, audit: https://github.com/rpinho/mh370-ulich-viirs-dnb-audit-2026
- GitHub issues #2 and #6 of this repository (Nekoo1107)
- MH370 Map, 29 Dec 2026: https://mh370map.com/news/mh370-cabin-lost-pressure-twice-study
