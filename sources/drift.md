# An open debris-drift test along the 7th arc

*Frederik Lilani and Claude, 30 November 2026.*

**Question:** if MH370 ended at a given point on the 7th arc, how well would floating debris from there explain where and when
the 18 placed debris items were found?

## Method (`src/drift.js`)

- **Currents:** OSCAR v2 final (NASA PO.DAAC), daily 0.25°, top-30 m average including the wind-driven flow, 8 March 2014 to
  31 December 2016, cut to 20–120°E, 50°S–10°N through NASA's OPeNDAP service.
- **Wind:** MERRA-2 10 m wind (NASA GES DISC), 6-hourly. Debris gets 0.5%, 1.5% or 2.5% of it ("windage": low, mid and high
  floating pieces).
- **Start:** 8 March 2014 00:19 UTC, every 0.5° along the ATSB reference 7th arc from 40°S to 20°S, at 0, ±30 and ±60 km from
  the arc. 1,200 particles per start point; three runs with different random seeds.
- **Motion:** 6-hour steps; currents bilinear in space and linear in time; random walk with an eddy diffusivity of 1,000 m²/s.
- **Test:**
  - A find counts as reached if particles come within 50 km of its place before its find date.
  - The flaperon must arrive in the 120 days before it was found, because barnacles showed it was afloat until shortly before
    (Al-Qattan et al. 2023).
  - The score multiplies the 18 chances.
  - A penalty applies because no MH370 debris was ever found in Western Australia. The expected number of WA finds is scaled
    from the 18 found elsewhere; WA reporting is assumed equal to elsewhere and tested from 0 to ×1.
- **Not in the model:**
  - the 2014 aerial and ship search, because its daily areas exist only as images (`research_notes/MH370 surface search 2014.md`);
  - Stokes drift;
  - measured leeway of the real flaperon (tested only as a case).

## Result

*Update 3 December 2026: one more find.* Item 31, a cabin floor panel from Sandravinany, Madagascar, rated "likely" in
the investigation's debris summary of 30 Dec 2018, was not in the list. With it (19 placed finds; its date is "late 2016
to late 2017", so 31 Dec 2017 is used) the answer barely moves: best fit 26.5°S (was 27.75°S), 68% range 25.75-30.5°S,
95% range 25-31.5°S, and 33-36°S from 1.2% to under 0.1% (`sources/drift-results-item31.json`, same seed and settings).
The layer and the combined model keep the 18-find run (`sources/drift-results.json`), because the dated forecast
(`sources/forecast-2026-12.md`) was built on it and must stay reproducible.

- **The finds point to 25.5–32°S.** All three seed runs agree: best fit at 30.5–31°S and 26–27°S, with 98% of the weight at
  25.5–32.5°S and practically none at 33–40°S (`sources/drift-seed11/22/33.json`, layer `drift-arc`).
- **Robust within the model.** The result does not depend on the Western Australia assumption: without it, 94% is still at
  25.5–32°S. It also holds with high windage only, a 100 km arrival distance, and low or high diffusion. With low windage only,
  or with the flaperon's 20° leftward drift that CSIRO measured, it moves further north, to about 22°S.
- **Why the south scores badly here:** particles starting at 35–40°S are carried east by the westerly winds. Only a few reach
  Mozambique and South Africa by the end of 2016, and 8–16% of them pass close to the Western Australian coast.

### Blind check: do the finds predict each other? (`src/drift-cv.js`, `sources/drift-cv.json`, 2 December 2026)

If the pull towards 25.5–32°S came from noise in a few finds, the finds would not predict each other. Two checks on the
stored arrival chances (nothing re-simulated):

- **Leave one out:** each find is predicted from the start-latitude result of the other 17 and compared with a flat prior
  over the arc. In the three seed runs, 17 of 18 finds are predicted better (mean gain 0.23–0.25 natural-log units, about
  1.25 times more likely per find). The exception is the right outboard flap (item 19, Tanzania).
- **Hidden half:** 1,000 random 9 + 9 splits. In every split the visible half predicts the hidden half better than the flat
  prior (gain 0.8–1.1). Every half, in every run, has its best latitude at 25.5–32.5°S; none south of 33°S.
- **But the exact peak is not stable:** the result has two peaks (26–27°S and 30.5–31°S), and in two of the three seed runs
  the two halves pick peaks within 3° of each other only 36–42% of the time.
- **The model matters more than the finds:** with 1% windage (the value the buoy test favours) every half points to about
  22°S instead, again unanimously.

So the drift evidence is consistent and not driven by a few finds, but it is weak per find. The broad band is the
information; the single best latitude is not, and the choice of windage moves the band more than any change in the finds.

## How this compares

| Study | Most likely along the arc | Notes |
|---|---|---|
| This model | 25.5–32°S | Open data and code; debris finds only |
| Nesterov (2018), *Ocean Science* 14:387 | 25.5–30.5°S, "28 to 30° S being the most promising" | Includes the aerial search, flaperon water temperatures and beached debris |
| CSIRO (Griffin & Oke 2017) | ~35.6°S (a new area "near 35 degrees south") | Own ocean model; real-flaperon drift tests; Pleiades image objects; the aerial search, which "effectively ruled out impacts between about 26°S and 32.5°S" from 28 March 2014 |
| Trinanes et al. (2016, NOAA) | Consistent with the official search area | Drifter data and model currents |
| DST Group satellite analysis | ~33–39°S, peak near 38°S | Satellite timing and frequency data, not drift |

**What this means:**
- **Drift studies disagree with each other.** Open models that use only the debris finds (this one, Nesterov's) favour the
  north. CSIRO's model adds measured flaperon behaviour, the Pleiades objects and the aerial search, and lands near 35°S, which
  agrees with the satellite analysis.
- **We cannot settle which is right.** The aerial search areas and CSIRO's search-effort data are not public; CSIRO's data
  collection (data.csiro.au, csiro:22476) has no files yet.
- **What we do with it:** treat the drift evidence as uncertain and use the published estimates. Nesterov (2018) is now part of
  the "what's left" model as one published estimate, next to CSIRO.

**Most of the northern band has already been searched.** Ocean Infinity's 2018 sites cover the arc from about 36.4°S north to
about 26.3°S. North of that, 25.5–26.3°S has not been searched by anyone.

## Paths to each find (layer `drift-paths`)

For every debris find, the model keeps up to 300 paths of particles that reached it (`DRIFT_PATHS` in `src/drift.js`, seed 11).
`src/drift-paths.js` draws the most typical one (the path closest on average to all others) and four that differ most from it,
smoothed over two weeks for drawing. In this model the paths to Mauritius, Rodrigues and Madagascar start mostly at 20.5–25°S, and
the paths to Mozambique and South Africa at about 22–35°S. The flaperon's paths start at 21.5–33°S (middle 80%). These are
model paths, not observed tracks, and they share the model's limits listed above.

## Test against real drifting buoys (`src/fetch-drifters.mjs`, `src/drift-test.js`, `sources/drift-test.json`)

335 NOAA Global Drifter Program buoys were in the region between March 2014 and December 2016 (6-hourly data, public AWS
store). Virtual particles were started where a buoy was, every 30 days, and compared with where the buoy really was later.
Baseline: the buoy did not move. Skill = 1 − model error ÷ baseline error (above 0 = better than the baseline).

| Buoys | Windage | 30 days | 90 days | 180 days |
|---|---|---|---|---|
| With drogue (follow the 15 m current) | none | 0.44 (151 km) | 0.33 (343 km) | 0.32 (584 km) |
| Drogue lost (float like debris) | none | 0.21 | 0.21 | 0.18 |
| Drogue lost | **1%** | **0.40 (185 km)** | **0.41 (404 km)** | **0.34 (620 km)** |
| Drogue lost | 2% | 0.39 | 0.37 | 0.24 |
| Drogue lost | 3% | 0.26 | 0.14 | −0.09 |

- **Real but limited skill.** The model beats the baseline, but its errors grow to ~600 km after six months, and the debris
  drifted for 16–24 months.
- **Best windage ~1%.** With that calibrated windage, the fit to the debris moves further north, not south: 1% gives 21.5–23°S;
  1–2% gives 70% at 25.5–32.5°S and 30% north of 25.5°S. 33–40°S gets 0% in every case.
- **The disagreement stays.** Open drift models (this one, Nesterov 2018) point north, while the satellite analysis and CSIRO's
  fuller model point to 33–39°S. We cannot resolve it with open data. The "what's left" model therefore uses only the
  published drift estimates (CSIRO and Nesterov), not this model, and our suggestion keeps the north as the second candidate.
