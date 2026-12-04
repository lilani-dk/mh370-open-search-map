# Does each piece drift its own way? Piece-specific leeway

*Built 4 December 2026 by `node src/drift-leeway.js` -> `sources/drift-leeway.json` (runs: `sh src/drift-leeway-run.sh
[ccmp]`, one `drift.js` run per windage, 240 particles per start). A model study, not a finding. The drift layer, the
combined model and the dated forecast are unchanged.*

**Question.** `drift.md` drives every piece with the same mix of 0.5, 1.5 and 2.5 % of the 10 m wind, straight downwind.
Real pieces differ: a flaperon floats high and sails at an angle, a floor panel barely shows above the water. Does the
answer change if each piece drifts its own way?

## What is measured

- **The flaperon.** Tank tests of the real flaperon by the French DGA gave a leeway of 3.29 % of the wind at 18° to the
  left of downwind (Daniel 2016, Meteo-France, as used by Nesterov 2017, *Ocean Sci. Discuss.* os-2017-80, which also
  runs 2.76 % at 32° left). CSIRO's sea trials of a genuine 777 flaperon found it 'goes about 20 degrees to the left, and
  faster than the replicas' (CSIRO, April 2017); their 2015 runs used 1.2-1.8 %. CSIRO's full reports are on the ATSB site,
  which did not answer on 4 December 2026, so their exact leeway values are not used here.
- **Every other piece:** nothing published. The test uses classes by kind, an assumption: flaps and aileron (items 10, 19,
  26; large and buoyant) 2-3 %; interior panels (items 5, 11, 31) 1-2 %; fairings, cowlings and skin panels (the rest)
  0.5-1.5 %. And, as a check, Nesterov's physically based random leeway for thin, tilted pieces.

## Results: all 19 finds

| Variant | MERRA-2 wind: best start, 33-40°S | CCMP wind: best start, 33-40°S |
|---|---|---|
| As before: 0.5/1.5/2.5 % for every piece | 26.75°S, 0 % | 30.5°S, 0 % |
| 1 % for every piece (what the buoys favour) | 22.5°S, 0 % | 21.75°S, 0 % |
| Flaperon DGA (3.29 %, 18° left), rest as before | 30.5°S, 0 % | 30.5°S, 0.1 % |
| Flaperon 2.76 %, 32° left, rest as before | 26.5°S, 0 % | 30.5°S, 0 % |
| Flaperon 1.5 %, 20° left, rest as before | 30.5°S, 0 % | 30.5°S, 0 % |
| By kind, flaperon DGA | 26°S, 0 % | 27°S, 0.1 % |
| By kind, flaperon 2.76 %, 32° left | 26.25°S, 0 % | 26.5°S, 0 % |
| By kind, flaperon 1.5 %, 20° left | 25.5°S, 0 % | 27°S, 0 % |
| Thin random (Nesterov), flaperon DGA | 30.5°S, 0 % | 30.5°S, 0.1 % |

No assignment of leeway to the 19 pieces moves weight to 33-40°S. Lower windage (1 %) moves the answer further north.

## Results: the flaperon alone

| Flaperon leeway | MERRA-2: best start (68 %), 33-40°S | CCMP: best start (68 %), 33-40°S |
|---|---|---|
| 1.5 %, downwind | 24°S (30.25-22°S), 2 % | 30.5°S (31-22.5°S), 6 % |
| 2.5 %, downwind | 27.25°S (33.25-26.75°S), 19 % | 31.5°S (35-28.25°S), 37 % |
| **DGA: 3.29 %, 18° left** | **30.25°S (37.75-28.25°S), 51 %** | **37.75°S (38.5-29.5°S), 64 %** |
| 2.76 %, 32° left | 23.25°S (29.25-21.5°S), 6 % | 22.75°S (32.5-22.25°S), 15 % |
| 1.5 %, 20° left | 22.25°S (28.5-21°S), 2 % | 22.5°S (30-21.25°S), 5 % |

- **With its measured leeway, the flaperon fits the searched area.** Reaching Reunion in the 120 days before 29 July 2015
  from 33-40°S needs a fast, high-windage piece veering left, and that is what the DGA measured. With CCMP winds the
  flaperon's best start is 37.75°S, inside the 2014-17 search.
- **It depends on the measurement.** At 32° left, or at CSIRO-like 1.5 % and 20° left, the flaperon points north again
  (22-23°S). Which is right needs CSIRO's published leeway values.
- **It is one piece of 19.** The other 18 have no measured leeway, and every assignment keeps them pointing north of
  33°S, mainly through the early Mozambique and South African finds.

## What follows

The only piece with a measured leeway no longer contradicts the satellite data and the search area. The drift's pull to
the north rests on pieces whose leeway nobody has measured, scored as if independent (`drift-clusters.md`). Measuring the
leeway of real or replica flap fairings and panels, and publishing CSIRO's flaperon values, would test this directly.

## Limits

- **Leeway classes by kind are assumptions**, not measurements; the angle of every piece but the flaperon is set to zero.
- **OSCAR currents only** (with MERRA-2 or CCMP wind); the other current products (`drift-ensemble.md`) were not rerun.
- **CSIRO's reports were unreachable** on the day; the flaperon cases come from the DGA via Nesterov (2017) and CSIRO's
  public summary.
