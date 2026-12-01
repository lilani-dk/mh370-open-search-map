# Combined model: where could MH370 be, after every search? (DRAFT, not on the map)

*Built 1 December 2026 by `src/combined.js` -> `sources/combined.json` and the draft layer
`data/combined-leads-draft.geojson` (git-ignored). Nothing has been added to `index.html` or `layers/index.json`.
**This is a model, not a finding.** Every number below depends on stated assumptions, and the sensitivity runs show how
much. It is not an official estimate.*

**Question.** If we put this repository's own results on one map — our route fit, the end-of-flight kernels, the
drift and sighting evidence, and every search with its detection rate — where is the probability that is left? Are there
compact places (a few hundred km²) that stand out?

**Short answer.**

- **About 40 % of the modelled probability lies where no search has looked, or was missed by one** (P(missed by every
  search) = 0.401). The other 60 % was in ground that was searched, and the searches remove it.
- **What is left is spread thin, not concentrated.** The 50 % area is 65,700 km², the 80 % area 178,000 km². The best
  ~300 km² window holds 0.42 % of the total. The ten best hold 3.6 % together. **No single place stands out.**
- **Most of it is at 36.5-41.5°S (76 %), in two strips just outside the 2014-17 search width.** The strips are about
  38 NM north-west and 50 NM south-east of the arc, at 36.7-39.2°S. 21 % lies at 33-36.5°S.
- **The leads are only as good as the end-of-flight kernel.** With the DSTG kernel (15 NM disc + 30 NM Gaussian tail),
  the tail spills past the searched width. With the narrower kernel the "What's left" model uses (sd 9.7 NM),
  P(missed) drops to 0.16, and the best lead is the south-west end of the arc (39.6°S 85.3°E, 1.6 %).
- **The route fit now uses ERA5 winds (1 December 2026).** Its crossings moved 0.6-0.9° north, which halves the prior at
  the unsearched south-west end. **The south-west end lead (39.5-39.9°S 85.2-85.7°E) is no longer in the default top 10**
  (rank 24, 0.20 %; it was #4 and the most stable lead with NCEP winds). It is still the best lead with the narrow kernel.
  The most stable leads are now the SE-strip windows at 38.2-38.7°S (kept in 30-31 of 34 runs).
- **Sonar flag #33 does not rank.** Its density is 0.20 x the median 2014-17-searched cell even with the far-range
  band's lower detection rate (details below).

**ERA5 against NCEP winds in the route fit** (`src/combined.js` rerun with each set of profiles; nothing else changed):

| | NCEP R1 profiles (before) | ERA5 profiles (now) |
|---|---|---|
| P(missed by every search) | 0.446 | **0.401** |
| 50 / 80 / 95 % areas km² | 68,600 / 180,700 / 393,100 | 65,700 / 178,300 / 383,200 |
| prior share 39.5-41.5°S | 15.3 % | 7.7 % |
| posterior share 39.5-41.5°S | 28.0 % | **14.4 %** |
| posterior share 33-36.5°S | 16.0 % | 21.3 % |
| best window | 37.92°S 87.08°E (0.35 %) | 36.98°S 88.76°E (0.42 %) |
| south-west end window 39.68°S 85.48°E | #4, 0.33 %, kept in 30 of 34 runs | #24, 0.20 % |
| top-10 leads | 37.1-39.7°S | 36.7-39.2°S; 7 of the 10 earlier leads have a new lead within 30 km |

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
  - This reproduces the factors in `flight-manoeuvre.json` to within 0.25 %. The route fit uses ERA5 winds since
    1 December 2026 (`sources/flight-paths.md`, "Wind check").
  - Start points are every 0.05° from 20°S to **41°S**. The profiles reach 41°S, and the route prior at 40°S is still
    13 % of its peak (28 % with NCEP winds). Cutting at 40°S is a sensitivity run.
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
| inside 2014-17 sonar coverage | 59.1 % | 8.6 % |
| inside OI 2018 traced coverage | 4.6 % | 2.2 % |
| inside the 2025-26 proxy | 1.1 % | 0.6 % |
| **never searched** | 35.9 % | **88.7 %** |
| far-range band (within the 2014-17 coverage) | 0.07 % | 0.08 % |
| 2014-17 gaps | 0.16 % | 0.20 % |

- **P(missed by every search) = 0.401.** The searches removed 55.9 % (2014-17), 3.4 % (OI 2018) and 0.7 % (2025-26) of
  the prior x evidence, in that order.
- **50 / 80 / 95 % areas: 65,700 / 178,300 / 383,200 km².**
- **Along the arc** (share by arc latitude, 20-30 / 30-33 / 33-36.5 / 36.5-39.5 / 39.5-41.5°S):
  - prior 0 / 0.8 / 7.9 / 83.6 / 7.7 %;
  - after the evidence 0 / 1.7 / 21.5 / 71.0 / 5.8 %;
  - after the searches 0.1 / 2.5 / 21.3 / 61.7 / **14.4 %**.

  The searches still push probability to the unsearched south-west end, but with the ERA5 route fit there is half as
  much there to push (28.0 % with NCEP winds).
- **Across the arc** (0-25 / 25-40 / 40-70 / 70-100 / >100 NM):
  - prior 48 / 23 / 24 / 5 / 0.2 %;
  - posterior 14 / 20 / **54** / 12 / 0.6 %.
- **The evidence factors move little.** French and aerial shift some weight to 34.5-36°S (21.5 % at 33-36.5°S after the
  evidence, against 7.9 % before). The drift at β = 0.25 is flat across the south.

### The ten leads

All ten are **never searched** (3-9 km² of 2014-17 coverage at most) and lie at 36.7-39.2°S. None contains a triaged
sonar flag or an official contact. "Kept" = runs out of 34 in which a top-10 window lies within 30 km.

| # | Centre | Arc lat | From arc | Share | No-pilot share of its prior | Why it ranks | Nearest flag / contact | Kept |
|---|---|---|---|---|---|---|---|---|
| 1 | 36.98°S 88.76°E | 37.50 | 38 NM NW | 0.42 % | 100 % | DSTG kernel tail just outside the NW search edge, near the route-fit peak | #302 (not triaged) 15 km / FE0133 53 km | 29 |
| 2 | 37.46°S 87.92°E | 37.99 | 38 NM NW | 0.39 % | 100 % | as 1 | #267 51 km / FE0104 59 km | 29 |
| 3 | **38.70°S 88.94°E** | 38.03 | 50 NM SE | 0.38 % | 68 % | Glide straight on (track ~185-189°) + kernel tail, outside the SE edge | #157 22 km / FE0072 63 km | **31** |
| 4 | 36.70°S 89.22°E | 37.22 | 38 NM NW | 0.38 % | 100 % | as 1 | #7 (rock/geology) 14 km / FE0133 35 km | 26 |
| 5 | 38.18°S 89.82°E | 37.52 | 50 NM SE | 0.37 % | 75 % | as 3 | #241 35 km / FD0302 31 km | 30 |
| 6 | 38.96°S 88.46°E | 38.28 | 50 NM SE | 0.36 % | 65 % | as 3 | #148 28 km / FE0013 71 km | 26 |
| 7 | 37.74°S 87.42°E | 38.27 | 38 NM NW | 0.35 % | 100 % | as 1 | #286 29 km / FE0006 78 km | 24 |
| 8 | 37.90°S 90.28°E | 37.25 | 50 NM SE | 0.34 % | 77 % | as 3 | #315 49 km / FE0090 46 km | 19 |
| 9 | 39.22°S 87.98°E | 38.54 | 50 NM SE | 0.33 % | 62 % | as 3 | #307 18 km / HH0023 59 km | 22 |
| 10 | 38.00°S 86.94°E | 38.54 | 38 NM NW | 0.31 % | 100 % | as 1 | #286 47 km / FD0177 86 km | 23 |

**How to read the leads.**

- **They are samples of two strips, not ten independent places.**
  - The NW strip (leads 1, 2, 4, 7, 10) exists only because of the DSTG kernel's 30 NM Gaussian tail beyond the
    searched width.
  - The SE strip (3, 5, 6, 8, 9) adds the glide straight on.
  - Each window is about 15-20 x the average density over all cells with any probability, but the strip they sit on is
    much longer than ten windows.
- **Compared with the NCEP-wind run,** the leads moved about 0.5° north-east along the strips with the route crossings.
  7 of the 10 earlier leads have a new lead within 30 km. The three that dropped are the south-west end of the arc
  (39.68°S 85.48°E, now #24), 38.18°S 86.60°E and 39.48°S 87.50°E (now #14).
- **Best window per arc-latitude band** (outside the top 10):
  - 33-36.5°S: 36.28°S 92.38°E, 40 NM SE, 0.30 %, 96 % unsearched. The band holds 21 % in all.
  - 30-33°S: 33.32°S 95.92°E, 0.03 %. The band holds 2.5 %.
  - 20-30°S: < 0.01 %. The band holds 0.1 %.

### Flag #33 (34.357°S 93.317°E), computed honestly

- **Where it is.** Arc latitude 34.53°S, **28 km north-west of the ATSB reference arc**. That is 17.6 km from the
  sea-level arc, the figure `sonar-scan.md` quotes.
- **Search history.** The cell is also inside OI 2018 coverage; its cell survival is 0.20. Inside the band (POD 0.5,
  then OI 2018 at 0.8) survival is 0.10.
- **Its density, compared with the 30,653 cells that are at least half covered by 2014-17 sonar:**
  - the whole cell: 0.39 x the median (13th percentile);
  - the band itself: **0.20 x the median (11th percentile)**;
  - 0.36 x the density at the edge of the 95 % area, 0.03 x the edge of the 50 % area.
- **It is not in any lead.** At 34.4°S the route fit gives little prior. The posterior there comes mostly from the
  French-object factor, and OI 2018 then searched the area.
- **Why look at it anyway.** It remains a reason to ask GA for the full-resolution line. The model gives no extra
  reason to prioritise it.

## Sensitivity (34 runs; `sources/combined.json` → `sensitivity`)

| Run | P(missed) | never-searched share of posterior | 80 % area km² | Best window | Default leads kept |
|---|---|---|---|---|---|
| **Default** | **0.401** | 0.887 | 178,325 | 36.98°S 88.76°E (0.42 %) | 10 |
| w = 0.5 / 0.7 | 0.434 / 0.415 | 0.90 / 0.89 | 160,430 / 173,306 | 39.02°S 88.38°E / 38.84°S 88.70°E (SE strip) | 5 / 8 |
| w = 0.95 / 1 | 0.391 / 0.387 | 0.88 | ~178,000 | 36.98°S 88.76°E | 8 / 7 |
| Glide any direction 100 / 140 NM | 0.418 / 0.438 | 0.89 / 0.90 | 187,062 / 246,619 | 36.96°S 88.78°E | 7 / 7 |
| **No-pilot kernel narrow (sd 9.7 NM)** | **0.156** | 0.66 | 110,563 | **39.58°S 85.34°E (1.6 %)** | **2** |
| Manoeuvre off (route only) | 0.408 | 0.91 | 109,946 | 37.46°S 87.92°E | 9 |
| Prior cut at 40°S | 0.394 | 0.88 | 168,963 | 36.98°S 88.76°E | 10 |
| Published estimates on the arc + our kernels | 0.522 | 0.87 | 261,987 | 34.46°S 92.52°E | 0 |
| Published estimates as residual.js | 0.326 | 0.67 | 54,160 | 35.80°S 93.00°E (4.2 %) | 0 |
| Drift off / β 0.1 | 0.396 / 0.397 | 0.90 / 0.89 | 153,009 / 160,525 | 36.98°S 88.76°E | 10 / 10 |
| Drift β 0.5 | 0.421 | 0.87 | 240,250 | 34.86°S 91.98°E | 6 |
| Drift β 1 (as published) | 0.553 | 0.84 | 137,070 | 31.50°S 97.50°E (1.1 %) | 0 |
| Aerial POD 0.25 / 0.75 / off | 0.409 / 0.394 / 0.420 | ~0.89 | 166,000-220,000 | 37.46°S 87.92°E / 36.86°S 88.96°E / 37.46°S 87.92°E | 8 / 6 / 8 |
| French off / q 0.8 / + radar | 0.400 / 0.401 / 0.401 | ~0.88 | 170,000-178,000 | 36.98 / **34.88°S 91.96°E** / 34.90°S 91.92°E | 10 / 5 / 6 |
| Barnacle and sound off | 0.399 | 0.89 | 167,785 | 36.98°S 88.76°E | 10 |
| All evidence off | 0.405 | 0.90 | 144,154 | 37.46°S 87.92°E | 8 |
| 2014-17 POD 0.90 / 0.99 | 0.429 / 0.378 | 0.83 / 0.94 | 202,747 / 149,999 | 36.98°S 88.76°E | 10 / 10 |
| Steep-ground POD 0.6 | 0.403 | 0.88 | 178,448 | same | 10 |
| Far-range band POD 0 / 0.95 | 0.4007 / 0.4002 | 0.89 | ~178,300 | same | 10 / 10 |
| OI 2018 POD 0.6 / 0.95 | 0.409 / 0.394 | 0.87 / 0.90 | 181,212 / 172,553 | same | 10 / 10 |
| OI 2018 north Site 4 counted | 0.401 | 0.89 | 178,321 | same | 10 |
| OI 2025-26 POD 0.5 / 0.95 | 0.403 / 0.399 | 0.88 / 0.89 | ~178,000 | same | 9 / 10 |

**Lead stability** (runs out of 34 in which each lead stays in the top 10):

| Lead | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| Kept | 29 | 29 | **31** | 26 | 30 | 26 | 24 | 19 | 22 | 23 |

**What moves the answer.**

- **The no-pilot kernel width matters most.** Narrow (FPR, sd 9.7 NM) against wide (DSTG, 30 NM tail) moves P(missed)
  from 0.40 to 0.16. The NW-strip leads then disappear, and the south-west end of the arc becomes the clear top lead
  (1.6 % in one window).
  - The DSTG kernel is "indicative", and the 2016 simulations put the aircraft "likely within 15 NM".
  - So the strip leads should be read as an upper case.
- **Which prior you choose matters next.**
  - The published-estimates prior puts the best windows at 34.5-35.8°S, beside the OI 2018 and 2025-26 ground (CSIRO,
    Blelly-Marchand).
  - The full-strength drift fit (β = 1) puts them at 31-32°S.
  - Our route fit puts them at 37-39°S.
  - These are different answers, and none of the leads survives every choice.
- **The wind field in the route fit matters for the south-west end.** NCEP winds put 28 % of the posterior at
  39.5-41.5°S and made the south-west end the most stable lead; ERA5 winds halve that (14 %) and drop it to #24. The
  strips beside the searched band are in the top 10 with either.
- **The search PODs, the far-range band, the aerial POD and the weak factors hardly matter** (P(missed) within ±0.03;
  nearly every default lead kept). The answer is set by where the prior puts its mass, not by how well each search
  detected.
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
- **Why the default differs from "What's left"** (searched area held 0.600 against 0.6875):
  - Our prior is wider across the arc (DSTG kernel + 15 % glide against a 9.7 NM Gaussian), so more of it lies beyond the
    searched width.
  - It has almost no mass at the CSIRO, Blelly-Marchand and Nesterov points, which sit in the OI 2018 and 2025-26 ground.
    So OI 2018 removes 3 % here, against 26 % there.

## What this does and does not say

- **It is a null-ish result.** No compact unsearched place holds more than about 0.4 % (1.6 % with the narrow kernel).
  - With our route fit and kernels, the remaining probability lies in long strips beside the 2014-17 search, and less of
    it (14 %) at its south-west end.
  - Under the narrow kernel, only 16 % of the prior x evidence survives the searches. **30 % of what is left lies inside
    the 2014-17 coverage (a miss there)**, which is about twenty times the best single lead. So a search miss is then a
    serious alternative to any new area. In the default run the share is 9 %.
- **The south-west end of the arc, 39.5-39.9°S, depends on the wind field.** It is unsearched and right on the arc. With
  NCEP winds it ranked in the top 10 in 30 of 34 runs; with ERA5 it is #24 by default and first only with the narrow
  kernel.
- **The strips 38 NM NW and 50 NM SE of the arc at 36.7-39.2°S** depend on the DSTG kernel's tail and on the glide
  assumptions. They are the default leads with either wind field.
- **What the model cannot do:**
  - It cannot weigh priors that disagree: our route fit (37-40°S), the open drift fit (25-32°S) and CSIRO and the French
    objects (35-36°S). The sensitivity table shows each.
  - It inherits every limit of its inputs: profile (not marginal) likelihoods, equal family priors, no fuel check and the
    choice of wind field in the route fit; the modest skill of the drift model; the assumed PODs for 2018 and 2025-26 (the
    2025-26 footprint is only a proxy); the LPD areas placed by slope; and the far-range band placed per cell.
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
