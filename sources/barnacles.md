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
