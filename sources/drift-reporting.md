# Where would the debris have been found? Reporting effort on every coast

*Built 4 December 2026 by `node src/drift-reporting.js` -> `sources/drift-reporting.json` (coast: `node src/coast-effort.js`
-> `sources/coast-cells.json`; runs: `sh src/drift-leeway-run.sh [ccmp]`). A model study, not a finding. The drift layer,
the combined model and the dated forecast are unchanged.*

**Question.** The drift test (`drift.md`) penalises a start for sending debris to Western Australia, where none was found,
and assumes a piece there would be found as readily as one in Mozambique. But a piece is only found where people walk the
beach, and most of the Indian Ocean's coast is nearly empty. Does the drift answer survive when every coast is weighed by
how likely a piece there was to be found and reported?

## Method

- **The coast.** The Indian Ocean coastline (Natural Earth 1:10m, public domain; 17-125°E, 47°S-25°N) cut into 882 stretches
  of 1°, 139,550 km in all.
- **People along it.** People living within 10 km of each stretch, 2015 (GHSL GHS-POP R2023A, 30 arc-seconds, European
  Commission JRC, CC BY 4.0): 407 million in all. Examples: Reunion 431,000; Perth 450,000; Shark Bay 716.
- **Arrivals.** The drift model (`drift.js`, OSCAR currents, MERRA-2 or CCMP wind, windage 0.5/1.5/2.5 %) now also records,
  for every start on the arc, the share of its particles that came within 50 km of each stretch by the end of 2016.
- **Reporting effort.** Effort on a stretch = its length x (people per km)^γ: γ = 0, every km of coast equal; γ = 1,
  proportional to people; γ = 0.5 between. Expected finds on a stretch = arrivals x effort.
- **Two scores.** *Where only*: are the finds on the stretches where most finds would be expected (a multinomial over all
  stretches; no dates)? *Where and when*: the drift test's own by-date terms for the 19 finds, with the Western Australian
  "no finds" term replaced by a "no finds" term for every stretch with no MH370 find.

## Results

| Wind | Effort | Where only: best start, 33-40°S | Where and when: best start, 33-40°S |
|---|---|---|---|
| MERRA-2 | every km equal (γ 0) | 30.25°S, 0.1 % | 31.5°S, 0.0 % |
| MERRA-2 | between (γ 0.5) | 30.25°S, 0.4 % | 31.5°S, 0.0 % |
| MERRA-2 | people (γ 1) | 30.25°S, 0.2 % | 30.75°S, 0.0 % |
| CCMP | every km equal | 30.25°S, 1.7 % | 30.5°S, 0.0 % |
| CCMP | between | 30.25°S, 3.2 % | 30.5°S, 0.0 % |
| CCMP | people | 30.25°S, 1.4 % | 30.5°S, 0.0 % |

Where the expected finds would have been, for a start at 37.5°S (MERRA-2 wind):

| Region | Every km equal | People |
|---|---|---|
| Western Australia | 39 % | 7 % |
| Madagascar | 22 % | 15 % |
| Tanzania | 14 % | 42 % |
| Reunion, Mauritius, Rodrigues | 5 % | 15 % |
| Kenya, Somalia | 5 % | 10 % |
| Mozambique | 4 % | 4 % |
| Indonesia | 2 % | 4 % |
| South Africa | 0.5 % | 1 % |

- **Weighing coasts by people does not move the answer.** Every variant puts the best start at 30-31.5°S and gives
  33-40°S at most 3 %.
- **The Western Australian term was weaker than it looked, and it was not what decided.** If finds follow people, only
  about 7 % of the finds from a 37.5°S start would be expected in Western Australia, not 39 %. But the finds themselves
  already decide: a southern start sends too few pieces to Mozambique and South Africa, where 10 of the 19 were found, and
  sends them too late.

## Limits

- **People are not searchers.** Most MH370 finds came from a few people searching on purpose (Blaine Gibson and others in
  Mozambique and Madagascar) after the flaperon was found in 2015; population cannot capture that. A search effort aimed
  where the drift studies of 2015-16 pointed would favour the same coasts, so the finds' places are partly the result of
  where people looked.
- **Arrival by the end of 2016**, within 50 km of the coast, with no beaching; the *where only* score ignores dates.
- **Coarse cells.** 1° stretches; each populated pixel counts for its own 1° cell only.
