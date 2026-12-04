# Does the drift answer depend on the current product? A drift ensemble

*Built 3 December 2026, CCMP wind members added 4 December 2026, by `node src/drift-ensemble.js` -> `sources/drift-ensemble.json`. A model study, not a finding. The
default drift run (`drift.md`), the combined model and the dated forecast are unchanged.*

**Question.** The drift test (`drift.md`) runs virtual debris from the 7th arc on one current product (OSCAR) and one wind
(MERRA-2), and finds that the 19 placed finds are best explained by a start near 26-27°S, far north of where the satellite
data and the searches point. The global sensitivity study (`global-sensitivity.md`) found the drift is the only input that
moves the north share by itself. Is that answer a property of OSCAR? This study reruns the same test on other free current
products and weighs each by how well it moves real drifting buoys.

## Method

- **Members.** The same particles, finds, windage mix (0.5, 1.5 and 2.5 % of the 10 m wind), random walk and scoring as
  `drift.md`, on each current product:

  | Member | Currents | Source |
  |---|---|---|
  | OSCAR | OSCAR v2 final, 0.25°, daily, top-30 m mean incl. Ekman flow | NASA PO.DAAC |
  | BRAN2020 | Bluelink reanalysis, daily mean at 2.5 m, 0.1° (every third point used, 0.3°) | CSIRO / Bureau of Meteorology, NCI THREDDS |
  | HYCOM | GOFS 3.1 surface, 12:00 UTC daily, 1/12° (every third point) | HYCOM consortium |
  | + CCMP wind | CCMP v3.1 10 m wind (satellite winds blended with ERA5, 0.25°, 6-hourly; every second point used) in place of MERRA-2, on each current product | Remote Sensing Systems, NASA PO.DAAC |

  ERA5 Stokes drift (wave-driven drift) and ERA5 wind were requested from the Copernicus Climate Data Store but had not
  been delivered when this was written (the queue allows one request at a time); they are not in the ensemble.

  OSCAR uses the 19-find run (`drift-results-item31.json`), so every member scores the same finds.
- **Weights from real buoys.** Each member also runs `src/drift-test.js`: virtual particles start where a NOAA drifting buoy
  was in 2014-16 and are compared with where the buoy went. Undrogued buoys (they have lost their sea anchor and float like
  debris) are scored at 90 and 180 days; skill = 1 - median error / median distance moved. Weight = (mean skill at the
  member's best windage)², normalised.
- **Variants.** Western Australian reporting effort (no MH370 debris was ever reported there) at full, quarter and zero
  weight; and each find weighted by how confidently it was identified (`debris-catalogue.md`).

## Results

### Members

| Member | Buoy skill, undrogued, 90 / 180 days (best windage) | Weight | Best start | 68 % interval | 20-25.5°S | 25.5-30°S | 30-33°S | 33-40°S |
|---|---|---|---|---|---|---|---|---|
| OSCAR | 0.41 / 0.34 (1 %) | 0.44 | 26.5°S | 30.5-25.75°S | 10 % | 60 % | 31 % | 0 % |
| BRAN2020 | 0.38 / 0.30 (1 %) | 0.36 | 26°S | 26.5-25.25°S | 18 % | 75 % | 8 % | 0 % |
| HYCOM | 0.26 / 0.24 (none) | 0.20 | 31.25°S | 31.5-30.5°S | 8 % | 1 % | 91 % | 0 % |
| OSCAR + CCMP wind | 0.40 / 0.33 (1 %) | 0.21 | 30.75°S | 31.5-27°S | 0.3 % | 21 % | 79 % | 0 % |
| BRAN2020 + CCMP wind | 0.38 / 0.30 (1 %) | 0.18 | 30.25°S | 31-26.25°S | 1.5 % | 37 % | 62 % | 0 % |
| HYCOM + CCMP wind | 0.28 / 0.21 (none) | 0.10 | 31.75°S | 31.75-30.25°S | 2 % | 8 % | 90 % | 0.1 % |

(Weights are over all six members; the first three rows show the three-member weights of the first run.)

- **The wind product matters more than the current product.** With CCMP winds instead of MERRA-2, OSCAR and BRAN2020 move
  their best start about 4° south, from 26-26.5°S to 30-31°S. The buoys cannot tell the two winds apart (skill within
  0.01), so both stay in the ensemble with equal standing.
- **All three current products put the start north of 33°S.** HYCOM is the furthest south, and it stops at 31°S.
- **HYCOM matches real buoys worst** (and is worse than no motion for drogued buoys at 90 days, skill -0.15). Its best buoy
  match has no windage at all, which fits a surface layer that already carries the wind-driven flow; it is a daily 12:00
  snapshot, so inertial motion is aliased into it. It gets the smallest weight.

### Ensemble

| Variant | Best start | 20-25.5°S | 25.5-30°S | 30-33°S | 33-36.5°S | 36.5-40°S |
|---|---|---|---|---|---|---|
| Skill-weighted, WA reporting full (default) | 30.75°S (68 %: 31.25-26°S; 95 %: 31.75-25°S) | 7 % | 39 % | 54 % | 0 % | 0 % |
| WA reporting a quarter | 30.75°S | 5 % | 38 % | 56 % | 0.3 % | 0 % |
| No WA term at all | 30.25°S | 5 % | 40 % | 54 % | 1 % | 0 % |
| Finds weighted by identification tier | 30.75°S | 10 % | 41 % | 49 % | 0 % | 0 % |

The first run, with three members on MERRA-2 wind only, had its best start at 26°S (12 % / 54 % / 34 % in the first three
bands).

- **Dropping the Western Australian "no finds" term** barely moves the best start now (it moved it from 26°S to 30.5°S in
  the first run), and leaves 33-40°S at 1 % at most. The absence of WA finds is not what keeps the drift away from the south.
- **Weighting finds by identification tier** changes nothing that matters (`debris-catalogue.md`).
- **Roy's earlier sighting** (23 December 2015 instead of 22 March 2016) leaves the OSCAR posterior identical
  (`debris-catalogue.md`).

## What the buoys say about windage

At every horizon the undrogued buoys are matched best with **1 % windage** (OSCAR skill 0.41 at 90 days, BRAN2020 0.38). At
2 % skill drops, and at 3 % it reaches zero or below at 180 days in both products. In the default run only the 2.5 % windage
class moves the best start south (to 31°S, `drift.md`); that is the class the buoys support least.

## Where the northern pull comes from

Each find's log-likelihood at a start of 26°S minus that at 37.5°S (positive = the find favours 26°S):

| Find | OSCAR | BRAN2020 | HYCOM |
|---|---|---|---|
| Item 1, Reunion (flaperon) | +1.06 | +1.46 | -0.28 |
| Item 5, Rodrigues | +1.34 | +0.56 | +0.64 |
| Item 8, Mauritius | +1.41 | +0.96 | +0.64 |
| Item 10, Mauritius | +1.17 | +0.49 | +0.51 |
| Items 11, 12, 15, Riake beach, Madagascar (same beach, same day) | +0.83 each | +0.69 each | +0.49 each |
| Item 19, Pemba, Tanzania | +0.49 | +0.62 | -0.26 |
| Item 27, Mpame, South Africa | +1.02 | +1.16 | +0.95 |
| Item 31, Sandravinany, Madagascar | +1.42 | +0.79 | +0.64 |
| Mozambique pieces (items 2, 3, 6, 7, 9, 22) | +0.2 to +0.8 | +0.6 to +1.1 | +0.5 to +1.3 |
| **All 19 finds** | **+14.2** | **+15.3** | **+12.8** |
| Western Australian term (reporting full) | +37.9 | +31.4 | +41.6 |

- **No single piece decides it.** Every find leans the same way by a similar small amount, in every product; only HYCOM's
  Reunion and Pemba terms lean slightly south. Removing any one piece moves the sum by at most 1.5 of about 14.
- **The size of the pull rests on treating the 19 finds as independent.** They are not quite: three pieces came from the
  same beach on the same day and enter three times, and pieces from one break-up travel together. Counting the Riake trio
  once lowers the sum by 1.0-1.7. A pull of about 14 log units still favours 26°S over 37.5°S by a factor of about a
  million; it would take discounting the finds roughly sevenfold before 37.5°S comes within a factor of 10.
- **The Western Australian term is larger still** at full reporting, because many particles from the southern arc reach the
  south-west Australian coast. With it at zero, the finds alone still keep 33-40°S below 1 %.

## What follows

- **The drift's verdict is a property of the finds, not of OSCAR.** Three independent current products and two
  independent winds, weighted by how well they move real buoys, all place the start at 26-32°S and give 33-40°S essentially nothing. The global sensitivity study
  was right to call the drift weight the third deciding input; this ensemble does not resolve it, it confirms the conflict.
- **The conflict is between methods, not data products.** The satellite data, the end-of-flight evidence, the searches and
  the sound all point to 33-40°S (`arc-likelihood.md`, `end-of-flight.md`, `hydro-reconcile.md`). The drift test, as
  built, points north with a strength that depends mostly on how independent the finds are taken to be. The combined model
  already handles this with a drift weight β below 1; the ensemble gives no reason to raise or lower it.
- **What could still move the drift answer:** a debris-specific windage and leeway angle measured on real replicas (CSIRO
  2016-17 did this for a flaperon; their results are published, but I found no release of the trajectories as data), coastline-resolving
  currents near the find beaches, and a model of how likely a piece is to be found and reported on each coast. None is
  available as free data today.

## Limits

- **Missing HYCOM days.** Three days (31 Dec 2014, 31 Dec 2015, 30 Sep 2016) are missing at the joins between HYCOM
  experiments; each borrows the nearest day.
- **Shared assumptions.** Every member uses the same finds, the same windage mix and the same scoring. The find dates are
  upper bounds; the test asks only whether a particle could have arrived by then.
- **Buoys are not debris.** Undrogued buoys are the closest free analogue, but each MH370 piece floats differently. The
  buoy test sets the weights, not the windage of each piece.
- **Coarse coasts.** No product resolves the beaches; arrival is counted within 50 km of the find.
