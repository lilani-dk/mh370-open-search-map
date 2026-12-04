# MH370 debris catalogue: what each piece tells a model

*Built 3 December 2026 by `node src/debris-catalogue.js` -> `sources/debris-catalogue.json`. Facts were read from the
Malaysian report and its appendices, the ATSB debris updates and the Geoscience Australia record; the JSON lists every
source with its link. Nothing is copied from them. `likely-estimates.json` (an input to the dated forecast) is unchanged.*

**Question.** The drift test (`drift.md`, `drift-ensemble.md`) treats all 19 placed finds alike: each must be reached before
its find date. Do the reports hold more than that? Four things could change a model: how sure the identification is, an
earlier sighting than the find date, a minimum time afloat from the fouling, and the side of the aircraft and the damage.

## Identification confidence

| Tier (Malaysian summary, 30 Dec 2018) | Pieces | Weight in the ensemble's tier variant |
|---|---|---|
| Confirmed | 3 (items 1, 10, 19) | 1 |
| Almost certain | 7 | 0.95 |
| Highly likely | 8 | 0.8 |
| Likely | 3 (items 7, 12, 31) | 0.5 |

**Effect:** weighting each find's term by its tier changes nothing that matters in the drift ensemble: the best latitude and
the band shares stay the same (`drift-ensemble.md`). The north-of-the-arc pull does not come from the weakly identified
pieces.

## Find dates are upper bounds, and one is earlier

A find date is the latest a piece can have arrived. Only one piece has a documented earlier sighting:

- **Item 4, the engine cowl "Roy" (Mossel Bay):** photographed on the beach on **23 December 2015**, already well colonised by
  barnacles (ATSB update 2). The official date is 22 March 2016, so the bound tightens by 90 days.
- Item 2 was found in December 2015 but reported in March 2016; its find date is already the December one.
- Every other piece: no earlier sighting was found.

**Rerun with Roy's earlier date** (OSCAR, 19 finds, `DRIFT_DATES='{"item-04":"2015-12-23"}'` ->
`drift-results-roy.json`): the posterior is **identical** to the run with the official date (best 26.5°S, 68 % 30.5-25.75°S).
The date does cut real paths: of the 12 sampled particle arrivals at Mossel Bay in the stored paths, 6 come after
23 December 2015. But so few particles reach Mossel Bay from any start (a share of about 0.0001) that the find's term sits
below the model's floor (eps = 0.001) everywhere on the arc. In this test the cowl find hardly counts, with either date.
Mossel Bay, west of the Agulhas Current's turn, is hard for the coarse current fields to reach at all.

## Minimum time afloat from fouling

Only items 1-5 were examined biologically. The fastest measured growth of the goose barnacle *Lepas* is 1.45 mm per day
(Mesaglio et al. 2021), so the largest shell gives a hard lower bound on time afloat:

| Piece | Evidence | Afloat at least | Days from crash to find |
|---|---|---|---|
| Item 1, flaperon | barnacles up to 36 mm | 25 days | 509 |
| Item 3, "NO STEP" | vermetid *Petaloconchus*, 8-12 months old, living on the part (Geoscience Australia) | 240 days | 722 |
| Item 5, closet panel | 386 barnacles up to 20 mm; GA: 45-105 days, likely 45-50 | 45 days | 754 |
| Item 2 | juvenile *Lepas* and bryozoans: weeks | not sized | - |
| Item 4 | barnacles in December 2015, never measured | not sized | - |

**Effect: none, though item 3 comes close.** In the stored particle paths of the OSCAR drift run (`data/drift-paths.json`,
up to 300 sampled arrivals per find), the earliest modelled arrivals are 389 days at Reunion (item 1), 249 days at
Vilankulo (item 3) and 206 days at Rodrigues (item 5). All are later than the fouling bounds (25, 240 and 45 days), so no
particle is excluded. Item 3's bound would start to cut only the very fastest paths if *Petaloconchus* were at the old end
of its 8-12 month range. The
fouling that does carry information is the flaperon's 120-day window of the last growth (Al-Qattan et al. 2023), already in
the drift test, and its sea-temperature record, which `barnacles.md` found uninformative about the latitude.

## Left and right

| Count (official identifications) | Right | Left | Two-sided binomial p, equal shedding |
|---|---|---|---|
| All external pieces with a stated side | 10 | 2 | 0.04 |
| Adding item 8 (No. 1 flap fairing, left by its number) | 10 | 3 | 0.09 |
| Wing, flap fairings and stabiliser only | 7 | 2 | 0.18 |

Four external pieces (items 4, 6, 7, 12) have no known side; four are cabin parts. Of the never-examined pieces, the
Jeffreys Bay spoiler and "NO STEP 2" are said to be right-side, the "Tataly" panel left.

**What it shows:** more right than left, but on wing parts alone not beyond chance. The right-side count includes the fin
skin and the nose gear door, which sit on the centreline or the fuselage. The skew fits the independent reading that the
right wing broke up first (Exner & Thompson 2021; Gibson & Godfrey 2022 say the tally "does not prove" it). It says nothing
about where on the arc the aircraft came down.

## Damage

| Mode in the official appendix | Pieces |
|---|---|
| Tension, fibre pull-out without kinking or core crush | 9 (items 6, 7, 8, 9, 12, 15, 18, 20, 26) |
| Compression of the inner laminate | 1 (item 22, fin panel) |
| Fastener pull-through with twist | 1 (item 27) |
| Flap retracted at separation; flaperon probably neutral | items 19 and 1 (ATSB) |
| Not described | 7 |

No official appendix says whether a piece came off in the water or in the air. The retracted flap (ATSB, "much less
likely" with flaps extended) argues against a controlled ditching. The tension failures and the Jeffreys Bay spoiler fit a
high-energy break-up; those readings are the independent authors', not the investigation's. This is the evidence weighed in
`end-of-flight.md`; the catalogue adds no new item to it.

## Pieces never examined

| Piece | Found | Place | Status |
|---|---|---|---|
| Right inboard spoiler fragment | late Aug 2020 | Jeffreys Bay, South Africa (34.04°S 24.91°E) | photographs; the South African CAA holds it |
| "NO STEP 2" leading-edge fragment | reported Dec 2025 | near Evatra, south-east Madagascar | photo assessment only |
| "Tataly" panel, possibly the left trunnion door | Mar 2017 (shown 2022) | Antsiraka South Beach, Madagascar | independent report; barnacles not sized |
| "BrokenO" panel | 2019 | Madagascar | independent report |

None is in a model here. Each would need an official identification first. The spoiler and the trunnion-door panel are the
only ones with a place and date good enough for the drift test, and both were found late (2017, 2020), so a find date as
an upper bound would add almost nothing. Barnacles on the trunnion-door panel, if they still exist or are photographed, are
the one new fouling sample that could be measured (`MH370 evidence requests`, request 1 covers the flaperon only).

## What follows

- **The catalogue does not move the search.** Tier weights, the fouling bounds and the side tally leave every drift answer
  where it was. The earlier Roy sighting is the only fact that enters the drift test as a new constraint, and it changes
  nothing either, because the model almost never reaches Mossel Bay.
- **Fouling data are thin.** Sized shells exist for two pieces. Photographs of the later pieces as found, if any show
  barnacles, are the cheapest way to add more.
- Date conflicts between sources (items 2, 4, 10, 19) are a few days and do not matter at the drift test's resolution;
  item 2's AP date (30 December, near Xai-Xai) is 3 days later than the official one and so would loosen, not tighten, it.
