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
| Wind and air temperature | **ERA5** (main since 1 Dec 2026): hourly, 0.25° grid, 10 levels 700-150 hPa. Check: NCEP/NCAR Reanalysis 1, 6-hourly (18, 00, 06 UTC), 300/250/200 hPa, 2.5° grid | ERA5: Copernicus Climate Data Store (free account; Hersbach et al. 2020, doi:10.24381/cds.bd0915c6). R1: NOAA PSL THREDDS (free, no login). DSTG used the Bureau of Meteorology's ACCESS-G model, which is not freely available for 2014 |

## Method

1. **Path model.** From the 18:22:12 radar point the aircraft flies N571 at a constant ground speed v1 (fitted). At a turn
   time t_turn (fitted, 18:25:30-18:39:53) it turns instantly into one steady mode and holds it, at constant Mach (fitted) and
   35,000 ft, until 00:19:29: a fixed angle θ (fitted; true or magnetic, track or heading) or, for LNAV, the great circle that
   starts on course θ. Ground velocity = air velocity + ERA5 wind, with the speed of sound from the ERA5 temperature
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

## Results (main run: 35,000 ft, ERA5 wind and temperature, constant Mach, bias 150 Hz)

Since 1 December 2026 the main run uses ERA5 winds; the earlier NCEP R1 run is kept as a check (`sources/flight-paths-ncep.json`,
see "Wind check" below).

| Mode | χ² (15 meas.) | weight | Mach | mean GS after turn | turn | angle | crosses the 7th arc at 00:19:29 | 95 % range |
|---|---|---|---|---|---|---|---|---|
| **LNAV great circle** | **7.0** | **0.61** | 0.834 | 479 kt | 18:38:45 | initial course 187.2° T | **38.19°S 88.09°E** | 37.4-39.3°S |
| **Constant true track** | **7.5** | **0.39** | 0.823 | 474 kt | 18:38:08 | 186.7° T | **37.75°S 88.89°E** | 37.1-38.8°S |
| Constant magnetic track | 29.7 | 0.00 | 0.736 | 432 kt | 18:39:53* | 183.5° M | 33.03°S 95.48°E | – |
| Constant true heading | 49.2 | 0.00 | 0.745 | 436 kt | 18:39:53* | 179.9° T | 33.52°S 94.95°E | – |
| Constant magnetic heading | 97.5 | 0.00 | 0.699 | 416 kt | 18:39:53* | 180.0° M | 30.92°S 97.76°E | – |

\* At the edge of the allowed window, with the pre-turn speed at the 540 kt limit. These modes "want" to turn later and
further north-west than the turn window allows. All modes together: 7th-arc latitude median **38.0°S**, 68 % 37.5-38.6°S,
95 % 37.1-39.3°S.

The two good fits (χ² 7.0 and 7.5 for 11 degrees of freedom) are a normal fit for the published noise levels. The largest
residuals are the 19:41 BFO (−7 to −8 Hz) and the 23:14 call BFO (+7 to +8 Hz). Every BTO used is within 43 µs (1.5 σ; the
largest is 22:41). The good fits now turn late in the window (18:38-18:39) after a slower pre-turn leg (442 kt CTT, 410 kt
LNAV). The unused 00:19:29 BFO is 77-78 Hz lower than level flight would give, the known sign of a steep descent at the end.

**Where on each arc (the dots the map is missing).** Best paths; positions at the handshake times:

| Arc (time UTC) | Constant true track | LNAV |
|---|---|---|
| 1 (18:25:27) | 6.75°N 95.98°E, still north-west on N571 | 6.74°N 96.01°E |
| turn | 18:38:08 | 18:38:45 |
| 18:39:58 call | 7.20°N 94.55°E, just turned south | 7.25°N 94.62°E |
| 2 (19:41:03) | 1.00°S 93.58°E | 1.06°S 93.58°E |
| 3 (20:41:05) | 9.09°S 92.62°E | 9.25°S 92.55°E |
| 4 (21:41:27) | 17.17°S 91.64°E | 17.44°S 91.47°E |
| 5 (22:41:22) | 25.12°S 90.64°E | 25.47°S 90.31°E |
| 6 (00:11:00) | 36.70°S 89.05°E | 37.13°S 88.30°E |
| 7 (00:19:29) | 37.75°S 88.89°E | 38.19°S 88.09°E |

The two good modes agree within 0.06° on arc 2 and drift apart further south (0.43° on arc 6) as the speed and track
differences accumulate.

### Sensitivity (best fit per mode; full residual tables in `flight-paths.json`)

| Run | CTT | LNAV | Note |
|---|---|---|---|
| Main (ERA5) | 37.75°S (χ² 7.5) | 38.19°S (7.0) | |
| NCEP R1 winds instead of ERA5 | 38.34°S (6.7) | 39.07°S (6.2) | the earlier main run; see "Wind check" |
| No wind, constant TAS | 36.93°S (13.5, TAS 474 kt) | 37.42°S (12.6, TAS 478 kt) | worse fit without wind |
| FL300 | 38.15°S (8.1) | 38.90°S (7.3) | |
| FL390 | 37.49°S (7.2) | 37.92°S (6.6) | altitude moves the end by up to 0.7° |
| BFO bias fitted, prior N(150, 25 Hz) (DSTG) | 37.76°S (7.5), bias 149.9 Hz | 38.17°S (7.0), bias 150.1 Hz | the data agree with the 150 Hz tarmac bias |
| BFO σ 4.3 Hz | 37.45°S (11.6) | 37.91°S (11.8) | turn at the 18:39:53 limit |
| DSTG message set (adds 18:28 BTO+BFO) | 37.80°S (10.7) | 38.18°S (9.2) | turn at the limit; LNAV pre-turn speed at 380 kt (see limits) |

In every run the magnetic-track and both heading modes stay poor (χ² 27-133).

### Speed decides the latitude

With Mach held fixed (main set-up), the best CTT crossing moves from 32.1°S at Mach 0.72 to 41.0°S at Mach 0.86. The fit is
good only near Mach 0.82-0.84 (CTT χ² 7.7-9.3 at 0.82-0.83; LNAV 7.3-7.4 at 0.83-0.84). At Mach 0.76, a path ending near
34.2°S, χ² is 211, almost all of it BTO: from a turn near 7°N before 18:40, a slower aircraft reaches the arcs too late.
LNAV behaves the same (0.76: χ² 220). The Mach-to-latitude link is almost the same with NCEP winds (LNAV at Mach 0.84:
38.94°S with ERA5, 38.78°S with NCEP); the two wind fields differ mainly in which Mach fits best.

### Free start on arc 2 (no link to the radar track)

Starting anywhere on the 19:41 arc and fitting only 19:41-00:19 (12 measurements), the best fits are LNAV 37.36°S 89.56°E
(χ² 6.0, Mach 0.835) and CTT 36.90°S 90.31°E (χ² 7.1, Mach 0.827), close to the main result. The Mach profiles still show a
**northern family** for LNAV: at Mach 0.82 it crosses at 34.4°S (χ² 9.1), only Δχ² ≈ 3 worse. That path is at about
2.7°N on arc 2 at 19:41, which an aircraft that turned south near 7°N 94.6°E by 18:40 cannot reach at cruise speed (it
would cover only ~170 NM in an hour). So this family needs something else between 18:40 and 19:41 (a later or more westerly
turn, a hold, a detour or a slow segment). It is ruled out by our single-turn model, not by the satellite data after 19:41.
With NCEP winds the same family sat at 33.0-33.4°S (χ² ≈ 9) for both CTT and LNAV; with ERA5, CTT at Mach 0.82 ends at
36.7°S instead. A constant-true-heading free start also fits (χ² 9.6) but needs a start at 5.6°S on arc 2, far from the
radar track.

### Inmarsat re-check (`node src/flight-paths.js --recheck`, section `recheck` in `flight-paths.json`)

From the [Inmarsat re-check](https://github.com/lilani-dk/mh370-inmarsat-recheck), added 2 December 2026:

- **My own BTO calibration** (−495,675 µs, from the bursts at the gate, instead of the published −495,679 µs) moves the best
  end point of each mode by at most 4 km.
- **BFO bias left free after the 18:25 log-on** (prior s.d. 1,000 Hz instead of 25 Hz): the flight data prefer
  148.9-150.1 Hz in all five modes, and the end points move by at most 3 km. Holding the bias 10 Hz away from its best value
  raises χ² by about 13 (CTT, LNAV), so the data pin it to about ±3 Hz. My calibration before take-off gave 151 Hz. The
  BFO level changes I found at log-ons on the ground (up to 156 Hz) did not happen at the 18:25 log-on in flight, within
  about 5 Hz, as far as the single-turn autopilot-mode model can tell.

## Wind check: ERA5 (main) against NCEP R1

**Question.** The first version of this fit used NCEP/NCAR Reanalysis 1 (2.5°, 6-hourly). How much does the wind field
move the 7th-arc crossings? We reran the same fit with **ERA5** (ECMWF reanalysis, 0.25°, hourly; Hersbach et al. 2020,
doi:10.24381/cds.bd0915c6), changing nothing else: same data, noise, modes, search, bounds and posterior grid. The owner
then made ERA5 the main wind source (1 December 2026), because it is the finer and newer reanalysis. NCEP R1 remains as the
check (`node src/flight-paths.js --ncep` -> `sources/flight-paths-ncep.json`).

**Data.** Copernicus Climate Data Store, `reanalysis-era5-pressure-levels`: u, v and temperature at 10 levels (700, 500,
400, 350, 300, 250, 225, 200, 175, 150 hPa), 48 hours (7 March 00 UTC to 8 March 23 UTC), 10°N-45°S, 80-112°E. That is one
netCDF4 file of 82.9 MB (`data/era5/`, git-ignored), fetched by `node src/era5-fetch.js`. It needs a free CDS account with
the ERA5 licence accepted. Read with h5wasm (float32, not packed; latitude runs north to south).

**Method.** `src/era5.js` uses the same interpolation as the R1 path: bilinear in latitude/longitude, linear in time and
linear in log(pressure). At FL350 (238 hPa) it uses the 250 and 225 hPa levels; R1 uses 250 and 200 hPa. We checked it
against the raw grid values: exact at grid nodes and at half-hours. The default run writes the comparison into
`sources/flight-paths.json` -> `comparison_vs_ncep`. One sample value: at 21:00, 15°S 93°E, FL350, R1 gives u −3.6,
v −0.2 m/s and T 230.4 K; ERA5 gives u −6.7, v +0.2 m/s and T 229.0 K.

| Mode | χ² R1 → ERA5 | weight | Mach | turn (UTC) | 7th-arc crossing R1 → ERA5 | 95 % range R1 → ERA5 | shift |
|---|---|---|---|---|---|---|---|
| **LNAV** | 6.21 → 6.96 | 0.59 → 0.61 | 0.843 → 0.834 | 18:34:18 → 18:38:45 | 39.07°S 86.38°E → **38.19°S 88.09°E** | 37.9-40.0 → 37.4-39.3°S | **178 km** |
| **CTT** | 6.66 → 7.46 | 0.41 → 0.39 | 0.828 → 0.823 | 18:35:07 → 18:38:08 | 38.34°S 87.83°E → **37.75°S 88.89°E** | 37.3-39.2 → 37.1-38.8°S | **113 km** |
| CMT | 26.6 → 29.7 | 0 → 0 | 0.738 → 0.736 | 18:39:53* | 33.09°S 95.41°E → 33.03°S 95.48°E | 32.9-33.4 → 32.8-33.3°S | 10 km |
| CTH | 31.8 → 49.2 | 0 → 0 | 0.758 → 0.745 | 18:39:53* | 34.14°S 94.17°E → 33.52°S 94.95°E | 33.9-35.0 → 33.3-34.0°S | 100 km |
| CMH | 56.4 → 97.5 | 0 → 0 | 0.710 → 0.699 | 18:39:53* | 31.46°S 97.19°E → 30.92°S 97.76°E | 31.2-31.7 → 30.7-31.1°S | 80 km |

\* At the latest allowed turn time and the 540 kt pre-turn limit with both wind fields. All modes together: median
38.74 → **38.04°S**, 95 % 37.51-40.01 → **37.11-39.32°S**.

**What changes and what does not.**

- **The same two modes win.** The χ² order (LNAV, CTT, CMT, CTH, CMH) and the mode weights are unchanged. ERA5 fits slightly
  worse (Δχ² +0.7 to +0.8 for the good modes). The heading modes get much worse (CTH +17, CMH +41), so they are rejected
  even more firmly.
- **The crossings move 0.6-0.9° north (113-178 km).** The good modes now turn later (18:38-18:39 instead of 18:34-18:35)
  with a slower pre-turn speed (442 instead of 473 kt for CTT, 410 instead of 452 kt for LNAV) and fly slightly slower
  (Mach −0.005 to −0.009).
- **The wind itself moves a given path very little.** Flying each best path with its parameters held fixed through both
  wind fields moves the 00:19:29 position by only 3-6 km for LNAV and CTT, and 8-38 km for the poor modes
  (`comparison_vs_ncep.fixed_path_check`). The shift comes from the **refit**. The χ² valley along the "later turn and
  slightly slower Mach → further north" direction is very flat. Under either wind field, the R1-best and ERA5-best paths
  differ by only Δχ² ≈ 1.2-1.3, so a small change in the wind moves the minimum along the valley.
- **The Mach→latitude link is unchanged.** With Mach held fixed, the crossing barely moves: LNAV at Mach 0.83 crosses at
  37.79°S with R1 and 37.85°S with ERA5; at Mach 0.84, 38.78 and 38.94°S. ERA5 just prefers Mach 0.82-0.83 over 0.83-0.84.
  As before, the speed decides the latitude, and the satellite data pin the speed only to about ±0.01 Mach (about ±0.5° of
  latitude).
- **The ERA5 crossings are inside the R1 95 % ranges, and most of the R1 ranges overlap the ERA5 ones.** The wind source
  is a systematic uncertainty of about the size of the 68 % interval; read it as part of the error bar.
- **Free start on arc 2:** LNAV 38.08 → 37.36°S (χ² 5.3 → 6.0) and CTT 37.65 → 36.90°S (6.4 → 7.1), both about 137 km north.
  **Meridian test** (93.7875°E): 34.45 → 34.49°S, χ² 18.4 → 21.9, so it remains a poor fit.

**Manoeuvre families** (`sources/flight-manoeuvre.json`, ERA5; NCEP in `flight-manoeuvre-ncep.json`). Best per family by
BIC, R1 → ERA5: no manoeuvre LNAV 39.03 → 38.03°S (χ² 6.2 → 7.0); second turn CTT 37.98 → 37.38°S (4.6 → 4.2); speed change
LNAV 37.74 → 37.38°S (3.9 → 4.6); step climb LNAV 38.42 → 38.48°S (6.1 → 5.6). "No manoeuvre" is still the BIC best, and the
families are still within ΔBIC 2.6-4.1 of it. See `sources/flight-manoeuvre.md`.

**What it did to the combined model.** `src/combined.js` builds its along-arc prior from the manoeuvre profiles. Prior shares
by arc latitude, 20-30 / 30-33 / 33-36.5 / 36.5-39.5 / 39.5-41°S (`comparison_vs_ncep.manoeuvre_and_combined_prior`; prior
only, no evidence or searches):

| Prior | R1 | ERA5 (now used) |
|---|---|---|
| all families, BIC-weighted (default) | 0 / 0.7 / 5.2 / 80.5 / 13.6 %, median 38.45°S | 0 / 0.8 / 7.4 / 85.3 / 6.4 %, median 38.05°S |
| no manoeuvre only | 0 / 0 / 0 / 83.3 / 16.8 %, median 38.70°S | 0 / 0 / 0 / 91.7 / 8.3 %, median 38.30°S |

ERA5 roughly **halves the prior mass at the far south-west end (39.5-41°S)** and moves it into 36.5-39.5°S, which was
searched in 2014-17, and a little into 33-36.5°S. `sources/combined.md` has the rerun with ERA5 and the before/after.

## Comparison with published estimates (`sources/likely-estimates.json`)

| Estimate | 7th arc | This analysis |
|---|---|---|
| DSTG Bayesian pdf / ATSB indicative area (Dec 2015) | 36.1-39.5°S (pdf drawn over ~33-41°S, DSTG Fig. 1.1) | **Agrees.** Our 95 % range 37.1-39.3°S lies inside it. DSTG also used constant-Mach autopilot modes (Mach prior 0.73-0.84) and the same turn window |
| ATSB Flight Path Analysis Update (Oct 2014) | 33.5-38.3°S | overlaps its southern end (our CTT crossing, 37.75°S, is inside it) |
| Inmarsat example path (JON 2015) | 34.7°S 93.0°E | further north; JON's path is constant ground speed with the track allowed to change at each arc, "no more valid than many other potential routes" |
| Ulich, Godfrey, Iannello, Banks (IG, 2020) | 34.23°S 93.79°E | **Does not agree.** See below |
| First Principles Review area (2016) | 32.5-36°S | north of ours; it is the satellite pdf with the searched area removed, plus drift |

**Why we do not get the IG's 34.2°S.** Their final path is a great circle from waypoint BEDAX to the South Pole (due south
along 93.7875°E), flown with a fuel and performance model (Boeing data, weather), not at constant Mach. We tested that path
shape: 180° true along 93.7875°E from arc 3 (the meridian does not reach arc 2 at 35,000 ft), Mach fitted. It crosses the 7th
arc at 34.49°S 93.79°E (35,000 ft), but at constant Mach χ² is 21.9 for 10 measurements, mostly the 22:41 BTO (−111 µs,
3.8 σ). In our set-up a 34°S end needs either a varying speed schedule (as in the IG's model) or an aircraft further north at
19:41 than a turn by 18:40 allows (the northern family above). Our constant-Mach, single-turn assumption is the main reason
our result sits with DSTG's rather than the IG's. This is a known split: neither result proves the other wrong.

## Limits

- **Steady autopilot after the turn is an assumption.** The 7th-arc crossing depends on it: one turn between 18:25 and
  18:40, then no further turns, speed or altitude changes until 00:19. A manoeuvre after 19:41 (or between 18:40 and 19:41)
  changes everything; the free-start result shows a 34.4°S family (33°S with NCEP winds) that only needs one more manoeuvre
  before 19:41.
- **The 18:22 radar point is derived**, not published (10 NM past MEKAR). DSTG did not use it numerically. The pre-turn
  segment (straight N571 at constant speed) cannot match the 18:28 R1200 BTOs: they fall by only 20-40 µs after 18:25:27
  while our path predicts ~110 µs. JON discards 18:25:34-18:28:15, so the main run does too. With DSTG's message set the fit
  pushes the pre-turn speed to our 380 kt limit, which is a hint that the real path between 18:22 and 18:28 was not simply
  straight along N571 at cruise speed (DSTG p.21 also concludes the aircraft "may have slowed down at some point between 18:02 and 18:22").
- **Instant turn.** A real turn takes a minute or two and some NM; not modelled.
- **Constant Mach and 35,000 ft.** No step climbs, no fuel-optimal speed schedule. Fuel is checked separately in sources/fuel-check.md (2026-12-02). FL300/FL390 change the
  answer by up to 0.7°.
- **Wind and temperature** from ERA5 (0.25°, hourly). With the coarser NCEP R1 (2.5°, 6-hourly) the crossings move
  0.6-0.9° south through a refit along a flat χ² valley (see "Wind check"), so treat the wind source as part of the error
  bar (about ±0.5-1°). Without any wind, the crossings move 0.8° north of the ERA5 result and the fit gets worse.
- **Magnetic modes** use WMM2010 declination. The aircraft's own magnetic variation table may differ slightly from WMM2010.
- **The δf_sat + δf_AFC values** are JON's published integers (±0.5 Hz rounding), linearly interpolated between messages.
- **The weights** are exp(−χ²/2) over a local grid with flat priors: they compare modes under these assumptions only. They
  are not probabilities that the aircraft is there.
- **The 7th-arc "crossing"** is the path's position at 00:19:29 at cruise altitude. The final descent (the 00:19 BFO) moves
  the impact point; the ATSB's search-area kernel on the DSTG pdf used a uniform 15 NM disc with a 30 NM Gaussian fall-off beyond it (`sources/likely-estimates.json`).

## Files and how to reproduce

- `node src/era5-fetch.js` once (ERA5 into `data/era5/`, needs a free CDS account with the ERA5 licence accepted), then
  `node src/flight-paths.js` (about 4 minutes). It also downloads the NCEP R1 subset into `data/fp-src/` if missing. The
  WMM2010 coefficients must be unzipped there first (URL in the error message and in the inputs file). `--check` runs only
  the self-checks.
- The NCEP check: `node src/flight-paths.js --ncep` -> `sources/flight-paths-ncep.json` (no GeoJSON), and
  `node src/flight-manoeuvre.js --ncep` -> `sources/flight-manoeuvre-ncep.json`. Run them before the default runs, then
  `node src/era5-compare.js` adds `fixed_path_check` and `manoeuvre_and_combined_prior` to
  `flight-paths.json` -> `comparison_vs_ncep`.
- `sources/flight-paths-inputs.json`: every input value with its source.
- `sources/flight-paths.json`: best path per mode (parameters, residuals at every message, arc positions, 7th-arc crossing,
  weight, 95 % range), Mach profiles, free start, meridian test, sensitivity runs, and `comparison_vs_ncep`.
- `data/flight-paths-draft.geojson` (draft layer, git-ignored): `best-path` lines (5 modes; property `colour`, `mode`,
  `speed_mach`, `score_chi2`, `weight`), `arc7-crossing` points, `arc-position` points (arcs 1-6 per mode), and 40
  `family-path` lines drawn from the weighted set (all CTT or LNAV). Suggestion for the map: show only the CTT and LNAV
  paths and the family; flag the three poorly fitting modes as rejected, or leave them out.

## Why the routes and the map's "Remaining probability" disagree

The routes answer "where did a steady autopilot flight end?" (about 37.5-38.5°S). The remaining-probability layer answers
"where could it still be, after the searches?": it starts from the published estimates and removes what was searched, and
the 2014-17 search covered 37.5-39°S with about 95 % detection (our survive grid: about 5 % chance a wreck there was
missed; 39.5°S about 50 %, 40°S not searched). So the two are about 3° of latitude (about 300-400 km along the arc) apart by
construction. Either the aircraft is in the searched stretch and was missed (steep seabed lowers detection), or it did not
fly one steady mode after the turn: a late turn, a slow-down or a height change before 19:41 moves the end north. Our
free-start test shows such paths ending near 34.4°S (33.0-33.4°S with NCEP winds) fit the satellite data almost as well
(chi-square ~9 against 6-7), but they cannot be reached from the 18:22 radar point with one turn. That northern stretch is where the drift
studies, the French satellite objects and the 2025-26 search point. The satellite data alone cannot tell these apart.
