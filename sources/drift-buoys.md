# The drift test from real buoys only, with no ocean model

*Built 4 December 2026 by `node src/drift-buoys.js` -> `sources/drift-buoys.json` (data: `node src/fetch-drifters-all.mjs`).
A model study, not a finding. The drift layer, the combined model and the dated forecast are unchanged.*

**Question.** Every earlier drift answer (`drift.md`, `drift-ensemble.md`) comes from an ocean model (OSCAR, BRAN2020 or
HYCOM) and a wind model. Does the pull towards the north come from those models? This test uses only where real drifting
buoys went.

## Method

- **Data.** Every NOAA Global Drifter Program buoy that was ever in the Indian Ocean (20-120°E, 50°S-5°N), 1979-2023:
  3,984 buoys, 5.4 million six-hourly positions (public AWS store `gdp6h_ragged_sep23.zarr`, NOAA AOML).
- **A map of where the sea takes things.** The ocean is cut into 1° cells. For every buoy position, I record the cell
  the same buoy was in five days later (5.2 million pairs). That gives, for each cell, the share of buoys that move to
  each other cell in five days: a transition matrix, as used for ocean-plastic studies (van Sebille et al. 2012,
  Maximenko et al. 2012). Buoys that have lost their drogue (sea anchor) float near the surface and catch the wind, like
  debris; the main matrix uses only them (4,553 of 5,500 cells have enough of them; 25 fall back to all buoys).
- **The same test as the model runs.** The same 19 placed finds, find dates, 120-day flaperon window, arc starts
  (20-40°S, ±60 km across the arc, pooled ±0.5°) and Western Australian "no finds" term as `drift.md`. For each start, the
  probability that debris reaches the cells within 150 km of a find by its find date (first-passage probabilities,
  computed backwards through the matrix).
- **A direct count, with no matrix.** Every real buoy that passed within 100 km of the 7th arc, by latitude band, and
  where it went in the next two years.

## Results

| Variant | Best start | 68 % interval | 20-25.5°S | 25.5-30°S | 30-33°S | 33-40°S |
|---|---|---|---|---|---|---|
| Undrogued buoys, 5-day steps, 1° cells, 150 km (main) | 23°S | 24.5-21.5°S | 94 % | 6 % | 0 % | 0 % |
| 10-day steps | 23°S | 24.5-21.25°S | 94 % | 6 % | 0 % | 0 % |
| 0.5° cells | 24°S | 25-22.25°S | 88 % | 12 % | 0 % | 0 % |
| Arrival within 100 km | 23°S | 24.5-21.5°S | 94 % | 6 % | 0 % | 0 % |
| All buoys (drogued too) | 20.25°S | 22-20.5°S | 100 % | 0 % | 0 % | 0 % |

For comparison: the ocean-model ensemble (`drift-ensemble.md`) puts the best start at 30.75°S.

- **Real buoys point further north than any ocean model.** No setting moves any weight to 33-40°S.
- **It is about timing, not about where things go.** Starts in the south do reach the find coasts, only later. At 37.5°S
  the chain gives the island finds (Rodrigues, Mauritius, Madagascar) a probability about 1-2.5 times lower than at 23°S,
  the flaperon (Reunion) 10 times lower, and the Mozambique and South African finds of late 2015 and early 2016 7-20 times
  lower. The direct count shows the same without any matrix:

| Buoys passing the 7th arc at | Buoys | Reached a find coast within 2 years | Reached Western Australia | Median days to a find coast |
|---|---|---|---|---|
| 20-25°S | 77 | 14 % | 3 % | 274 |
| 25-30°S | 73 | 19 % | 4 % | 274 |
| 30-33°S | 39 | 21 % | 8 % | 455 |
| 33-36.5°S | 31 | 13 % | 3 % | 424 |
| 36.5-40°S | 165 | 13 % | 5 % | 525 |

  Buoys from every band reach the African and island coasts in similar shares, but buoys from 33-40°S take about
  1.5-2 times as long. The finds came early enough to favour a start in the fast South Equatorial Current, north of
  about 30°S.
- **The Western Australian term barely matters here.** Expected WA finds are 0.1 at 23°S and 3.3 at 37.5°S; the finds
  alone (log-likelihood -40 at 23°S, -65 at 37.5°S) decide.

## Limits

- **An average ocean.** The matrix mixes 45 years and all seasons; the real debris drifted from March 2014 through one
  particular set of years. The ocean models used the real 2014-16 currents and winds; this test trades that for
  freedom from any model.
- **Buoys are not debris.** An undrogued buoy has its own windage; pieces of an aircraft differ from each other. The
  buoy skill test (`drift-ensemble.md`) favours about 1 % windage, close to an undrogued buoy.
- **A Markov chain spreads things out.** Steps of 5 days forget where a buoy came from, which spreads arrivals in time;
  10-day steps give the same answer.
- **Coasts.** Buoys rarely reach a beach; arrival is counted at the cells within 150 km (100 km gives the same answer).
- **Dependence of the finds.** As in every drift run, the 19 finds are multiplied as if independent; see
  `drift-clusters.md`.
