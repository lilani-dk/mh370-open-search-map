# The flaperon barnacle: does its temperature record point to a crash latitude? (phase 3)

**Question.** Barnacles grew on the flaperon while it drifted to Réunion. The oxygen isotopes in a barnacle's shell record the
water temperature it grew in. Can that record tell which part of the 7th arc the flaperon came from?

## What exists

- **Al-Qattan, Herbert, Spero, McCarthy, McGeady, Tao & Power (2023)**, "A Stable Isotope Sclerochronology-Based Forensic
  Method for Reconstructing Debris Drift Paths With Application to the MH370 Crash", AGU Advances 4(4), e2023AV000915,
  https://doi.org/10.1029/2023AV000915 (CC BY 4.0). They did not sample MH370 barnacles themselves: they reused the French
  δ18O profile of one small flaperon barnacle (A2-G1, 77 samples, Blamart & Bassinot 2016), dated it with a growth curve
  (Poupin), turned it into temperature with their own lab calibration for *Lepas anatifera*, and matched it with dynamic
  time warping to 50,000 particles in a HYCOM drift model released east of Réunion. Their conclusion: the flaperon's last
  months were spent on a path "far south of a previous isotope-based reconstruction". They give no crash latitude.
- **The data** is public, without licence restrictions: Mendeley Data, doi:10.17632/nr4vt4h8gt (version 4), including a
  daily temperature series for **25 February to 29 July 2015** (155 days).
- **The limit:** this barnacle was about 5 months old; it settled roughly 11 months after the crash. The largest and oldest
  barnacles, which might reach back towards the crash, have never been released: the flaperon is held as evidence by the
  French investigating judge. A UNSW study (Mesaglio et al. 2021, Marine Biology) found these barnacles grow much faster
  than the growth curve used, which would shorten the record further.

## What we did (reproducible: `src/barnacle-drift.js`, `src/barnacle-match.js`)

1. **Drift from the arc to Réunion.** The same open drift model as `sources/drift.md` (OSCAR currents, MERRA-2 wind,
   windage 0.5-1.5 %, eddy random walk), forward from the ATSB reference 7th arc at 00:19 UTC on 8 March 2014, 20-40°S every
   0.25°, 30 km either side. 109,350 particles for 20-30°S and 360,000 for 30-40°S (more, because few southern ones arrive).
   A particle counts as the flaperon if it is within 600 km of Réunion at some time in the 20 days before 29 July 2015
   (4,844 do; a stricter 150 km test gives 486 and the same picture). Daily positions from 15 January 2015 are kept.
2. **Sea temperature along each path:** NOAA OISST v2.1 daily (0.25°), sampled at each daily position.
3. **Match with the barnacle:** for the paper's three possible barnacle ages (growth from 17 January, 25 February or
   5 April 2015 to the find), the root-mean-square difference between the path's sea temperature and the barnacle's, both
   absolute and after removing a constant offset (which absorbs the calibration question: the published series and the
   paper's own table use different calibrations, about 0.6 °C apart).

## What we found

- **No route fits well.** In every latitude band the modelled sea temperature is **2-3.5 °C warmer** than the barnacle's
  (median), and after removing the offset the shapes still differ by 1.2-1.8 °C. The bands barely differ.
- **Why:** the barnacle drops from 27 °C to about 23.5 °C by mid-March 2015 and stays at 23-24 °C until late July. All model
  routes that reach Réunion in time come west along about 19°S in the warm South Equatorial Current, 27-29 °C in March-April.
  Water of 23 °C at that season lies around 28-32°S. Like Al-Qattan et al., the barnacle says the flaperon spent its last
  months further south than the common route; our model does not produce such a route that still reaches Réunion in time.
- **The few that do fit** (RMSE under 1 °C: 47 of 4,844 for the 25 February age, 113 for 5 April) come from 20-35°S at
  1-3.5 % per band. From **35-40°S almost none do**: 1 of 330 and 0 of 328 (about 6 would be expected for the 5 April age if
  the band fitted like the others). This leans against the far south, including the southern half of our suggested area,
  but it is weak: it is the tail of a poor match, not a good match.

## Limits

- The drift model's skill over 16 months is modest (`sources/drift.md`, tested against 335 drifters); routes into Réunion
  depend on small-scale currents a 0.25° product smooths out.
- One small barnacle, one isotope profile; its age model and its calibration are both disputed.
- OISST is a sea-surface temperature; a barnacle under a floating flaperon lives in the top metre, which is close but not
  identical, especially in calm sunny weather.

## What would settle it

1. **Release of the large flaperon barnacles** (and any from the other debris) for isotope work: a record reaching back
   towards March 2014 would test crash latitudes directly, because temperatures along the 7th arc differ by several °C
   between 25°S and 38°S.
2. A higher-resolution drift model (e.g. HYCOM 1/12°, as Al-Qattan et al. used) run forward from the arc, with the same
   matching, to see whether southern routes into Réunion appear.

## Re-check, 3 December 2026: calibration and growth rate (`src/barnacle-recheck.js`, `sources/barnacle-recheck.json`)

**Why.** The match above came out 2-3.5 °C too warm in every band. The published readings of this barnacle's δ18O differ
from each other by that much (the paper's own two calibrations by 0.6-2 °C; reported gaps of 2-3 °C between the French,
Australian and US readings), and Mesaglio et al. (2021) measured Lepas growing at 1.05 mm/day on average and up to
1.45 mm/day (UNSW release, February 2021; the paper is paywalled and its new temperature equation could not be read). So
I re-ran the match from the raw δ18O profile (Table S7, 18.18 mm from the umbo to the edge, the edge on the find date)
with two things left open:

- **the calibration**, as an offset c added to the barnacle's temperature, scanned from -4 to +3 °C;
- **the growth rate**: 0.117 mm/day (the 151 days of the paper's middle age model, but linear), 0.25, 0.5, 1.05 and
  1.45 mm/day. The paper's own daily series (non-linear age model, its calibration) is kept for comparison.

A path "fits" if its sea temperature (OISST) stays within 1 °C RMS of the barnacle's. Same 4,844 drift paths as above.

| Age model | Record covers | Best offset c | Paths fitting | 35-40°S vs 20-35°S at the best c |
|---|---|---|---|---|
| Paper's series (non-linear) | 25 Feb - 29 Jul | +1.25 °C | 6.5 % | **0.17** (against the south) |
| Linear, 0.117 mm/day | 28 Feb - 29 Jul | +0.25 °C | 31 % | 0.63 |
| 0.25 mm/day | 19 May - 29 Jul | -1.0 °C | 49 % | 0.78 |
| 0.5 mm/day | 24 Jun - 29 Jul | -1.25 °C | 30 % | 1.26 |
| 1.05 mm/day (Mesaglio average) | 12 - 29 Jul | -1.5 °C | 35 % | 1.35 |
| 1.45 mm/day (Mesaglio fastest) | 17 - 29 Jul | -1.75 °C | 36 % | 1.21 |

**What it shows.**

- **The lean against the far south depends on the age model.** Only the paper's non-linear age model gives it clearly
  (0.17). With the same profile on a linear time scale it weakens to 0.63, and at any growth rate of 0.5 mm/day or more it
  reverses slightly (1.2-1.35).
- **It also depends on the calibration.** For a fixed age model the south-to-north ratio swings with c: from 0.1 to 2.7
  on the linear 151-day scale, and from 0.45 to 3.5 at 1.05 mm/day. No published calibration settles c.
- **At Mesaglio's growth rates the barnacle records only the last 12-17 days**, when every path is already near Réunion.
  It then says nothing about where the flaperon started.
- **The shape of the record fits better on a linear scale.** The median shape-only misfit is 0.93-1.03 °C at constant
  growth, against 1.38-1.55 °C with the paper's age model.

**Conclusion.** This barnacle cannot weigh crash latitudes. The earlier "leans against the far south" is an artefact of one
age model and one calibration. The combined model treats the barnacle as a weak factor (0.5-1). It should be switched off
by default, and the global sensitivity run (`sources/global-sensitivity.md`) shows how much that matters. Only the large
flaperon barnacles, if they were ever released, could carry an early-drift record (see "What would settle it").
