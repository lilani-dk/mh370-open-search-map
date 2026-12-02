# Why my two models disagree about where to look

*Frederik Lilani and Claude, 2 December 2026. `node src/reconcile.js` → `sources/reconcile.json`.*

**The question.** My suggestion area (`sources/suggestion.md`, 35.3-36.2°S, about 63 km east of the 7th arc) holds
about a third of what is left in the "What's left" model, but only 2 % in the combined model (`sources/combined.md`)
that the dated forecast uses. Which ingredient makes the difference?

**Method.** I ran the combined model as a ladder. The first step is set up like "What's left": the published estimates
exactly as `src/residual.js` builds them, with no evidence factors. Each later step switches on one more ingredient.
The last step is the combined default. Every step uses the same searches and detection rates. The guard that lets the
first two steps run is applied to a temporary copy, so `src/combined.js`, which is hashed into the forecast, is unchanged.

| Step | Suggestion area | Ocean Infinity zone | 33-36°S | 36-39°S | 39-41.5°S |
|---|---:|---:|---:|---:|---:|
| 0. As "What's left" (published estimates) | **33.1 %** | 48.3 % | 68.5 % | 2.7 % | 1.3 % |
| 1. + lower detection at the edge of the sonar swath | 33.1 % | 48.3 % | 68.5 % | 2.7 % | 1.4 % |
| 2. + my end-of-flight spread; published estimates used only for their latitude | **5.3 %** | 27.1 % | 53.0 % | 12.7 % | 3.6 % |
| 3. + my route fit instead of the published estimates | **0.3 %** | 2.0 % | 3.8 % | 65.5 % | 29.5 % |
| 4. + drift | 0.8 % | 4.3 % | 8.2 % | 58.5 % | 26.3 % |
| 5. + 2014 aerial search | 1.2 % | 5.7 % | 10.9 % | 64.1 % | 23.4 % |
| 6. + French Pléiades objects | 2.1 % | 8.5 % | 16.1 % | 60.3 % | 21.9 % |
| 7. + barnacle and sound (= the combined default) | 2.0 % | 8.8 % | 16.8 % | 59.1 % | 21.5 % |

## What it shows

1. **Two point estimates carry the suggestion area.** The suggested starting point (35.73°S 92.99°E) is 5 km from
   Blelly & Marchand's 2023 point (35.70°S 93.03°E) and 22 km from CSIRO's 2017 best point (35.6°S 92.8°E). In
   "What's left" these points have their own small footprints, so their weight lands on that exact spot. Step 2 keeps
   only their latitude and spreads it with the end-of-flight kernels, the way the combined model treats every crash
   latitude. The area's share then drops from 33 % to 5 %.
2. **The latitude comes from which analyses you trust.** The published estimates sit mostly at 33-36°S: CSIRO's drift
   work, the First Principles Review area and several independent points. My route fit is built only on the satellite
   data, with ERA5 winds, and it points to 36-41°S. So does the DST Group's satellite-only analysis (36.1-39.5°S,
   peak near 38°S). Replacing the published estimates with my route fit is the largest single step: the zone drops from
   27 % to 2 %.
3. **The evidence pulls part of the way back.** Drift, the aerial search and the French objects together move 33-36°S
   from 4 % to 17 %, but not to the published level.

In short, the two models are not in conflict on the data. They differ on whether to weight the published estimates
(drift-informed, centred on 33-36°S) or a satellite-only route fit (36-41°S). The suggestion area is where two published
points agree. The combined model's leads are the unsearched strips at 36.7-39.2°S just outside the 2014-17 search width.
