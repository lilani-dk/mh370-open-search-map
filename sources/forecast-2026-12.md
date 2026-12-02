# A dated forecast for the 2026-27 search season

*Frederik Lilani and Claude, written 2 December 2026, before the search ship ARMADA 86 05 reached the search area (its
reported ETA is about 5 December). The SHA-256 of this file, `sources/forecast-2026-12.json`, `src/forecast.js`,
`src/combined.js` and `sources/combined.json` is in `sources/forecast-2026-12.sha256`. The commit that adds them is the
public timestamp. Nothing here will be changed after the season starts. A later forecast would be a new, dated file.*

## Why

Anyone can explain a result after it is known. A forecast written down beforehand is the only way to show whether a model
knows anything. This one uses the map's combined model (`sources/combined.md`): the route fit, the end-of-flight kernels,
the drift and sighting evidence, and every search with its detection rate. It is still marked as a draft, and the
sensitivity runs show how much it depends on its assumptions.

## The forecast

Numbers from `sources/forecast-2026-12.json` (`node src/forecast.js`).

**1. This season is unlikely to find the aircraft, if the model is right.**

| | Share of the remaining probability |
|---|---:|
| The zone Ocean Infinity described (±45 NM about the 7th arc, 33-36°S, 79,949 km²) | 8.8 % |
| The best 7,428.54 km² inside it (the area left under the contract) | 5.1 % |
| **Chance this season finds it, at most** (best 7,428.54 km², sonar detection 0.8) | **4.0 %** |
| Chance if the whole described zone were searched | 7.1 % |

The "at most" assumes Ocean Infinity picks the 7,428.54 km² that this model rates highest. Any other choice gives less.

**2. Most of what is left lies further south, outside the zone.**

| Arc latitude | Default model | Range over 34 sensitivity runs |
|---|---:|---|
| 20-30°S | 0.1 % | 0-36 % |
| 30-33°S | 2.5 % | 0-66 % |
| 33-36°S (the zone) | 16.8 % | 0-59 % |
| **36-39°S** | **59.1 %** | 2-67 % |
| 39-41.5°S | 21.5 % | 1-41 % |

The ranges are wide. Giving the drift evidence its full published weight moves most of it to 30-33°S (66 %). Using
only the published estimates moves it to the zone (49-59 %) and partly to 20-30°S (34-36 %). The default puts 89 % of what is left in ground never searched. Most of that is in two
strips just outside the 2014-17 search width at 36.7-39.2°S.

**3. My own suggestion area** (`sources/suggestion.md`, 3,930 km² at 35.3-36.2°S; 4,151 km² on the model grid) holds 2.0 % in this model. It came from
the simpler "What's left" model with the published estimates only, so the two models disagree here, and this forecast
records that.

The ten best ~300 km² windows of the model (`sources/combined.json`, leads) are all at 36.7-39.2°S, 86.9-90.3°E.

## How a result will be scored (fixed now)

- **If the wreck is found** and a position is published, run `node src/forecast.js --score <lat>,<lon>` with the files
  in this commit. It reports:
  - the model's level at the find: the share of the probability rated higher than that spot (0 = the model's best spot;
    0.5 = in the middle; near 1 = the model was badly wrong);
  - its arc latitude and band, against the table above;
  - whether it is in my suggestion area, and how far from my suggested point and the nearest of the ten leads;
  - the distance from every published point estimate, and whether it falls inside every published latitude range
    (`sources/likely-estimates.json`).
- **If the season ends without a find** and the searched area is published: the searched area's share is taken out at
  detection 0.8, and the forecast is judged by how much probability that removes. Without a published area, Ocean
  Infinity's statement of the size searched is compared with item 1.

## What this forecast does not do

- It does not say where Ocean Infinity will search. Their target is not published. The zone is drawn from a one-line
  description (`layers/oi-2025-zone.geojson`).
- A non-find in the zone is what the model expects, so it would add little. A find inside the zone would count strongly
  against the model.
