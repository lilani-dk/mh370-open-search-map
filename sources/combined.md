# Combined model: where could MH370 be, after every search? (DRAFT, not on the map)

*Built 1 December 2026 by `src/combined.js` -> `sources/combined.json` and the draft layer
`data/combined-leads-draft.geojson` (git-ignored). Nothing has been added to `index.html` or `layers/index.json`.
**This is a model, not a finding.** Every number below depends on stated assumptions, and the sensitivity runs show how
much. It is not an official estimate.*

**Question.** If we put this repository's own results on one map — our route fit, the end-of-flight kernels, the
drift and sighting evidence, and every search with its detection rate — where is the probability that is left? Are there
compact places (a few hundred km²) that stand out?

**Short answer.**

- **About 45 % of the modelled probability lies where no search has looked, or was missed by one** (P(missed by every
  search) = 0.446). The other 55 % was in ground that was searched, and the searches remove it.
- **What is left is spread thin, not concentrated.** The 50 % area is 68,600 km², the 80 % area 181,000 km². The best
  ~300 km² window holds 0.35 % of the total. The ten best hold 3.2 % together. **No single place stands out.**
- **Almost all of it is at 36.5-41°S (82 %), in two strips just outside the 2014-17 search width,** and at the
  unsearched south-west end of the arc (39.5-41°S). The strips are about 38 NM north-west and 50 NM south-east of the
  arc.
- **The leads are only as good as the end-of-flight kernel.** With the DSTG kernel (15 NM disc + 30 NM Gaussian tail),
  the tail spills past the searched width. With the narrower kernel the "What's left" model uses (sd 9.7 NM),
  P(missed) halves to 0.21, and the best lead is the south-west end of the arc (39.6°S 85.3°E, 2.2 %).
- **The south-west end of the arc, 39.5-39.9°S 85.2-85.7°E, is the most stable lead.** It stays in the top 10 in 30 of
  34 runs, and it is the best lead with the narrow kernel and with the manoeuvre switched off.
- **Sonar flag #33 does not rank.** Its density is 0.25 x the median 2014-17-searched cell even with the far-range
  band's lower detection rate (details below).

Figures: `combined-map.png`, `combined-along-arc.png`, `combined-stability.png` and `combined-sensitivity.png`
(`node src/combined.js --fig=<dir>`; the default dir `data/combined-fig/` is git-ignored).

## Inputs (all from this repository)

| Step | Input | File |
|---|---|---|
| Along-arc prior | Our route fit, four manoeuvre families x five modes, profile χ² by crossing latitude, BIC-weighted | `sources/flight-manoeuvre.json` (profiles to 41°S) |
| Route track at the arc (for a glide straight on) | Best-weighted profile fit at each latitude | same |
| End-of-flight kernels | DSTG no-pilot kernel; piloted glide 100 NM | `sources/glide-band.md`, `src/glide-band.js` |
| Drift | Our drift fit, posterior by arc latitude (includes no finds in WA) | `sources/drift-results.json` |
| 2014 aerial search | Chance the floating debris was missed on every traced day | `sources/aerial-2014.json` |
| French objects | Pléiades 12 "probably man-made" objects, share reachable from each latitude | `sources/sightings.json` |
| Weak factors | Flaperon barnacle temperature match; Perth Canyon silence | `sources/barnacle-match.json`, `sources/hydro-arc.json` (as `src/evidence.js`) |
| Searches | 2014-17 coverage + LPD; OI 2018 traced coverage; 2025-26 AIS proxy | as `src/residual.js` / `sources/residual-config.json` |
| Far-range band | Edges of the official deep-tow outline | `layers/atsb-2014-2017-deeptow-sss.geojson` |
| Sonar flags and contacts | Top 300 flags + triage of the top 40; GA's 43 Class 1/2 contacts | `sources/sonar-scan*.json`, `layers/sonar-contacts-2014-17.geojson` |

## Method

Every assumption is in the `CONFIG` object at the top of `src/combined.js`, each with a `why`. A JSON file on the
command line overrides any part of it.

### 1. Grid

- **Cells:** 0.02° (about 2.2 x 1.8 km), 80-108°E, 18-44°S, 1.8 million cells.
- **Alignment:** the same cells as `src/residual.js` inside its box (85-102°E, 24-42°S), so the searches are rasterised
  in exactly the same way.
- **Arc coordinates:** every cell gets its nearest point on the ATSB reference 7th arc (40,000 ft). That gives its arc
  latitude L and its signed distance d (+ = south-east).
- **Why a lat/lon grid:** a lat/lon grid near the arc was used instead of an (L, d) grid. It keeps the search layers and
  the sanity check exact.

### 2. Prior along the arc

- **Default, manoeuvre families BIC-weighted.** P(L) = Σ over families and modes of exp(−(χ²_profile(L) + k ln 15)/2).
  - This reproduces the factors in `flight-manoeuvre.json` to within 0.19 %.
  - Start points are every 0.05° from 20°S to **41°S**. The profiles reach 41°S, and the route prior is still high at
    40°S. Cutting at 40°S is a sensitivity run.
  - North of 25°S the route fit has no profile, so its prior is 0 there.
- **Variants:**
  - `route_only`: the manoeuvre switched off, family "none" only;
  - `published_marginal`: the published estimates of `residual-config.json` projected onto L, with our kernels;
  - `published_2d`: the published estimates exactly as `residual.js` builds them.

### 3. Across the arc: a mixture of end-of-flight kernels

prior(cell) = Σ_L w(L) [ u K_unpiloted,L + (1−u) K_piloted,L ], with each kernel normalised to 1.

- **No pilot (default `dstg`):** a uniform 15 NM disc, then a Gaussian with sd 30 NM, in all directions (Davey et al.
  2016, DSTG, p.95).
- **Piloted glide (default `ahead100`):** straight on along the route track at the arc, up to 100 NM, in a ±33 NM
  corridor, as `glide-band.js`.
  - The track is 181-195° at 35-40°S, so a glide ends south of the end point and mostly on the south-east side.
  - Variants: `any100` (any direction, ATSB 2015 "direction ... unknown"), `any140`, and a narrow no-pilot kernel `fpr`
    (sd 9.7 NM, as `residual.js`).
- **u = 0.85 (the weight of the no-pilot kernel) is an assumption.** It is the midpoint of 0.8-0.9.
  - Against a piloted end: the final BFOs gave descent rates the ATSB says "ruled out a controlled unpowered glide",
    and the flap was "most likely" retracted (ATSB 2017, p.101).
  - For it: supporters of a glide argue the aircraft could have recovered from the dive.
  - No published probability exists. Runs with u = 0.5, 0.7, 0.95 and 1 test it.

### 4. Evidence factors (functions of the cell's arc latitude L)

| Factor | Default | Form |
|---|---|---|
| Drift fit | on, β = 0.25 | (posterior(L)/max)^β |
| 2014 aerial search | on, POD 0.5 | P(missed on every traced day \| L), used as is |
| French Pléiades objects | on, q = 0.5 | (1−q) + q·share/max, as `evidence.js` |
| French radar box (COSMO-SkyMed) | off | same form, q = 0.5 |
| Barnacle | on | 0.5 + 0.5·share/best, per 2.5° band, as `evidence.js` (weak) |
| Perth Canyon sound | on | 0.5 where it should have been heard and was not, as `evidence.js` (weak) |

**Drift: no double counting, and why β = 0.25.**

- **No double counting.** `src/drift.js` started equal particles at every arc latitude, so its posterior is its
  likelihood under a flat prior in L. We multiply by it and divide nothing out.
- **Rounded zeros.** Rows rounded to 0 (south of about 35°S) are floored at 2.5e-6, half the rounding unit. With
  β = 0.25 that makes the factor a flat 0.054 at 35-41°S. So the drift weighs north against south, but it says nothing
  within the south. The floor is a choice; β = 0 and β = 1 bracket it.
- **β = 1 is the fit as published (the Evidence tab). β = 0.25 is an assumption that widens it:**
  - the 18 finds share the same currents, but the score treats them as independent;
  - the model's skill test shows errors of about 600 km after 6 months, while the debris drifted 16-24 months;
  - `drift.md` itself kept this fit out of the "What's left" model.
- **Overlap with the published estimates.** CSIRO and Nesterov are drift-based, and CSIRO also uses the Pléiades
  objects and the aerial search. So the `published_*` runs switch off drift, aerial and French, to avoid counting the
  same evidence twice.

### 5. Searches as non-detection

survive(cell) = Π over searches of (1 − POD x covered fraction), rasterised at 1/8 cell as in `residual.js`.

| Search | POD (assumption, source) |
|---|---|
| 2014-17 sonar | 0.95 (First Principles Review p.13) |
| 2014-17, steepest 2,510 km² (LPD) | 0.80 (ATSB 2017; LPD placed on the steepest covered seabed, as residual.js) |
| 2014-17 gaps inside the coverage | 0 (not covered; `atsb-2014-2017-gaps.geojson`, 822 km²) |
| **2014-17 far-range band, 100 m inside the outer edge of an outermost deep-tow line** | **0.5 (assumption)** |
| Ocean Infinity 2018, traced covered seabed | 0.8 (assumption) |
| OI 2018 north end of Site 4 (reported, not mapped) | off (as residual-config) |
| 2025-26 AIS ship-loiter proxy | 0.8 (assumption) |

**The far-range band, from the public swath outline.**

- **Why there is a band.** The ATSB relied only on the first 1,000 m of range for contact detection (Operational Search
  2017, pp.55, 61, 90), and the deep-tow swath reaches about 1,100 m.
- **Which edges count.** The edge of the official deep-tow outline (GA WFS) is the far edge of whichever line is
  outermost there. 7,514 km of edges, of which we keep 3,158 km (about 316 km² of band). We leave out:
  - 1,949 km on rings shorter than 10 km (data holes);
  - 333 km not running 25-75° (line ends and pixel steps; the lines run NE-SW);
  - 2,073 km where the band is also covered by AUV or SAS.
- **Check.** Flag #33 is 53 m inside this outline edge; the mosaic gives 65 m.
- **Limit.** The band is put into each 2 km cell as a fraction (edge length x 100 m). Within a cell, the model does not
  know where the band is.

### 6. Outputs

- **Posterior:** prior x evidence x survive, normalised.
- **Areas:** the 50/80/95 % highest-density areas.
- **Shares:** the share inside each campaign's coverage versus never searched.
- **Leads:** 8 x 10-cell windows (about 18 x 18 km, 303-314 km²), ranked by posterior mass and picked greedily.
  - Each lead centre is at least 50 km from the leads already picked. Without this rule, the top 10 are neighbouring
    windows of the same strip, with almost the same mass.
  - A lead counts as "kept" in a sensitivity run if one of that run's top 10 is within 30 km of it.

## Results (default)

| | prior x evidence | posterior (after searches) |
|---|---|---|
| inside 2014-17 sonar coverage | 54.7 % | 7.2 % |
| inside OI 2018 traced coverage | 4.2 % | 1.8 % |
| inside the 2025-26 proxy | 0.9 % | 0.5 % |
| **never searched** | 40.8 % | **90.6 %** |
| far-range band (within the 2014-17 coverage) | 0.07 % | 0.08 % |
| 2014-17 gaps | 0.18 % | 0.22 % |

- **P(missed by every search) = 0.446.** The searches removed 51.7 % (2014-17), 3.1 % (OI 2018) and 0.6 % (2025-26) of
  the prior x evidence, in that order.
- **50 / 80 / 95 % areas: 68,600 / 180,700 / 393,100 km².**
- **Along the arc** (share by arc latitude, 20-30 / 30-33 / 33-36.5 / 36.5-39.5 / 39.5-41.5°S):
  - prior 0 / 0.7 / 5.4 / 78.6 / 15.3 %;
  - after the evidence 0.2 / 1.6 / 17.6 / 68.1 / 12.5 %;
  - after the searches 0.3 / 2.1 / 16.0 / 53.6 / **28.0 %**.

  The searches push the probability to the unsearched south-west end.
- **Across the arc** (0-25 / 25-40 / 40-70 / 70-100 / >100 NM):
  - prior 48 / 23 / 24 / 5 / 0.2 %;
  - posterior 20 / 21 / **49** / 10 / 0.5 %.
- **The evidence factors move little.** French and aerial shift some weight to 34.5-36°S (17.6 % after the evidence,
  against 5.4 % before). The drift at β = 0.25 is flat across the south.

### The ten leads

All ten are **never searched** (2-7 km² of 2014-17 coverage at most) and lie at 37.1-39.7°S. None contains a triaged
sonar flag or an official contact. "Kept" = runs out of 34 in which a top-10 window lies within 30 km.

| # | Centre | Arc lat | From arc | Share | No-pilot share of its prior | Why it ranks | Nearest flag / contact | Kept |
|---|---|---|---|---|---|---|---|---|
| 1 | 37.92°S 87.08°E | 38.46 | 38 NM NW | 0.35 % | 100 % | DSTG kernel tail just outside the NW search edge, at the route-fit peak | #286 (not triaged) 35 km / FD0177 98 km | 29 |
| 2 | 39.22°S 87.98°E | 38.54 | 50 NM SE | 0.34 % | 67 % | Glide straight on (track ~188°) + kernel tail, outside the SE edge | #307 18 km / HH0023 59 km | 28 |
| 3 | 37.66°S 87.56°E | 38.19 | 38 NM NW | 0.34 % | 100 % | as 1 | #286 38 km / FE0006 70 km | 28 |
| 4 | **39.68°S 85.48°E** | 39.53 | 11 NM SE | 0.33 % | 83 % | **Next to the arc, past the SW end of all searches** (route prior still high at 39.5°S) | #232 21 km / FD0309 43 km | **30** |
| 5 | 38.96°S 88.46°E | 38.28 | 50 NM SE | 0.33 % | 70 % | as 2 | #148 28 km / FE0013 71 km | 28 |
| 6 | 38.18°S 86.60°E | 38.72 | 38 NM NW | 0.32 % | 100 % | as 1 | #103 38 km / FD0177 64 km | 28 |
| 7 | 39.48°S 87.50°E | 38.78 | 51 NM SE | 0.32 % | 64 % | as 2 | #26 (rock/geology) 12 km / HH0024 25 km | 25 |
| 8 | 37.40°S 88.04°E | 37.92 | 38 NM NW | 0.31 % | 100 % | as 1 | #267 47 km / FE0104 51 km | 22 |
| 9 | 38.70°S 88.94°E | 38.03 | 50 NM SE | 0.30 % | 73 % | as 2 | #157 22 km / FE0072 63 km | 21 |
| 10 | 37.12°S 88.52°E | 37.64 | 38 NM NW | 0.27 % | 100 % | as 1 | #105 28 km / FE0104 50 km | 21 |

**How to read the leads.**

- **They are samples of two strips plus the south-west end, not ten independent places.**
  - The NW strip (leads 1, 3, 6, 8, 10) exists only because of the DSTG kernel's 30 NM Gaussian tail beyond the
    searched width.
  - The SE strip (2, 5, 7, 9) adds the glide straight on.
  - Each window is about 13-16 x the average density over all cells with any probability, but the strip they sit on is much longer
    than ten windows.
- **Best window per arc-latitude band** (outside the top 10):
  - 33-36.5°S: 36.28°S 92.38°E, 40 NM NW, 0.21 %, 96 % unsearched. The band holds 16 % in all.
  - 30-33°S: 33.32°S 95.92°E, 0.03 %. The band holds 2.1 %.
  - 20-30°S: 0.01 %. The band holds 0.3 %.

### Flag #33 (34.357°S 93.317°E), computed honestly

- **Where it is.** Arc latitude 34.53°S, **28 km north-west of the ATSB reference arc**. That is 17.6 km from the
  sea-level arc, the figure `sonar-scan.md` quotes.
- **Search history.** The cell is also inside OI 2018 coverage; its cell survival is 0.20. Inside the band (POD 0.5,
  then OI 2018 at 0.8) survival is 0.10.
- **Its density, compared with the 30,653 cells that are at least half covered by 2014-17 sonar:**
  - the whole cell: 0.49 x the median (24th percentile);
  - the band itself: **0.25 x the median (11th percentile)**;
  - 0.43 x the density at the edge of the 95 % area, 0.03 x the edge of the 50 % area.
- **It is not in any lead.** At 34.4°S the route fit gives little prior. The posterior there comes mostly from the
  French-object factor, and OI 2018 then searched the area.
- **Why look at it anyway.** It remains a reason to ask GA for the full-resolution line. The model gives no extra
  reason to prioritise it.

## Sensitivity (34 runs; `sources/combined.json` → `sensitivity`)

| Run | P(missed) | never-searched share of posterior | 80 % area km² | Best window | Default leads kept |
|---|---|---|---|---|---|
| **Default** | **0.446** | 0.906 | 180,681 | 37.92°S 87.08°E (0.35 %) | 10 |
| w = 0.5 / 0.7 | 0.485 / 0.462 | 0.92 / 0.91 | 162,082 / 175,436 | 39.4°S 87.7°E (SE strip) | 4 / 6 |
| w = 0.95 / 1 | 0.435 / 0.430 | 0.90 | ~180,000 | 37.92°S 87.08°E | 8 / 6 |
| Glide any direction 100 / 140 NM | 0.460 / 0.478 | 0.91 / 0.92 | 193,803 / 250,258 | 37.92°S 87.08°E | 8 / 6 |
| **No-pilot kernel narrow (sd 9.7 NM)** | **0.215** | 0.77 | 95,404 | **39.58°S 85.34°E (2.2 %)** | **2** |
| Manoeuvre off (route only) | 0.473 | 0.93 | 108,233 | 39.68°S 85.48°E | 7 |
| Prior cut at 40°S | 0.429 | 0.90 | 167,290 | 37.92°S 87.08°E | 10 |
| Published estimates on the arc + our kernels | 0.522 | 0.87 | 261,251 | 34.46°S 92.52°E | 0 |
| Published estimates as residual.js | 0.326 | 0.67 | 54,160 | 35.80°S 93.00°E (4.2 %) | 0 |
| Drift off / β 0.1 | 0.446 / 0.445 | 0.92 / 0.91 | 153,716 / 161,489 | 37.92°S 87.08°E | 10 / 10 |
| Drift β 0.5 | 0.457 | 0.88 | 257,295 | 34.82°S 92.02°E | 6 |
| Drift β 1 (as published) | 0.571 | 0.85 | 142,887 | 30.24°S 98.64°E (1.2 %) | 0 |
| Aerial POD 0.25 / 0.75 / off | 0.454 / 0.439 / 0.462 | ~0.91 | 176,000-211,000 | 37.92°S 87.08°E | 8 / 10 / 8 |
| French off / q 0.8 / + radar | 0.448 / 0.441 / 0.443 | ~0.90 | ~178,000 | 37.92 / **34.88°S 91.96°E** / 34.88°S 91.96°E | 10 / 6 / 7 |
| Barnacle and sound off | 0.445 | 0.91 | 171,023 | 37.92°S 87.08°E | 10 |
| All evidence off | 0.456 | 0.92 | 138,264 | 37.92°S 87.08°E | 8 |
| 2014-17 POD 0.90 / 0.99 | 0.473 / 0.425 | 0.86 / 0.95 | 206,446 / 157,124 | 37.92°S 87.08°E | 10 / 10 |
| Steep-ground POD 0.6 | 0.448 | 0.90 | 181,272 | same | 10 |
| Far-range band POD 0 / 0.95 | 0.4462 / 0.4457 | 0.91 | ~180,700 | same | 10 / 10 |
| OI 2018 POD 0.6 / 0.95 | 0.453 / 0.440 | 0.89 / 0.92 | 184,150 / 174,611 | same | 10 / 10 |
| OI 2018 north Site 4 counted | 0.446 | 0.91 | 180,681 | same | 10 |
| OI 2025-26 POD 0.5 / 0.95 | 0.448 / 0.445 | 0.90 / 0.91 | ~180,000 | same | 10 / 10 |

**Lead stability** (runs out of 34 in which each lead stays in the top 10):

| Lead | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| Kept | 29 | 28 | 28 | **30** | 28 | 28 | 25 | 22 | 21 | 21 |

**What moves the answer.**

- **The no-pilot kernel width matters most.** Narrow (FPR, sd 9.7 NM) against wide (DSTG, 30 NM tail) moves P(missed)
  from 0.45 to 0.21. The NW-strip leads then disappear, and the south-west end of the arc becomes the clear top lead
  (2.2 % in one window).
  - The DSTG kernel is "indicative", and the 2016 simulations put the aircraft "likely within 15 NM".
  - So the strip leads should be read as an upper case.
- **Which prior you choose matters next.**
  - The published-estimates prior puts the best windows at 34.5-35.8°S, beside the OI 2018 and 2025-26 ground (CSIRO,
    Blelly-Marchand).
  - The full-strength drift fit (β = 1) puts them at 30-31°S.
  - Our route fit puts them at 37-40°S.
  - These are different answers, and none of the leads survives every choice.
- **The search PODs, the far-range band, the aerial POD and the weak factors hardly matter** (P(missed) within ±0.03;
  every default lead kept). The answer is set by where the prior puts its mass, not by how well each search detected.
- **The French objects at q = 0.8, or with the radar box,** lift a window at 34.9°S 92.0°E (NW of the arc, outside the
  2014-17 and OI 2018 coverage) to the top.

## Sanity check against `src/residual.js`

Same inputs (published 2-D prior, no evidence factors, no far-range band, same PODs):

| | this script | residual.js (`web/residual.json`) |
|---|---|---|
| Probability the searched area held | 0.6875 | 0.6875 |
| Removed: 2014-17 / OI 2018 / 2025-26 | 0.3756 / 0.2583 / 0.0537 | 0.3756 / 0.2583 / 0.0537 |
| 50 / 80 / 95 % areas km² | 11,629 / 54,285 / 137,539 | 11,625 / 54,029 / 138,311 |

- **The search arithmetic is identical.** The areas differ by less than 0.6 %: here they are counted as cells, while
  residual.js measures its contour polygons.
- **Why the default differs from "What's left"** (searched area held 0.554 against 0.6875):
  - Our prior is wider across the arc (DSTG kernel + 15 % glide against a 9.7 NM Gaussian), so more of it lies beyond the
    searched width.
  - It has almost no mass at the CSIRO, Blelly-Marchand and Nesterov points, which sit in the OI 2018 and 2025-26 ground.
    So OI 2018 removes 3 % here, against 26 % there.

## What this does and does not say

- **It is a null-ish result.** No compact unsearched place holds more than about 0.35 % (2.2 % with the narrow kernel).
  - With our route fit and kernels, the remaining probability lies in long strips beside the 2014-17 search and at its
    south-west end.
  - Under the narrow kernel, only 21 % of the prior x evidence survives the searches. **21 % of what is left lies inside
    the 2014-17 coverage (a miss there)**, which is ten times the best single lead. So a search miss is then a serious
    alternative to any new area. In the default run the share is 7 %.
- **The most robust lead is the south-west end of the arc, 39.5-39.9°S.** It is unsearched and right on the arc. It
  ranks in the top 10 in 30 of 34 runs and first in the narrow-kernel and route-only runs.
- **The strips 38 NM NW and 50 NM SE of the arc at 37-39.5°S** depend on the DSTG kernel's tail and on the glide
  assumptions.
- **What the model cannot do:**
  - It cannot weigh priors that disagree: our route fit (37-40°S), the open drift fit (25-32°S) and CSIRO and the French
    objects (35-36°S). The sensitivity table shows each.
  - It inherits every limit of its inputs: profile (not marginal) likelihoods, equal family priors and no fuel check in
    the route fit; the modest skill of the drift model; the assumed PODs for 2018 and 2025-26 (the 2025-26 footprint is
    only a proxy); the LPD areas placed by slope; and the far-range band placed per cell.
- **The factors are treated as independent.** Several of them share the same open drift model (drift, aerial, French).

## Reproduce

```
node src/slope.js                       # once, if data/bathy/slope.f32 is missing
node --max-old-space-size=8000 src/combined.js --fig=<dir>   # ~1 min (+35 s the first time: coverage cache data/combined-cover.*)
node src/combined.js my-override.json   # change any assumption, e.g. {"end_of_flight":{"w_unpiloted":0.7}}
node src/combined.js --rebuild --no-sens # rebuild the coverage cache, skip the 34 sensitivity runs
```

Outputs:

- `sources/combined.json`: the config used, the results, the leads, the best window per band, flag #33, the sanity
  check and the sensitivity runs.
- `data/combined-leads-draft.geojson`: the 50/80/95 % areas, the ten lead windows and the flag #33 check point.
- Figures `combined-map.png`, `combined-along-arc.png`, `combined-stability.png` and `combined-sensitivity.png`.
