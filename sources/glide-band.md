# Glide band: where a piloted glide could end, and how much of it was never searched (DRAFT, not on the map)

*Built 1 December 2026 by `src/glide-band.js` -> `sources/glide-band.json` and the draft layer
`data/glide-band-draft.geojson`. Nothing has been added to `index.html` or `layers/index.json`. It is not an official
estimate.*

**Question.** The seabed searches concentrated on a strip about 25 NM either side of the 7th arc, plus parts of a wider zone.
That strip assumes nobody flew the aircraft at the end. If someone glided it after fuel exhaustion, how far from the arc could
it be? And how much of that probability lies where no search has looked?

## Published end-of-flight numbers (all from the reports themselves; PDFs in `data/glide-src/`, git-ignored)

| Source | Scenario | Distance | Page |
|---|---|---|---|
| ATSB, *MH370 – Definition of Underwater Search Areas*, 26 June 2014 (updated 18 Aug 2014) | Piloted glide | "In the event of control inputs, it is possible that, depending on altitude, the aircraft could glide for 100+ NM" | p.33 |
| same, Table 1 | Piloted glide | "Max. distance unpowered glide B777 from FL350 (120 NM)"; from FL290 on one engine 90 NM; "Realistic distance unpowered glide (60 NM) from FL290 to extend range but no turn back" | p.35 |
| same | No pilot (BEA review of AF447-type accidents) | "all the impact points occurred within 20 NM from the point at which the emergency began and, in the majority of cases, within 10 NM"; search width chosen: 20 NM left, 30 NM right of the arc | p.34-35 |
| ATSB, *Definition of Underwater Search Areas*, 3 Dec 2015 | No pilot, Boeing simulator | "The final position of the aircraft was within a region defined by 10 NM forward and 10 NM left of the position where the flame-out occurred"; turn analysis: "Some of these solutions ended between 20 and 40 nautical miles from the 7th arc" | p.13 |
| same | Piloted glide, simulated from FL330 | "approximately 125 NM from the point of the second engine flame-out ... approximately 15 NM in the first 2 minutes ... from the 7th arc, the aircraft has the potential to glide around 110 NM ... around 100 NM is a more realistic value"; "the direction of a potential glide is unknown"; priority widths ±20 NM, +20 NM, "a further ±60 NM encompasses the possible but less probable controlled glide scenario" | p.14 |
| Davey et al. 2016, *Bayesian Methods in the Search for MH370* (DSTG) | Both | uncontrolled: "a high likelihood of the aircraft reaching zero altitude within 15 nm"; indicative kernel "a uniform disc of radius 15 nm with a Gaussian drop off with standard deviation 30 nm"; piloted: "the maximum distance that the aircraft could have glided under human control is approximately 100 nm after 00:19" | p.95 |
| ATSB, *MH370 – First Principles Review*, Dec 2016 | Both | 2015 areas "at 20 NM, 40 NM, and 100 NM from the 7th arc"; new simulations "indicated that the aircraft was likely to be within 15 NM of the 7th arc"; agreed width "25 NM from the 7th arc" | p.17 |
| ATSB, *The Operational Search for MH370*, 3 Oct 2017 | Piloted glide / ditching | "glide ratio of approximately 17:1 ... approximately 2.8 NM" per 1,000 ft; from 40,000 ft "more than 100 NM"; a powered descent at ~2,000 ft/min "approximately 120 NM"; a ditching would turn "to the southwest into the prevailing wind" | p.99-100 |
| same | Against a glide | final BFOs: descending "between 2,900 ft/min and 15,200 ft/min when the 7th arc was crossed", 8 s later "between 13,800 ft/min and 25,300 ft/min ... These rates of descent ruled out a controlled unpowered glide with the intent to extend range"; the flap was "most likely in a retracted position", making a controlled ditching "very unlikely" | p.101 |
| Ulich, Godfrey, Iannello, Banks 2020 (IG), *The Final Resting Place of MH370* | Piloted glide | area A2: "controlled glide due south, +/-33 NM wide, out to 140 NM"; A3: "glide in any direction, 140 NM radius" (as recorded in `sources/likely-estimates.json`) | p.56 |
| Blelly & Marchand 2023 | Piloted glide and ditching | one point, 35.70°S 93.03°E (in `likely-estimates.json`) | p.3, 79-80 |

**Summary.** No pilot: 10-20 NM, and within 15 NM in the 2016 simulations. A piloted glide: about 100 NM from the arc
(ATSB 2015, DSTG), up to 110-125 NM from the flame-out, and 140 NM in the IG's widest area. A first-principles
check: a 17:1 glide from 35,000-40,000 ft gives 98-112 NM in still air (2.8 NM per 1,000 ft).

## Method (`src/glide-band.js`)

1. **Start points.** Every 0.25° along the ATSB reference 7th arc (40,000 ft search datum), 20-40°S. The route track there
   comes from the best-weighted profile fit at that latitude in `sources/flight-manoeuvre.json`:
   - 151-161° at 25-30°S (second-turn CMH/CTH paths);
   - 165-167° at 31-34°S (second-turn CMT);
   - 181-195° at 35-40°S (CTT/LNAV).

   The route fit uses ERA5 winds since 1 December 2026 (`sources/flight-paths.md`, "Wind check").
2. **End-of-flight kernels** (each normalised to 1 per start point, on a 0.05° grid, 80-108°E, 16-46°S):
   - **uncontrolled**: the DSTG/ATSB kernel, a uniform 15 NM disc with a Gaussian fall-off (sd 30 NM) beyond, in all
     directions. This is the reference.
   - **any100** (main): a piloted glide up to 100 NM in any direction, uniform over the disc (ATSB 2015: direction
     unknown, ~100 NM from the arc).
   - **ahead100**: straight on along the route track, up to 100 NM, in a ±33 NM corridor (the width of the IG's A2).
   - **any140**: any direction, up to 140 NM (IG A3).

   **Assumption:** the end point is equally likely anywhere in the reachable area. No source says where a pilot would have
   chosen to ditch or to stop gliding.
3. **Along-arc weights** w(L):
   - **route**: our no-manoeuvre route fit;
   - **manoeuvre_families**: all families of `flight-manoeuvre.json`, BIC-weighted;
   - **manoeuvre_x_drift**: the families times our drift fit;
   - **drift_only**.
4. **Searches.** The prior Σ_L w(L) K_L is multiplied by the chance a wreck there was missed by every search
   (`data/survive-grid.json`, the "What's left" survival grid). Outside its box (85-102°E, 24-42°S) the chance is 1; its
   edges are all unsearched, so this is consistent.
5. **Reporting.** For each scenario:
   - P(missed by all searches), the share of the prior that survives the searches;
   - where the unsearched part is: by distance from the arc, by latitude, by side of the arc, and the 1° boxes holding most
     of it.

**What the survive grid includes** (`sources/residual-config.json`):

- **2014-17 ATSB search (ship and AUV sonar):** 95 % detection, and 80 % on the 2,510 km² of steepest covered seabed,
  standing in for the ATSB's lower-detection areas.
- **Ocean Infinity 2018 sites:** traced boxes; 80 % detection, assumed.
- **Ocean Infinity 2025-26:** a proxy only. It is where the ships loitered (Global Fishing Watch AIS), widened to match the
  7,571 km² Malaysia reported; 80 % detection, assumed.

**What it lacks:**

- **The real 2025-26 coverage** (not published) and any detection figure for 2018 or 2025-26.
- **The 2014 surface and aerial searches.** They looked for floating debris, not the seabed; the drift fit uses the debris
  evidence separately.
- **Any search more than about 40-50 NM from the arc.** Those areas are 1 in the grid.

## Results (sources/glide-band.json)

Glide scenarios: P(missed) and where the unsearched part lies.

| Weighting | Kernel | P(missed by all searches) | unsearched share, distance from the arc: 0-25 / 25-40 / 40-70 / 70-100 / >100 NM | unsearched share by latitude: 30-33 / 33-36 / 36-40 / 40-46°S |
|---|---|---|---|---|
| route | uncontrolled (reference) | 0.39 | 17 / 20 / 52 / 10 / 1 % | 0 / 0.5 / 90 / 10 % |
| route | **any100** | **0.60** | 8 / 11 / **50 / 31** / 0 % | 0 / 1 / 88 / 11 % |
| route | ahead100 | 0.50 | 11 / 8 / 61 / 19 / 0 % | 0 / 0 / 66 / 34 % |
| route | any140 | 0.72 | 6 / 7 / 33 / 30 / 24 % | 0 / 5 / 79 / 17 % |
| manoeuvre families | **any100** | **0.59** | 7 / 11 / 50 / 32 / 0 % | 1 / 8 / 83 / 9 % |
| manoeuvre families | ahead100 | 0.49 | 10 / 7 / 63 / 20 / 0 % | 1 / 1 / 72 / 27 % |
| manoeuvre families | any140 | 0.71 | 5 / 7 / 33 / 30 / 25 % | 1 / 12 / 75 / 13 % |
| manoeuvre x drift | **any100** | **0.73** | 10 / 21 / 43 / 26 / 0 % | 79 / 12 / 1 / 0 % (+8 % at 16-30°S) |
| manoeuvre x drift | ahead100 | 0.74 | 11 / 21 / 48 / 21 / 0 % | 70 / 27 / 2 / 0 % |
| drift only | any100 | 0.85 | 20 / 21 / 37 / 22 / 0 % | 16 / 0.9 / 0 / 0 % (+83 % at 16-30°S) |

Route fit with ERA5 winds (since 1 December 2026). With the earlier NCEP R1 winds the route-weighted rows were about
0.03-0.06 higher in P(missed) (route any100 0.64, manoeuvre families any100 0.62) and put 15-18 % of the unsearched part
south of 40°S instead of 9-11 %. The drift-only row does not use the route fit; its small change (0.83 → 0.85) comes from
the updated `sources/drift-results.json`.

- **A piloted glide mostly ends outside the searched strip.** Under the main glide kernel (any direction, ≤ 100 NM), only
  31 % of the prior lies within 25 NM of the arc. For the route weighting, **0.60** of the glide probability was never
  searched, against 0.39 for the no-pilot kernel.
- **Four fifths of the unsearched glide probability is 40-100 NM from the arc.** That is 50 % + 31 % for the route
  weighting, and 50 % + 32 % for the manoeuvre families. Both sides of the arc share it (54 % on the north-west side,
  46 % south-east), because the direction is unknown.
- **Glide straight on.** With the manoeuvre-family weighting, a glide straight on (ahead100) leaves 98 % of the
  unsearched part south-east of the arc. 27 % of it lies south of 40°S (34 % with the route weighting): the 37.5-38.5°S
  paths head 185-195°, so a 100 NM glide carries them towards the southern end of the searched zone. The top boxes are
  39-40°S 87-88°E (14 %), 39-40°S 88-89°E (13 %) and 38-39°S 89-90°E (12 %).
- **Where, for the satellite-based weightings.** Mostly 36-40°S, beside the 2014-17 search. The top 1° boxes for
  manoeuvre families / any100 are 37-38°S 87-88°E (7.4 %), 36-37°S 88-89°E (6.4 %), 38-39°S 89-90°E (6.1 %) and
  37-38°S 86-87°E (6.0 %). These are the strips outside the searched width on both sides.
- **With the drift fit, the glide band moves to 30-33°S** (79 % of the unsearched part). Its top boxes are 30-31°S 96-97°E
  (9.4 %), 32-33°S 97-98°E (9.3 %), 31-32°S 95-96°E (8.8 %) and 31-32°S 98-99°E (7.8 %). These are 40-100 NM either side
  of the arc where the 2018 search did not reach.
- **The no-pilot reference.** The DSTG/ATSB kernel leaves 0.39 unsearched under the route weighting. That is mostly the
  kernel's 30 NM Gaussian tail beyond the searched width, and the unsearched arc south of 39.5°S.

**Draft layer** `data/glide-band-draft.geojson`:

- **`unsearched-hpd`:** MultiPolygons holding 50, 80 and 95 % of the unsearched glide probability, for four scenarios
  (route|any100, manoeuvre_families|any100, manoeuvre_x_drift|any100, manoeuvre_families|ahead100).
- **`unsearched-cell`:** 148 cells of 0.5° with their share, for manoeuvre_families|any100; cells below 0.1 % are left out.

## Limits and cautions

- **A piloted glide is the disputed scenario.** Before relying on this layer, note what the ATSB found:
  - the final BFOs imply descent rates of 2,900-15,200 ft/min, then 13,800-25,300 ft/min, which it says "ruled out a
    controlled unpowered glide with the intent to extend range";
  - the recovered flap was most likely retracted;
  - the debris showed high impact energy (Operational Search 2017, p.100-101).

  Supporters of a glide argue the aircraft could have recovered from that dive. This band shows where the
  probability would be **if** that happened; it does not say that it did.
- **The distances are published maxima.** "Uniform over the reachable area" is our assumption. A glide for maximum range
  would end near the rim; a pilot ditching near the arc would end close in.
- **Direction.**
  - **any**: uniform, following ATSB 2015 ("direction ... unknown").
  - **ahead**: follows our route track.
  - **into the wind**: ATSB 2017 notes a ditching would turn south-west into the prevailing wind. This is not modelled
    separately; "any" covers it.
- **Starts on the 40,000 ft reference arc.** The actual 00:19 position at a lower altitude is 1-5 NM further west (1.3 NM
  per 10,000 ft). Wind drift during the glide is not modelled; ATSB 2015 says wind reduced the 110 NM to about 100 NM.
- **The survive grid is a model.**
  - 2014-17 detection is published (>95 %); 2018 and 2025-26 detection are assumptions.
  - The 2025-26 footprint is a proxy from ship tracks.
  - So the 33-36°S numbers (the 2018 and 2025 zone) are the least certain.
- **The along-arc weights** inherit the limits of `flight-manoeuvre.md`: the profile likelihood, equal priors, and no fuel
  check. The drift weight inherits those of `drift.md`: modest skill, and a spiky posterior at 0.25°.

## Files

- `src/glide-band.js`: about 5 s; needs `sources/flight-manoeuvre.json` and `data/survive-grid.json`.
- `sources/glide-band.json` holds:
  - the kernels with their sources;
  - the start tracks;
  - for 4 weightings x 4 kernels: P(missed), the shares by distance, latitude and side, and the top 1° boxes.
- `data/glide-band-draft.geojson`: the draft layer (git-ignored).
- `data/glide-src/`: the ATSB PDFs and their text, fetched from the Wayback Machine copies of atsb.gov.au (git-ignored).
