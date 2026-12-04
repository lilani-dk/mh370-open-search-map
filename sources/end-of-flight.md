# End of flight: weighing the evidence instead of choosing one number

*Built 3 December 2026 by `src/end-of-flight.js` -> `sources/end-of-flight.json`, the variant run
`node src/combined.js sources/combined-eof-config.json --out=data/combined-eof.json`, and the global run
`node src/combined.js --global=800 --eof-evidence` -> `sources/global-sensitivity-eof.json`. A model study, not a finding.
The default model and the dated forecast are unchanged.*

**Why this matters.** The global sensitivity study (`sources/global-sensitivity.md`) showed that two end-of-flight
assumptions explain about three quarters of the uncertainty in P(missed by every search) and in how much probability lies
near the arc:

- **w**, the chance that nobody was flying at the end. The combined model uses 0.85, the midpoint of a judgement;
- **the width of the no-pilot spread**: the DSTG kernel (15 NM disc and a 30 NM Gaussian tail, Davey et al. 2016) or the
  narrow kernel of the First Principles Review (99 % within 25 NM).

## The no-pilot spread: the evidence came after the DSTG kernel

The First Principles Review (ATSB, December 2016, pp.16-17) lists what was new after the 2015 search definition:

- the flaps "were likely in a retracted position" (debris examination);
- the final two BFOs "indicated that the aircraft was likely to be on an unstable flight path";
- "recent simulations showed high rates of descent broadly consistent with the BFO analysis. These simulations indicated
  that the aircraft was likely to be within 15 NM of the 7th arc."

It concludes this "provided significantly more weight to the aircraft being located closer to the arc", and that "99% of
the DST Group analysis results lie within 25 NM to the east and west of the arc". The DSTG kernel predates that evidence.
**So the narrow kernel is the evidence-based choice for an end with nobody flying.** I keep a share of the wider kernel
(mix 0.7-1) in the global run.

The Review also notes (footnote 3) that the aircraft was probably below the 40,000 ft of the reference arc at the last
transmission, which puts the true arc slightly to the north-west. That shift (up to about 10 km at sea level) is not
modelled here.

## w: the chance that nobody was flying, from four pieces of evidence

Each piece gets a likelihood ratio LR = P(evidence | nobody flying) / P(evidence | someone flying), as a range. **The
ranges are my judgement from the cited sources**, written out so they can be argued with and changed in
`src/end-of-flight.js`. The prior is deliberately open: P(nobody flying) uniform 0.2-0.8.

| Evidence | LR range | For "nobody flying" | For "someone flying" |
|---|---|---|---|
| Final BFOs: 2,900-15,200 ft/min at 00:19:29, then 13,800-25,300 ft/min 8 s later (ATSB 2017 p.101) | 3-20 | Matches the no-pilot simulations; ATSB: "ruled out a controlled unpowered glide with the intent to extend range" | A pilot could have dived and then recovered (Ulich et al. 2020; Blelly & Marchand 2023); 8 seconds of data |
| Flaps most likely retracted (ATSB 2 Nov 2016) | 1.2-3 | Flaps stay up with nobody flying | A ditching would normally use flaps; a glide for range would not (Vance 2018 argues flaps down) |
| Debris break-up: small fragments, cabin pieces, both wings and tail (MSIR 2018; ATSB) | 1-3 | A high-energy impact | A failed ditching can break up too; the analyses are not peer reviewed |
| Hours of steady flight with no sign of input (route fits) | 0.5-2 | Fits nobody acting | A pilot could let the autopilot fly until fuel ran out |

**Result** (200,000 draws, each LR log-uniform in its range):

- combined LR: median 25 (5-95 %: 7-95);
- **w = P(nobody flying at the end): median 0.96, 5-95 % 0.81-0.99** (mean 0.94).

The combined model's 0.85 is at the low end of this range. A glide stays possible at a few per cent, and the variant
runs below keep it in.

## What changes in the combined model

| | Default (w 0.85, DSTG kernel) | Evidence-based end (w 0.96, narrow kernel 85 %) |
|---|---|---|
| P(missed by every search) | 0.401 | **0.159** |
| 50 / 80 / 95 % areas | 65,700 / 178,300 / 383,200 km² | 52,000 / 158,600 / 329,300 km² |
| Share within 25 NM of the arc | 14 % | **59 %** |
| Share 40-70 NM from the arc | 54 % | 26 % |
| Arc latitude 36.5-41.5°S | 76 % | 81 % |

**The leads move to the south-west end of the arc.** The best four windows are all at 39.6-40.2°S, 83.8-85.3°E, on
the arc (within 3 NM), never searched:

| # | Centre | From arc | Share |
|---|---|---|---|
| 1 | 39.58°S 85.34°E | 2.6 NM SE | 1.47 % |
| 2 | 39.76°S 84.80°E | 0.7 NM NW | 1.00 % |
| 3 | 40.00°S 84.30°E | 0.5 NM SE | 0.64 % |
| 4 | 40.22°S 83.78°E | 0.6 NM SE | 0.32 % |

The other leads in the top 10 lie inside the 2014-17 sonar coverage at 37.3-38.6°S. They rank only because of the 5 %
that search could have missed, and they are not new ground.

**Global run with the evidence-based end** (800 draws, every other assumption still drawn as in `global-sensitivity.md`):

| | Wide ranges | Evidence-based end |
|---|---|---|
| P(missed), mean (5-95 %) | 0.38 (0.22-0.55) | **0.22 (0.13-0.33)** |
| Within 25 NM of the arc | 30 % | 63 % |
| South of 39.5°S | 19 % | **27 %** |
| Suggestion A | 1.2 % | 0.8 % |
| Suggestion B | 5.3 % | **2.9 %** |
| Ocean Infinity zone not yet worked | 6.0 % | 8.1 % |

Suggestion B was built on the wide kernel's tail just outside the searched strip. With the narrow kernel most of that
tail is gone, so B loses most. Under this end-of-flight model, the unsearched south-west end of the arc is the strongest
single place.

## Limits

- The likelihood ratios are judgements. They are explicit and sourced, but a different reader could set them
  differently. With the ranges halved at the top end, w drops to about 0.9 and the conclusions hold.
- The narrow kernel comes from simulations that are not public; it is taken from the ATSB's summary.
- The south-west lead depends on the route prior reaching 40-41°S, which the route fit's profiles do (13 % of their peak
  at 40°S with ERA5 winds). The route prior is itself in question (`sources/arc-likelihood.md`).
