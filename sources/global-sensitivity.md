# Which assumption decides where to search? Global sensitivity of the combined model

*Built 3 December 2026 by `node src/combined.js --global=800` (`src/global-sens.js`) -> `sources/global-sensitivity.json`.
A model study, not a finding. The default model, its files and the dated forecast are unchanged.*

**Question.** The combined model (`sources/combined.md`) rests on about fifteen assumptions. Its 34 sensitivity runs change
one at a time. If all of them are uncertain at once, which ones decide the answers that matter for a search: how much is
left in suggestion A, in suggestion B, in the part of Ocean Infinity's zone not yet worked, north or south along the arc,
and near or far from the arc?

## Method

- **800 draws.** In each, every assumption is drawn at once from the range in the table below (uniform; categories equally
  likely; fixed seed 20261203), and the full model is rerun on the 0.02° grid.
- **What is measured** in each draw: the share of the remaining probability inside A, inside B, inside the Ocean Infinity
  zone as described minus its 2025-26 AIS footprint, in four arc-latitude bands, and within 25 NM of the arc; and
  P(missed by every search).
- **Ranking.** The first-order index S1 of an input is the share of an output's variance that the input explains alone
  (Var(E[Y|X]) / Var(Y), estimated with 10 equal-count bins). An input the model never reads ("dummy") is drawn too: its
  index, 0.01-0.02, is the noise floor.
- **Check.** The default configuration reproduces the published numbers: A 2.0 %, B 8.7 %, P(missed) 0.401, and the
  arc-latitude shares of `combined.md`.

| Input | Range drawn | Why |
|---|---|---|
| End with nobody flying (w) | 0.5-1 | ATSB: the final BFOs rule out a controlled glide; glide supporters disagree |
| Width of the no-pilot spread | DSTG kernel ... First Principles Review kernel (mix 0-1) | 15 NM + 30 NM tail against sd 9.7 NM |
| Piloted glide | straight on 100 NM / any direction 100 NM / 140 NM | ATSB 2015; Ulich et al. 2020 |
| Route prior | my route fit with a late manoeuvre allowed (BIC-weighted) / without | `flight-manoeuvre.md` |
| Drift weight β | 0-1 | the drift fit counts from not at all to fully |
| 2014 aerial search, chance to spot debris | off / 0.25 / 0.5 / 0.75 | AMSA charts, `aerial-2014.md` |
| French Pléiades objects were debris | 0-0.8 | never confirmed |
| French radar box was debris | 0-0.5 | only a box was published |
| Barnacle factor, sound factor | on / off | both weak |
| Detection: 2014-17 / steep ground / far-range band / OI 2018 / OI 2025-26 | 0.85-0.99 / 0.5-0.9 / 0-0.95 / 0.5-0.95 / 0.5-0.95 | as `combined.md` |

## Results

| Output | Default | Mean (5-95 %) over draws | What decides it (S1) |
|---|---|---|---|
| Share in A | 2.0 % | 1.2 % (0-5.6 %) | **route prior 0.45**, aerial 0.08, French 0.06 |
| Share in B | 8.7 % | 5.3 % (0.6-9.8 %) | **route prior 0.41**, width of the no-pilot spread 0.18, drift 0.09 |
| Ocean Infinity zone, not yet worked | 8.5 % | 6.0 % (0-24 %) | **route prior 0.58**, aerial 0.08 |
| North of 33°S | 2.6 % | 11 % (0-64 %) | **route prior 0.33, drift 0.18** |
| 33-36.5°S | 21 % | 14 % (0.1-51 %) | **route prior 0.65** |
| 36.5-39.5°S | 62 % | 57 % (7-79 %) | **route prior 0.58**, drift 0.14 |
| South of 39.5°S | 14 % | 19 % (2-35 %) | **route prior 0.57**, width of the spread 0.10, glide 0.07 |
| Within 25 NM of the arc | 14 % | 30 % (13-60 %) | **width of the spread 0.46, w 0.30**, 2014-17 detection 0.09 |
| P(missed by every search) | 0.401 | 0.38 (0.22-0.55) | **width of the spread 0.44, w 0.28**, glide 0.11 |

- **B holds more than A in 649 of 800 draws (81 %).** The 36.5°S-and-south part of the arc holds more than the part north
  of it in 616 of 800 (77 %).
- **Along the arc, one question decides almost everything: did the aircraft make a second manoeuvre after its turn
  south?** With the manoeuvre families allowed, the northern second-turn routes (31.5-34.4°S) carry the share in A (2.6 %
  on average), in the Ocean Infinity zone (13 %) and at 33-36.5°S (29 %). Without them those shares are almost zero
  (0.03 %, 0.2 %, 1.2 %) and 73 % lies at 36.5-39.5°S.
- **Across the arc, the end of the flight decides**: how wide the spread is if nobody was flying, and how likely a glide
  is. Together they explain three quarters of the variance of P(missed) and of the share near the arc.
- **The drift weight comes third**, mainly for the north (S1 0.18 for north of 33°S).
- **Inputs that do not matter** (S1 at the noise floor for every output): the barnacle and sound factors, the far-range band,
  OI 2018 and 2025-26 detection rates, steep-ground detection. Refining them would not change where to search.

## What follows for the next steps

1. **First, test the late manoeuvre on its own terms.** Is a second turn something the satellite data needs, or only
   allows? A path with no autopilot assumption at all (any position on each arc, any speed and track between them) gives
   the satellite likelihood along the whole arc without that choice. That is the next analysis (`sources/arc-likelihood.md`).
2. **Second, the end of flight**: an explicit model of how far from the arc it ended, from the final BFOs, rather than a
   choice between two kernels.
3. **Third, the drift**: it is the only input that moves the north by itself.
4. **Not worth more work for the search question:** the barnacle (also shown uninformative by `barnacles.md`, re-check of
   3 December 2026), the Perth Canyon sound and the detection rates of the later searches.

**Done, 3 December 2026:**

- **Steps 1 and 2.** `arc-likelihood.md`: without an autopilot law, the satellite data cannot place the end between 27°S and
  40°S. Near-steady flight puts 85 % of the likelihood at 33-39.5°S, but how that splits between A and B depends on whether
  ground or air speed is held. `end-of-flight.md`: weighing the evidence gives w ≈ 0.96 with the narrow kernel, which halves
  P(missed) and moves the best leads to the never-searched 39.5-40.2°S stretch on the arc (scored in `candidates.md`).
- **Sound.** `hydro-reconcile.md`: no published sound stands out from chance, and HA01 hears 34-38°S best.
- **Step 3, the drift ensemble,** is under way (`drift-ensemble.md`).
