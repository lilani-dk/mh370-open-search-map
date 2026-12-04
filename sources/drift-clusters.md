# How much evidence are 19 pieces of debris? Linked finds

*Built 4 December 2026 by `node src/drift-clusters.js` -> `sources/drift-clusters.json`. Re-scores the stored drift runs; no
new drift runs. The drift layer, the combined model and the dated forecast are unchanged.*

**Question.** Every drift test multiplies the 19 finds' probabilities as if each piece were separate evidence. Pieces from
one break-up travel together, and three were found on the same beach on the same day, so this overstates how strongly the
finds point anywhere. How much of the drift's pull to the north survives when linked finds count less?

## Method

- **Groups.** Finds are linked when they lie within a distance and a time of each other (chains count). A group enters the
  likelihood once, as the mean of its members' log-probabilities.
- **Variants.** Each find independent (as before); same beach, same day (Riake, items 11, 12, 15); within 200 km and 60
  days (adds Mauritius items 8 and 10, and four southern Mozambique and KwaZulu-Natal pieces, items 6, 7, 9 and 20); one
  per coast (within 500 km, any date: 8 groups). And tempered: the whole likelihood scaled to be worth 10, 5, 3, 2 or
  1 independent finds.
- **Western Australia.** The expected number of Western Australian finds scales with the number of groups.
- **Members.** The six ocean-model members, weighted by buoy skill as in `drift-ensemble.md`, and the model-free buoy
  test (`drift-buoys.md`) on its own.

## Results

| How the finds count | Groups | Ensemble best start | Ensemble 33-40°S | Without the WA term | OSCAR pull, 26 vs 37.5°S (log units) | Buoys only: best start, 33-40°S |
|---|---|---|---|---|---|---|
| Each independent (as before) | 19 | 30.75°S | 0.0 % | 1.0 % | 52.1 | 23°S, 0.0 % |
| Same beach, same day once | 17 | 30.75°S | 0.0 % | 1.2 % | 46.4 | 23°S, 0.0 % |
| Within 200 km and 60 days | 13 | 30.75°S | 0.2 % | 3.4 % | 35.5 | 23°S, 0.0 % |
| One per coast | 8 | 30.75°S | 1.5 % | 9.7 % | 22.9 | 23.5°S, 0.2 % |
| Worth 5 independent finds | - | 30.75°S | 3.5 % | 12.9 % | 13.7 | 23°S, 0.6 % |
| Worth 3 | - | 30.75°S | 7.5 % | 18.6 % | 8.2 | 23°S, 3.1 % |
| Worth 2 | - | 30.75°S | 11.1 % | 22.6 % | 5.5 | 23°S, 7.0 % |
| Worth 1 | - | 30.5°S | 17.5 % | 28.2 % | 2.7 | 23°S, 16.3 % |

33-40°S is 35 % of the arc tested (20-40°S), so 35 % would mean the drift says nothing about it.

- **The direction is robust; the strength is not.** However the finds are grouped, the best start stays at about 30.75°S
  (models) and 23°S (buoys), because every find leans north on its own.
- **Most of the certainty comes from counting linked pieces separately.** The pull of 52 log units (a factor of about
  10²² between 26°S and 37.5°S) falls to 23 with one find per coast, and to under 3 if the finds are worth one piece.
- **Even worth one piece, the drift still disfavours the south.** 33-40°S gets 16-18 %, half of what no information
  would give it.

## What follows

The drift is real evidence against 33-40°S, but how strong it is depends on an assumption nobody can check: how many
independent drift paths the 19 pieces stand for. A reasonable middle (one per coast, 8 groups, or worth 3-5 finds) gives
33-40°S a few per cent from the drift alone. The combined model's drift weight below 1 already allows for this.
