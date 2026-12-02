# Fuel check of the route fits (sources/fuel-check.json)

Built by `node src/fuel-check.js` on 2026-12-02 (owner request). Question: do our steady autopilot routes
(`sources/flight-paths.md`) still have fuel until about **00:17:30 UTC**, when the ATSB puts the left engine's flame-out,
two minutes before the final log-on at 00:19:29?

## Inputs (all open)

- **Fuel at Arc 1 (18:28:06): 73,908 lb = 33,524 kg.** Boeing Performance Analysis, Safety Investigation Report Appendix
  1.6E, Table 3, p.5 (mirror: https://www.mh370report.com/pdf/Boeing%20Performance%20Analysis%20Appendix-1.6E.pdf). Boeing
  started from the last ACARS fuel (43,800 kg at 17:06:43, SIR Table 1.9A) and assumed realistic radar-leg speeds; Rolls-
  Royce's left/right engine efficiency difference is included.
- **Endurance from Arc 1 by flight level and speed, standard atmosphere:** Boeing Table 4, p.6 (checked against the
  appendix text). FL350: Mach 0.694 → 6.6 h, 0.769 (MRC) → 6.2 h, 466 kt → 5.9 h, 0.824 → 5.6 h, 0.867 → 4.7 h. FL400:
  0.727 → 6.1 h, 0.818 (MRC) → 6.0 h, 0.828 → 5.9 h, 0.861 → 5.0 h. The 466 kt row is printed with Mach "0.824", a repeat
  of the row above; at standard FL350 466 kt is Mach 0.808, which is used here. Times are rounded to 0.1 h.
- **Temperature correction:** fuel flow × (1 + 0.03 × ΔTAT / 10 °C), ΔTAT = ΔSAT × (1 + 0.2 M²) (Ulich, Godfrey, Banks &
  Iannello 2020, "The Final Resting Place of MH370", App. A, eq. A-1 to A-3). ΔSAT is the ERA5 temperature minus the
  standard atmosphere, averaged over each route's handshake positions after the turn. The 17:06 ACARS snapshot itself
  shows ISA+10.5 °C at FL350 (SIR Table 2.4A).
- **Speed:** the satellite fit fixes the true airspeed, not the flight level, so each route's true airspeed (from its Mach
  at 35,000 ft and the ERA5 temperature) is checked at both FL350 and FL400.

**Uncertainty, 1σ ≈ 10 minutes:** fuel at 18:22 (±600 kg, our estimate of Boeing's assumptions) ±6 min, table rounding
±3, engine/fuel-flow factor ±1.5 % ±5, air-conditioning and electrical loads ±3.5, temperature ±1. A route "fits" if it
runs dry within ±20 min (2σ) of 00:17:30. For comparison, the Independent Group, with Boeing tables that are not public,
quotes ±4 min 15 s.

## Results

| Route (`flight-paths.md`) | True airspeed | FL350: runs dry | FL400: runs dry |
|---|---|---|---|
| LNAV great circle, Mach 0.834, ends 38.19°S | 489 kt | 23:43 (−34 min): too early | 23:43 (−34 min): too early |
| Constant true track, Mach 0.823, ends 37.75°S | 482 kt | 23:57 (−20 min): borderline | 00:02 (−15 min): fits |

With Mach held fixed (constant true track; LNAV gives the same times):

| Mach at 35,000 ft | True airspeed | Ends at | Fit χ² (best 7.5) | FL350 | FL400 |
|---|---|---|---|---|---|
| 0.79 | 463 kt | 35.8°S | 41.9 | 00:21 (+4) | 00:28 (+11) |
| 0.80 | 469 kt | 36.3°S | 22.7 | 00:17 (0) | 00:27 (+10) |
| 0.81 | 475 kt | 36.8°S | 12.4 | 00:11 (−6) | 00:22 (+5) |
| 0.82 | 481 kt | 37.6°S | 7.7 | 00:00 (−17) | 00:06 (−11) |
| 0.83 | 486 kt | 38.0°S | 9.3 | 23:48 (−29) | 23:50 (−27) |
| 0.84 | 492 kt | 39.0°S | 18.1 | 23:36 (−41) | 23:33 (−44) |

## What it shows

- **Fuel prefers the slower end of what the satellite data allow.** The best satellite fits (Mach 0.82-0.83) burn fuel
  15-35 minutes too fast for a steady flight at constant speed and height; Mach 0.80-0.81 (about 469-475 kt) lasts until
  00:17. Those routes fit the satellite data less well (χ² 12-23 against 7-8) and end at **35.8-36.8°S**, about 1° north
  of our best routes.
- **That does not open a new area:** at 35.8-36.8°S the 7th arc was covered by the 2014-17 sonar search for ±40 NM, except
  a small part at the western edge near 35.8°S. Fuel pulls the answer north, but not out of the searched band.
- The same tension is in the Independent Group's work: ordinary flight at Long Range Cruise runs dry around 00:06-00:11 in
  their model, so they need fuel savings (air-conditioning packs off, a period on one engine) to reach 00:17:30 (UGIB 2020,
  pp.118-119). A slower speed schedule that falls as the aircraft gets lighter, as LRC and cost-index speeds do, also saves
  fuel; Boeing's table holds speed constant.
- **Limits:** constant level and speed (Boeing's table); standard air with our temperature correction; fuel at Arc 1 depends
  on Boeing's assumed radar-leg speeds; air-conditioning and electrical loads not modelled; ±10 min 1σ. This is a
  consistency check, not a new route fit.

Sources: SIR Appendix 1.6E (Boeing); SIR Tables 1.9A and 2.4A; ATSB, *Definition of Underwater Search Areas* (3 Dec 2015)
pp.8, 16-17 (right engine first; flame-out 00:17); Ulich, Godfrey, Banks & Iannello (2020), App. A.
