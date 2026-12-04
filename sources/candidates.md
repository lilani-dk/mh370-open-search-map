# Candidate scoreboard: published end points scored on one footing

*Built 3 December 2026 by `node src/candidates.js` -> `sources/candidates.json`. A model study, not a finding. It uses
`arc-likelihood.json`, `hydro-reconcile.json`, the coverage cache of `src/combined.js` and the mean posteriors of the two 800-draw
global runs (`global-sensitivity.md`, `end-of-flight.md`).*

Candidate sites are usually argued one at a time on blogs. Here each one is put through the same four tests:

- **Reach.** Can it be reached after fuel exhaustion, within 140 NM of the 7th arc?
- **Satellite fit.** How well can a path ending there fit the satellite data (`arc-likelihood.md`)?
- **Coverage.** How much of the seabed within 25 km has been searched?
- **Remaining probability.** How much of the combined model's remaining probability lies within 25 km, under the default
  ranges and under the evidence-based end of flight? Density is given relative to the mean inside the 95 % area: above 1 means
  better than a typical part of the area worth searching.

| Candidate | From the arc | Satellite fit: free / near-steady (air frame), likelihood vs best | Searched within 25 km | Remaining probability within 25 km (default / evidence-based end) | Verdict |
|---|---|---|---|---|---|
| **Anderson 2026, off Java** (8.36°S 107.92°E) | on the arc | **1 in 4,000** / ~10⁻⁵⁰ | never | outside the model (north of 18°S) | **Ruled out by the satellite data.** Even free paths miss the BFOs by 8-14 Hz from 19:41 on. HA01 could not hear this end at all (`hydro-reconcile.md`); his 01:15 event is 56 min after the last transmission |
| **Lyne, Penang-longitude hole** (~33.0°S 100.3°E) | **197 NM east** | not applicable | never | 0 | **Not reachable.** It is beyond the longest glide after fuel exhaustion. Getting there would need about 200 NM of powered flight after the engines stopped (the 00:19 log-on came from fuel exhaustion) |
| UGIB 2020 hotspot (34.23°S 93.79°E) | 2 NM | 1.0 / 0.47 | 67 % by 2014-17 sonar, 35 % by OI 2018 | 0.01 % / 0.01 % | Fits well, but searched twice. Little is left |
| CSIRO 2017 (35.6°S 92.8°E) | 28 NM | 1.0 / 0.49 | 44 % / 53 % / OI 2025-26 8 % | 0.36 % / 0.47 % (density 1.1-1.2) | An average part of the area worth searching. Mostly searched already |
| **Smithson 2026, 39.5-40.0°S on the arc** (centre 39.75°S 84.65°E) | on the arc | 0.72 / 0.33 | **never** | **1.8 % / 4.1 % (density 5 / 10)** | **The strongest named candidate.** Never searched, and 5-10 times the typical density |
| Evidence-based end, lead 1 (39.58°S 85.34°E) | 7 NM | 0.78 / 0.45 | 16 % (edge of 2014-17) | 2.5 % / 6.0 % (density 7 / 14) | The same stretch as Smithson's, refined by the end-of-flight evidence |
| Stead / Los Alamos sound (40.95°S 81.63°E) | on the arc | 0.42 / 0.03 | never | 0.01 % / 0.02 % | Weak on the satellite fit at the arc's far end, and the sound arrives too early for an impact (`hydro-reconcile.md`) |
| Kadri 2024, 306° signal (25.76°S 101.35°E) | on the arc | 0.56 / 7×10⁻⁵ | never | ~0 | Needs a looping path and a 104-140 NM glide; its time and bearing fit no better than chance |
| Kadri 2017 E2 (43.5°S 94.5°E) | 435 NM | not applicable | never | 0 | **Not reachable** |

**DrB's "within 25 NM of the arc, outside 33-39°S".** This is a rule, not a site, so I give the share of the remaining probability
in each near-arc strip:

| Within 25 NM of the arc | Default | Evidence-based end |
|---|---|---|
| North of 33°S | 3.8 % | 9.5 % |
| 33-39°S | 12.3 % | 26.3 % |
| **South of 39°S** | **11.6 %** | **24.6 %** |
| All near-arc | 27.7 % | 60.5 % |

The southern strip, which is mostly never searched, holds as much as the whole 33-39°S strip, which is mostly searched. The northern
strip holds a third of that.

## Ranking for a ship with limited time

1. **39.4-40.2°S, within about 10 NM of the arc, around 84-85.5°E.** This combines Smithson's section, leads 1-4 of the
   evidence-based end of flight, and the southern near-arc strip. It fits the satellite data acceptably (near-steady air-frame
   likelihood about 0.3-0.45). It has never been searched.
2. **The un-worked part of the Ocean Infinity zone, and suggestion B** (`forecast-2026-12.md`). They stay where the route prior
   and the wider end-of-flight spread put weight.
3. **Not worth ship time on this evidence:** off Java, the Penang-longitude hole, Kadri's 306° crossing and the 2017 E2 position.

This is a ranking of where the remaining probability is, not a forecast that it is there. The dated forecast is unchanged.
