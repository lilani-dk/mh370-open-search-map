# Our suggestion: where to look next

*Frederik Lilani and Claude. First published 30 November 2026; re-evaluated the same day against everything in this repository
and the published work. Our assessment, not an official estimate.*

## The suggestion

1. **First: 35.3–36.1°S, 92.6–93.5°E**, about 4,300 km² east of the 7th arc (layer `our-suggestion`). **Starting point
   35.69°S 93.03°E**, 63 km (34 NM) east of the arc. Unchanged by the re-evaluation.
2. **Second: the unsearched northern end of the arc, about 25.5–26.3°S** (near 26.2°S 101.1°E). Only the drift evidence
   supports it, and the satellite analysis does not.
3. **A targeted re-check: the steep slope at 34.52°S 93.84°E** (layer `steep-patches`, #1), if Ocean Infinity's 2025–26
   work did not cover it.

## The evidence, weighed

| Evidence | What it says | Weight we give it |
|---|---|---|
| Satellite timing and frequency data (DST Group) | ~33–39°S, peak near 38°S; 99% within 25 NM of the arc | Strong. It is the core data, but it says nothing about the end of flight. |
| End of flight (BFO at 00:19, flap position) | ATSB: a fast, uncontrolled descent, ending close to the arc. Blelly & Marchand and the Independent Group argue for a glide further out | Disputed. Both are kept as published estimates. |
| Drift: CSIRO (2017) | ~35.6°S, using real-flaperon tests, the Pleiades image objects and the 2014 aerial search | Strong but not reproducible: its search-effort data and Pleiades object list are not public |
| Drift: Nesterov (2018, peer-reviewed) and our open model (`sources/drift.md`) | 25.5–30.5°S and 25.5–32°S, from the debris finds | Real but disputed. Drift studies disagree, and the north is largely searched already |
| 2014 aerial search | ATSB/CSIRO: from 28 March it "effectively ruled out impacts between about 26°S and 32.5°S" | Moderate. Stated by ATSB/CSIRO, but the area data is not public |
| 2014–17 sonar search | 120,604 km² at 33–39.5°S, >95% detection, lower on steep seabed (`sources/terrain.md`) | Strong |
| Ocean Infinity 2018 | Sites cover ~26.3–36.4°S near the arc; detection assumed 80% | Moderate; no coverage data published |
| Ocean Infinity 2025–26 | 7,571 km² searched in 28 days, no map. Satellite night lights show one ship working 34.1–34.7°S, 94.1–94.9°E in January 2026 (`sources/satellite-tests.md`) | Partial. It probably searched northeast of our area |
| WSPR radio claims | Our pre-registered blind test: no signal (AUC 0.5011) | None |
| Contrails, 7 March 2014 | No contrail from any aircraft is visible, so the method cannot help | None |

## How we got the area

1. Every published end-point estimate goes on one grid, one vote each (`src/residual.js`, `sources/residual-config.json`):
   - DST Group satellite analysis;
   - CSIRO drift;
   - **Nesterov (2018) drift, new in the re-evaluation**;
   - Independent Group (2020);
   - Blelly & Marchand (2023).
2. Each cell is reduced by how well it was searched:
   - 2014–17: 95%, lowered to 80% on the steepest 2,510 km², where the ATSB rated complex seabed at 50–90%;
   - 2018: an assumed 80%.
3. The model is rerun with 11 sets of assumptions (`src/cases.js`). The area is where the top half of what is left falls in at
   least 80% of them (9 of 11; `src/suggestion.js`).

## Why the first area holds

- **Almost unsearched.** 2% of it lies inside the 2014–17 coverage and 2% inside the 2018 sites.
- **Several independent lines meet here:**
  - CSIRO's drift (35.6°S 92.8°E);
  - Blelly & Marchand's glide (35.70°S 93.03°E);
  - the southern satellite-data band.
- **Robust.** The centre of the top-half area stays at about 35.8°S 93.05°E in 14 of the 15 cases in `sources/sensitivity.md`,
  including all terrain cases and the case without Nesterov. Only the satellite analysis used alone moves it (to 38.0°S 88.3°E).
- **Adding Nesterov's estimate does not move it.** Ocean Infinity's 2018 sites already covered most of the 25.5–30.5°S band near
  the arc, so most of that estimate has been searched.

## What could make it wrong

- **The 2025–26 search may have covered it.** 63% of the area is inside the zone Ocean Infinity described for 2025–27. The ship
  lights point to January 2026 work about 120 km to the northeast, but moon and cloud hide many nights, and the March 2025 days
  are mostly unobserved.
- **It leans on two contested inputs:**
  - CSIRO's drift result assumes some March 2014 Pleiades objects were aircraft debris, which was never confirmed;
  - the glide scenario is disputed.
  If the plane came down fast near the arc, as the ATSB concluded, gaps along the arc matter more than this area.
- **The drift studies disagree.** If the debris-only models (Nesterov, ours) are right, the plane is further north. Then the
  unsearched 25.5–26.3°S end, or gaps in the 2018 sites, become the places to look.
- **Our assumptions:** the 80% detection rate for 2018, the placement of the ATSB's lower-detection areas on the steepest
  seabed, and drawing CSIRO's estimate as a circle.

## What would settle it

1. **Ocean Infinity or Malaysia publish where they searched in 2025–26.** This tells at once whether the first area is still
   open. The daily ship track (planned for the map) will show it with a few days' delay.
2. **CSIRO publishes the 2014 surface-search areas and search effort** (their data collection csiro:22476 is empty so far). That
   would let anyone test the drift question.
3. **Search order:** the first area if it is still open; then the steep slope at 34.52°S 93.84°E; then the 25.5–26.3°S end of the
   arc.

Everything above can be rerun: `node src/slope.js && node src/suggestion.js`.
