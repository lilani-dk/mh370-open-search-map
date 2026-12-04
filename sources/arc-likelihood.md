# The satellite data along the whole arc, without an autopilot assumption

*Built 3 December 2026 by `node src/arc-likelihood.js` -> `sources/arc-likelihood.json` (8°S to 41°S every 0.5°, plus two named
candidates). A model study, not a finding. The route fit (`flight-paths.md`, `flight-manoeuvre.md`) and the combined model are
unchanged.*

**Question.** The global sensitivity study showed that the route prior decides almost every along-arc answer (`global-sensitivity.md`).
That prior comes from steady autopilot paths: constant speed and one of five lateral modes, with or without one later manoeuvre.
Is the strong preference for about 38°S something the satellite data demands, or something the autopilot assumption adds?

## Method

- **Positions on the arcs.** The aircraft sits exactly on the measured BTO arcs at 19:41, 20:41, 21:41, 22:41 and 00:11, and
  ends at a chosen point E on the 7th arc. Between arcs it flies great circles at constant ground speed, 280-570 kt.
- **The early turn.** The early part from the last radar point uses the route fit's own N571 segment, with the turn south
  anywhere between 18:25:30 and 18:39:53.
- **BFOs fitted.** Eight BFOs are fitted with the published model: 18:25, 18:40, 19:41, 20:41, 21:41, 22:41, 23:14 and 00:11
  (`flight-paths.js`; bias 150 Hz, noise 7 Hz).
- **Cost of manoeuvring.** For every E the free positions are fitted under five costs:
  - **mu 0**: none. Any turns and speed changes are free; this is the most the data allows.
  - **mu 1 / mu 10**: (track change / 10°)² + (speed change / 30 kt)² at every arc, times 1 or 10. Mu 10 is close to a
    steady path.
  - **air 1 / air 10**: the same cost measured in heading and true air speed with ERA5 winds at FL350. An autopilot holds air
    speed and heading or track, not ground speed.
- **Reported.** The fitted objective J (BFO chi-square plus the manoeuvre cost) and the relative likelihood exp(-ΔJ/2).

## Results

| End on the arc | Free (mu 0): BFO χ² | Turning needed | Near-steady (mu 10): J | Air frame (air 10): J | Air 10: speed (TAS) |
|---|---|---|---|---|---|
| 8.4°S, off Java (Anderson) | **16.8** | 97° | 238 | 235 | 250-300 kt |
| 20°S | 3.98 | 47° | 58.9 | 59.4 | 320-340 kt |
| 25°S | 1.53 | 30° | 28.7 | 28.3 | 360-370 kt |
| 30°S | 0.44 | 17° | 11.1 | 14.0 | ~405 kt |
| 34°S | 0.13 | 11° | 4.7 | 8.1 | ~445 kt |
| 34.2°S (UGIB hotspot) | 0.13 | 11° | 4.5 | 8.2 | ~445 kt |
| 38°S | 0.18 | 10° | 4.8 | **7.1** | ~470 kt |
| 40°S | 0.94 | 12° | 7.4 | 9.5 | ~490 kt |
| 41°S | 1.89 | 14° | 9.7 | 14.1 | ~505 kt |

(J for mu 10 and air 10 includes the manoeuvre cost. The best J is 3.95 for mu 10, at 35.5-36°S, and 6.7 for air 10, at 36.5-37°S. "Turning
needed" is the total for the near-steady fit, mu 1.)

**Share of the along-arc likelihood, 20-41°S, compared with the route prior:**

| | 20-33°S | 33-36.5°S | 36.5-39.5°S | 39.5-41°S |
|---|---|---|---|---|
| Fully free (mu 0) | 42 % | 23 % | 23 % | 12 % |
| Near-steady, ground frame (mu 10) | 6 % | **46 %** | 40 % | 7 % |
| Near-steady, air frame (air 10) | 9 % | 31 % | **50 %** | 10 % |
| Route prior of the combined model (steady autopilot modes, BIC-weighted manoeuvres) | 3 % | 21 % | 62 % | 14 % |

**What this shows:**

1. **The satellite data alone cannot place the end between about 27°S and 40°S.** Fully free paths fit everywhere there to
   within χ² of 1. The data carries the latitude only together with an assumption about how the aircraft was flown.
2. **Near-steady flight puts the end at 33-39.5°S** (85-86 % of the likelihood in both frames). That agrees with every serious
   analysis since 2014. **The split inside that band is soft.** Steadiness in ground speed favours 33-36.5°S; steadiness in air
   speed and heading favours 36.5-39.5°S. The route prior's 62 % at 36.5-39.5°S comes from the exact autopilot laws (constant
   Mach with LNAV or constant true track). The data does not demand that preference, though it is consistent with it. The
   question "A or B?" therefore rests on how the aircraft was flown, not on the measurements.
3. **The north (20-30°S) needs either large manoeuvres or slow flight.** A free path to 25°S fits (χ² 1.5), but only by turning
   about 140° in total, for example looping. Any cost on manoeuvring pushes it far down: a likelihood ratio of about 10⁻⁵ at
   mu 10.
4. **The Java end (Anderson, 8.36°S 107.92°E) does not fit the satellite data at all.** Even with every turn and speed change
   free, the best path leaves a BFO χ² of 16.8 against 0.12 at the best latitude: a likelihood ratio of about 1 in 4,000. The
   fitted path has to turn about 100° east after 22:41 and slow to 250-300 kt. As a near-steady flight it is excluded
   (ΔJ > 200). The BFO residuals are 8-14 Hz at every arc from 19:41, twice the BFO noise, so this is not one bad point.

## What follows

- The combined model's route prior is one defensible reading. The flexible fits give a second one (31 % / 50 % for air 10 instead of
  21 % / 62 %), which moves mass from 36.5-39.5°S to 33-36.5°S. Using it as a sensitivity run would raise suggestion A and the
  Ocean Infinity zone and lower B. It would not move anything outside 33-39.5°S.
- **The arc-latitude question cannot be settled by refitting the satellite data again.** Only new evidence, from the seabed, from
  drift, or from released information, can settle it.

## Limits

- **Simplified legs.** The legs are great circles at constant speed between arcs. Real manoeuvres between arcs are not resolved,
  which is generous to the flexible fits.
- **No fuel.** No fuel constraint is applied here. The route fit's fuel check (`fuel-check.md`) is separate, and the faster
  southern paths (470-505 kt TAS) are within normal cruise.
- **BFO noise.** The BFO noise of 7 Hz is the published conservative value. The Inmarsat re-check measured 2.4 Hz per burst in
  level flight. With the smaller noise every χ² grows about 8 times, and every conclusion above becomes stronger, not weaker.
