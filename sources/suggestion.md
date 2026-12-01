# Our suggestion: where to look next

*Frederik Lilani and Claude. First published 30 November 2026; re-evaluated the same day against everything in this repository,
the published work and the search ships' AIS. Our assessment, not an official estimate.*

## The suggestion

1. **First: 35.25–36.18°S, 92.51–93.59°E**, about 3,900 km² east of the 7th arc (layer `our-suggestion`). **Starting point
   35.73°S 92.99°E**, 63 km (34 NM) east of the arc. Essentially where it was before the re-evaluation; the parts the 2025–26
   ships worked over are now taken out.
2. **Second: the unsearched northern end of the arc, about 25.5–26.3°S** (near 26.2°S 101.1°E). Only the drift evidence
   supports it, and the satellite analysis does not.
3. **A targeted re-check: the steep slope at 34.52°S 93.84°E** (layer `steep-patches`, #1). The AIS shows no ship activity within
   15 km of it in 2025–26.

## The evidence, weighed

| Evidence | What it says | Weight we give it |
|---|---|---|
| Satellite timing and frequency data (DST Group) | ~33–39°S, peak near 38°S; 99% within 25 NM of the arc | Strong. It is the core data, but it says nothing about the end of flight. |
| End of flight (BFO at 00:19, flap position) | ATSB: a fast, uncontrolled descent, ending close to the arc. Blelly & Marchand and the Independent Group argue for a glide further out | Disputed. Both are kept as published estimates. |
| Drift: CSIRO (2017) | ~35.6°S, using real-flaperon tests, the Pleiades image objects and the 2014 aerial search | Strong but not reproducible: its search-effort data and Pleiades object list are not public |
| Drift: Nesterov (2018, peer-reviewed) and our open model (`sources/drift.md`) | 25.5–30.5°S and 25.5–32°S, from the debris finds | Real but disputed. Drift studies disagree, and the north is largely searched already |
| 2014 aerial search | ATSB/CSIRO: from 28 March it "effectively ruled out impacts between about 26°S and 32.5°S" | Moderate. Stated by ATSB/CSIRO, but the area data is not public |
| 2014–17 sonar search | 120,604 km² at 33–39.5°S, >95% detection, lower on steep seabed (`sources/terrain.md`) | Strong |
| Ocean Infinity 2018 | Sites cover ~26.3–36.4°S near the arc; detection assumed 80%. AIS (layer `oi-2018-ship`) matches the weekly site schedule and shows extra work at 24.9–25.9°S on 30 May–7 June 2018, just north of our second candidate (covers 0–10% of it) | Moderate; no coverage data published |
| Ocean Infinity 2025–26 | 7,571 km² searched, no map. **AIS (Global Fishing Watch):**<br>- ARMADA 78 06 worked 35.2–36.5°S, 92.1–93.7°E on 11–28 March 2025<br>- ARMADA 86 05 worked 34.0–35.5°S, 93.6–95.0°E from 31 Dec 2025 to 23 Jan 2026, matching our satellite night lights (layer `oi-2025-ship`) | Strong for where the ships were. Approximate for what was searched: ship track + 5 km, calibrated to the reported total |
| WSPR radio claims | Our pre-registered blind test: no signal (AUC 0.5011) | None |
| Contrails, 7 March 2014 | No contrail from any aircraft is visible, so the method cannot help | None |

## How we got the area

1. Every published end-point estimate goes on one grid, one vote each (`src/residual.js`, `sources/residual-config.json`):
   - DST Group satellite analysis;
   - CSIRO drift;
   - Nesterov (2018) drift;
   - Independent Group (2020);
   - Blelly & Marchand (2023).
2. Each cell is reduced by how well it was searched:
   - 2014–17: 95%, lowered to 80% on the steepest 2,510 km², where the ATSB rated complex seabed at 50–90%;
   - 2018: an assumed 80%;
   - 2025–26: an assumed 80% inside the AIS-derived footprint.
3. The model is rerun with 12 sets of assumptions (`src/cases.js`). The area is where the top half of what is left falls in at
   least 80% of them (10 of 12; `src/suggestion.js`).

## Why the first area holds

- **Mostly unsearched.** 3% of it lies inside the 2014–17 coverage, 3% inside the 2018 sites and 8% inside the 2025–26 ship
  footprint.
- **Several independent lines meet here:**
  - CSIRO's drift (35.6°S 92.8°E);
  - Blelly & Marchand's glide (35.70°S 93.03°E);
  - the southern satellite-data band.
- **Robust.** The centre of the top-half area stays at about 35.8°S 93.0–93.2°E in 15 of the 16 cases in
  `sources/sensitivity.md`. That includes all terrain cases, the case without Nesterov and the case without the 2025–26
  footprint. Only the satellite analysis used alone moves it (to 38.0°S 88.3°E).
- **Adding Nesterov's estimate does not move it.** Ocean Infinity's 2018 sites already covered most of the 25.5–30.5°S band near
  the arc.

## What could make it wrong

- **The 2025–26 search may have covered more of it than we can see.** The AIS shows ARMADA 78 06 working right next to it in
  March 2025. We approximate the searched area as the ship's track + 5 km, but AUVs can range further, and the sonar lines are
  not published.
- **It leans on two contested inputs:**
  - CSIRO's drift result assumes some March 2014 Pleiades objects were aircraft debris, which was never confirmed;
  - the glide scenario is disputed.
  If the plane came down fast near the arc, as the ATSB concluded, gaps along the arc matter more than this area.
- **The drift studies disagree.** If the debris-only models (Nesterov, ours) are right, the plane is further north. Then the
  unsearched 25.5–26.3°S end, or gaps in the 2018 sites, become the places to look.
- **The flaperon barnacle (checked 1 December 2026, `sources/barnacles.md`).** In our drift model, the few routes to Réunion
  whose sea temperatures match the published barnacle record come from 20–35°S; from 35–40°S, which includes the southern
  half of this area, almost none do. Weak: no route matches the record well, and the barnacle's age and calibration are
  disputed. But it leans against the far south, not towards it.
- **Our assumptions:** the 80% detection rates for 2018 and 2025–26, the placement of the ATSB's lower-detection areas on the
  steepest seabed, and drawing CSIRO's estimate as a circle.

## What would settle it

1. **Ocean Infinity or Malaysia publish where they searched in 2025–26.** This tells at once whether the first area is still
   open. Until then the daily AIS layer (`oi-2025-ship`) shows where the ships work, about 4 days behind. If they work over the
   first area in the 2026–27 season, the model drops it.
2. **CSIRO publishes the 2014 surface-search areas and search effort** (their data collection csiro:22476 is empty so far).
3. **Search order:** the first area if it is still open; then the steep slope at 34.52°S 93.84°E; then the 25.5–26.3°S end of the
   arc.

Everything above can be rerun: `node src/slope.js && node src/gfw-track.js && node src/suggestion.js`.
