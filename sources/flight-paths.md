# Flight path reconstruction through arcs 1-7 (DRAFT, not on the map)

**Question.** The map shows arcs 2-5 with one shared dot because the satellite data give a distance, not a position. But we
know where the aircraft was at the last radar contact (18:22 UTC, north-west of Pulau Perak), and every handshake gives a
distance (BTO) and a frequency (BFO). If the aircraft then flew on autopilot without further manoeuvres, which steady paths
from the radar point fit all the satellite data, where on each arc was the aircraft, and where did those paths cross the 7th
arc?

Built by `src/flight-paths.js` (inputs `sources/flight-paths-inputs.json`) -> `sources/flight-paths.json` and the map draft
`data/flight-paths-draft.geojson`. Status: **draft for review**; nothing has been added to `index.html` or `layers/index.json`.
It is **not an official estimate**.

## Data (all published; every value is cited in `sources/flight-paths-inputs.json`)

| What | Value(s) | Source |
|---|---|---|
| BTO, BFO of each message 18:25-00:19 | 18:25:27 12,520 µs / 142 Hz; 18:39:58 – / 88 Hz; 19:41:03 11,500 / 111; 20:41:05 11,740 / 141; 21:41:27 12,780 / 168; 22:41:22 14,540 / 204; 23:14:03 – / 217; 00:11:00 18,040 / 252; 00:19:29 18,400 / (182, not used) | Ashton et al. 2015 ("JON"), Table 6 p.16 (the 18:25:27 and 00:19:29 BTOs corrected by −4,600 µs; calls are averages of 51 and 29 values) |
| BTO model, bias −495,679 µs, Perth GES position | as `src/seventh-arc.js` | JON Eq. 1, Tables 2-3 |
| Satellite position and velocity | 11 rows 16:30-00:20, cubic Hermite in between | JON Table 4 p.10 |
| BFO model | BFO = ΔF_up + ΔF_down + δf_comp + δf_sat + δf_AFC + δf_bias; 1646.6525 MHz up, 3615.1525 MHz down; aircraft compensation assumes a motionless satellite at 64.5°E, 422 km above nominal, aircraft at zero altitude and zero climb | JON Eq. 2 pp.9-11; DSTG ("Bayesian Methods in the Search for MH370", Davey et al. 2016) Eqs. 5.6-5.9 pp.28-29 |
| δf_sat + δf_AFC | +11 Hz (18:25), +8 (18:40), −1 (19:41), −1 (20:41), −18 (21:41), −29 (22:41), −33 (23:14), −38 (00:11, 00:19) | JON Table 9 p.20 (from the Burum pilot measurements, JON p.14) |
| BFO bias | 150 Hz (tarmac calibration) | JON Table 5 p.12; DSTG p.33 |
| Noise (1 σ) | BTO 29 µs (R1200), 62 µs (R600 log-ons); BFO 7 Hz (4.3 Hz empirical, used as a check) | DSTG p.27 and p.31; JON pp.16-17 ("±7 Hz") |
| Exclusions | BFO of 18:25:34-18:28:15 and 00:19:37 discarded; 00:19:29 BFO not used (descent) | JON p.15 and p.21; DSTG Table 10.1 p.88 |
| Start | last radar point 18:22:12 at 6.5777°N 96.3408°E (10 NM past MEKAR on N571, derived) then N571 via NILAM, IGOGU | `sources/flight-events.json` (E32, AIP waypoints); JON p.19 (track ~300° along N571 fits the 18:25 BFO) |
| Turn window | after 18:25:27, complete before the first call at 18:39:53 | DSTG p.32 and p.89; ATSB Flight Path Analysis Update (8 Oct 2014) pp.4-5 |
| Autopilot modes | constant true track (CTT), constant magnetic track (CMT), constant true heading (CTH), constant magnetic heading (CMH), LNAV great circle | DSTG Sect. 6.3 pp.40-43 |
| Magnetic declination | WMM2010 (degree 12) at 35,000 ft on 7 March 2014 | NOAA NGDC WMM2010 coefficients; our code reproduces all WMM2010 report Table 5 test declinations exactly |
| Wind and air temperature | NCEP/NCAR Reanalysis 1, 6-hourly (18, 00, 06 UTC), 300/250/200 hPa, 2.5° grid | NOAA PSL THREDDS (free, no login). DSTG used the Bureau of Meteorology's ACCESS-G model, which is not freely available for 2014; ERA5 needs an account, so we used R1 |

## Method

1. **Path model.** From the 18:22:12 radar point the aircraft flies N571 at a constant ground speed v1 (fitted). At a turn
   time t_turn (fitted, 18:25:30-18:39:53) it turns instantly into one steady mode and holds it, at constant Mach (fitted) and
   35,000 ft, until 00:19:29: a fixed angle θ (fitted; true or magnetic, track or heading) or, for LNAV, the great circle that
   starts on course θ. Ground velocity = air velocity + R1 wind, with the speed of sound from the R1 temperature
   (DSTG Eqs. 6.12-6.19). Integrated with 60 s midpoint steps and exact steps to each message time.
2. **Score.** χ² = Σ (BTO residual / σ)² + Σ (BFO residual / 7 Hz)² over 7 BTOs (18:25:27, 19:41-00:11, 00:19:29) and 8 BFOs
   (18:25:27, 18:39:58, 19:41-22:41, 23:14:03, 00:11). 15 measurements, 4 fitted parameters.
3. **Search.** Per mode a coarse grid (2,916 paths: v1 430/470/510 kt, turn every 2.5 min, θ 150-215° every 2.5°, Mach
   0.70-0.85), then Nelder-Mead from the 6 best distinct seeds. Bounds: v1 380-540 kt, Mach 0.60-0.90.
4. **Spread and weights.** Around each best fit, 15,435 paths on a local grid (v1 ±40 kt, turn ±5 min, θ ±4°, Mach ±0.04),
   each weighted by exp(−χ²/2) (flat priors). This gives a 7th-arc latitude interval per mode and a probability-like weight
   per mode (equal prior per mode). These are likelihood weights under our assumptions, not a full Bayesian posterior.
5. **Profiles and checks.** Best fit with Mach held fixed (0.72-0.86); a "free start" on arc 2 (JON Sect. 6.2 approach: the
   path starts anywhere on the 19:41 arc and only 19:41-00:19 data are used); a straight 180° path along 93.7875°E (the
   Independent Group's final-path shape); and six sensitivity runs.
6. **Fuel:** skipped. No simple published fuel model for 9M-MRO that we can reproduce openly was found (the IG's model uses
   Boeing performance tables). Paths are not checked against fuel exhaustion; the satellite data alone are fitted.

**Self-checks (printed by `node src/flight-paths.js --check`).** BFO: with JON's own example path, every component agrees
with JON Table 9 within 3.7 Hz and every total within 1.4 Hz. WMM2010: all six test declinations exact. 7th arc: 34.2328°S at
93.7875°E for 18,390 µs at 20,000 ft (Ulich et al. 2020 publish 34.2342°S; 0.16 km).

## Results (main run: 35,000 ft, R1 wind and temperature, constant Mach, bias 150 Hz)

| Mode | χ² (15 meas.) | weight | Mach | mean GS after turn | turn | angle | crosses the 7th arc at 00:19:29 | 95 % range |
|---|---|---|---|---|---|---|---|---|
| **LNAV great circle** | **6.2** | **0.59** | 0.843 | 483 kt | 18:34:18 | initial course 189.1° T | **39.07°S 86.38°E** | 37.9-40.0°S |
| **Constant true track** | **6.7** | **0.41** | 0.828 | 476 kt | 18:35:07 | 188.1° T | **38.34°S 87.83°E** | 37.3-39.2°S |
| Constant magnetic track | 26.6 | 0.00 | 0.738 | 433 kt | 18:39:53* | 183.7° M | 33.09°S 95.41°E | – |
| Constant true heading | 31.8 | 0.00 | 0.758 | 442 kt | 18:39:53* | 180.6° T | 34.14°S 94.17°E | – |
| Constant magnetic heading | 56.4 | 0.00 | 0.710 | 420 kt | 18:39:53* | 180.7° M | 31.46°S 97.19°E | – |

\* at the edge of the allowed window, and with the pre-turn speed at the 540 kt limit: these modes "want" to turn later and
further north-west than the turn window allows. All modes together: 7th-arc latitude median 38.7°S, 68 % 38.1-39.5°S,
95 % 37.5-40.0°S.

The two good fits (χ² 6.2 and 6.7 for 11 degrees of freedom) are a normal fit for the published noise levels. The largest
residuals are the 19:41 BFO (−8 to −9 Hz) and the 23:14 call BFO (+8 to +9 Hz); every BTO is within 37 µs (1.3 σ). The unused
00:19:29 BFO is 78 Hz lower than level flight would give, the known sign of a steep descent at the end.

**Where on each arc (the dots the map is missing).** Best paths; positions at the handshake times:

| Arc (time UTC) | Constant true track | LNAV |
|---|---|---|
| 1 (18:25:27) | 6.77°N 95.96°E, still north-west on N571 | 6.76°N 95.97°E |
| turn | 18:35:07 | 18:34:18 |
| 18:39:58 call | 6.67°N 94.72°E, heading south | 6.48°N 94.84°E |
| 2 (19:41:03) | 1.58°S 93.54°E | 1.91°S 93.51°E |
| 3 (20:41:05) | 9.72°S 92.37°E | 10.18°S 92.17°E |
| 4 (21:41:27) | 17.86°S 91.17°E | 18.43°S 90.77°E |
| 5 (22:41:22) | 25.81°S 89.95°E | 26.48°S 89.26°E |
| 6 (00:11:00) | 37.29°S 88.02°E | 38.03°S 86.65°E |
| 7 (00:19:29) | 38.34°S 87.83°E | 39.07°S 86.38°E |

The two good modes agree within 0.33° (about 37 km) on arc 2 and drift apart further south (0.74° on arc 6) as the speed and
track differences accumulate.

### Sensitivity (best fit per mode; full residual tables in `flight-paths.json`)

| Run | CTT | LNAV | Note |
|---|---|---|---|
| Main | 38.34°S (χ² 6.7) | 39.07°S (6.2) | |
| No wind, constant TAS | 36.93°S (13.5, TAS 474 kt) | 37.42°S (12.6, TAS 478 kt) | worse fit without wind |
| FL300 | 38.41°S (7.2) | 39.15°S (6.6) | altitude hardly matters |
| FL390 | 38.11°S (6.9) | 38.83°S (6.1) | |
| BFO bias fitted, prior N(150, 25 Hz) (DSTG) | 38.44°S (6.6), bias 149.3 Hz | 39.23°S (6.1), bias 149.3 Hz | the data agree with the 150 Hz tarmac bias |
| BFO σ 4.3 Hz | 37.87°S (11.9) | 38.14°S (12.5) | |
| DSTG message set (adds 18:28 BTO+BFO) | 37.88°S (9.3) | 38.47°S (8.5) | pre-turn speed hits the 380 kt limit (see limits) |

In every run the magnetic-track and both heading modes stay poor (χ² 26-91).

### Speed decides the latitude

With Mach held fixed (main set-up), the best CTT crossing moves from 32.1°S at Mach 0.72 to 40.9°S at Mach 0.86. The fit is
good only near Mach 0.82-0.85 (χ² 6.8-12): at Mach 0.76, a path ending near 34.2°S, χ² is 231, almost all of it BTO: from a
turn near 7°N before 18:40, a slower aircraft reaches the arcs too late. LNAV behaves the same (0.76: χ² 240).

### Free start on arc 2 (no link to the radar track)

Starting anywhere on the 19:41 arc and fitting only 19:41-00:19 (12 measurements), the best fits are LNAV 38.08°S 88.30°E
(χ² 5.3, Mach 0.842) and CTT 37.65°S 89.07°E (χ² 6.4, Mach 0.831), close to the main result. But the Mach profiles show a
**second, northern family**: CTT at Mach 0.82 crosses at 33.0°S 95.4°E (χ² 9.2) and LNAV at 33.4°S 94.9°E (χ² 9.0), only
Δχ² ≈ 3-4 worse. Those paths are at about 4°N on arc 2 at 19:41, which an aircraft that turned south near 7°N 94.5°E by
18:40 cannot reach at cruise speed (it would cover only ~170 NM in an hour). So this family needs something else between
18:40 and 19:41 (a later or more westerly turn, a hold, a detour or a slow segment). It is ruled out by our single-turn
model, not by the satellite data after 19:41. A constant-true-heading free start also fits (χ² 8.9) but needs a start at
5.5°S on arc 2, far from the radar track.

## Comparison with published estimates (`sources/likely-estimates.json`)

| Estimate | 7th arc | This analysis |
|---|---|---|
| DSTG Bayesian pdf / ATSB indicative area (Dec 2015) | 36.1-39.5°S (pdf drawn over ~33-41°S, DSTG Fig. 1.1) | **Agrees.** Our 95 % range 37.5-40.0°S lies mostly inside it. DSTG also used constant-Mach autopilot modes (Mach prior 0.73-0.84) and the same turn window |
| ATSB Flight Path Analysis Update (Oct 2014) | 33.5-38.3°S | overlaps its southern half |
| Inmarsat example path (JON 2015) | 34.7°S 93.0°E | further north; JON's path is constant ground speed with the track allowed to change at each arc, "no more valid than many other potential routes" |
| Ulich, Godfrey, Iannello, Banks (IG, 2020) | 34.23°S 93.79°E | **Does not agree.** See below |
| First Principles Review area (2016) | 32.5-36°S | north of ours; it is the satellite pdf with the searched area removed, plus drift |

**Why we do not get the IG's 34.2°S.** Their final path is a great circle from waypoint BEDAX to the South Pole (due south
along 93.7875°E), flown with a fuel and performance model (Boeing data, weather), not at constant Mach. We tested that path
shape: 180° true along 93.7875°E from arc 3 (the meridian does not reach arc 2 at 35,000 ft), Mach fitted. It crosses the 7th
arc at 34.45°S 93.79°E (35,000 ft), but at constant Mach χ² is 18.4 for 10 measurements, mostly the 22:41 BTO (−106 µs,
3.7 σ). In our set-up a 34°S end needs either a varying speed schedule (as in the IG's model) or an aircraft further north at
19:41 than a turn by 18:40 allows (the northern family above). Our constant-Mach, single-turn assumption is the main reason
our result sits with DSTG's rather than the IG's. This is a known split: neither result proves the other wrong.

## Limits

- **Steady autopilot after the turn is an assumption.** The 7th-arc crossing depends on it: one turn between 18:25 and
  18:40, then no further turns, speed or altitude changes until 00:19. A manoeuvre after 19:41 (or between 18:40 and 19:41)
  changes everything; the free-start result shows a 33°S family that only needs one more manoeuvre before 19:41.
- **The 18:22 radar point is derived**, not published (10 NM past MEKAR). DSTG did not use it numerically. The pre-turn
  segment (straight N571 at constant speed) cannot match the 18:28 R1200 BTOs: they fall by only 20-40 µs after 18:25:27
  while our path predicts ~110 µs. JON discards 18:25:34-18:28:15, so the main run does too. With DSTG's message set the fit
  pushes the pre-turn speed to our 380 kt limit, which is a hint that the real path between 18:22 and 18:28 was not simply
  straight along N571 at cruise speed (DSTG p.21 also concludes the aircraft "may have slowed down at some point between 18:02 and 18:22").
- **Instant turn.** A real turn takes a minute or two and some NM; not modelled.
- **Constant Mach and 35,000 ft.** No step climbs, no fuel-optimal speed schedule, no fuel check. FL300/FL390 change the
  answer by <0.3°.
- **Wind and temperature** from NCEP/NCAR R1 (2.5°, 6-hourly), coarser than ACCESS-G (DSTG) or GDAS (IG). Without any
  wind, the crossings move ~1.4-1.7° north and the fit gets worse.
- **Magnetic modes** use WMM2010 declination. The aircraft's own magnetic variation table may differ slightly from WMM2010.
- **The δf_sat + δf_AFC values** are JON's published integers (±0.5 Hz rounding), linearly interpolated between messages.
- **The weights** are exp(−χ²/2) over a local grid with flat priors: they compare modes under these assumptions only. They
  are not probabilities that the aircraft is there.
- **The 7th-arc "crossing"** is the path's position at 00:19:29 at cruise altitude. The final descent (the 00:19 BFO) moves
  the impact point; the ATSB's search-area kernel on the DSTG pdf used a uniform 15 NM disc with a 30 NM Gaussian fall-off beyond it (`sources/likely-estimates.json`).

## Files and how to reproduce

- `node src/flight-paths.js` (about 6 minutes). It downloads the NCEP R1 subset into `data/fp-src/` if missing. The WMM2010
  coefficients must be unzipped there first (URL in the error message and in the inputs file). `--check` runs only the self-checks.
- `sources/flight-paths-inputs.json`: every input value with its source.
- `sources/flight-paths.json`: best path per mode (parameters, residuals at every message, arc positions, 7th-arc crossing,
  weight, 95 % range), Mach profiles, free start, meridian test, sensitivity runs.
- `data/flight-paths-draft.geojson` (draft layer, git-ignored): `best-path` lines (5 modes; property `colour`, `mode`,
  `speed_mach`, `score_chi2`, `weight`), `arc7-crossing` points, `arc-position` points (arcs 1-6 per mode), and 40
  `family-path` lines drawn from the weighted set (all CTT or LNAV). Suggestion for the map: show only the CTT and LNAV
  paths and the family; flag the three poorly fitting modes as rejected, or leave them out.

## Why the routes and the map's "Remaining probability" disagree

The routes answer "where did a steady autopilot flight end?" (about 38-39°S). The remaining-probability layer answers
"where could it still be, after the searches?": it starts from the published estimates and removes what was searched, and
the 2014-17 search covered 37.5-39°S with about 95 % detection (our survive grid: about 5 % chance a wreck there was
missed; 39.5°S about 50 %, 40°S not searched). So the two are 3-4° of latitude (about 350-450 km along the arc) apart by
construction. Either the aircraft is in the searched stretch and was missed (steep seabed lowers detection), or it did not
fly one steady mode after the turn: a late turn, a slow-down or a height change before 19:41 moves the end north. Our
free-start test shows such paths ending near 33.0-33.4°S fit the satellite data almost as well (chi-square ~9 against
5-6), but they cannot be reached from the 18:22 radar point with one turn. That northern stretch is where the drift
studies, the French satellite objects and the 2025-26 search point. The satellite data alone cannot tell these apart.
