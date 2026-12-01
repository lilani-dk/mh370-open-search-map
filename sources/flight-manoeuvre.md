# Manoeuvre routes: can one extra manoeuvre take the route north? (DRAFT)

*Built 1 December 2026 by `src/flight-manoeuvre.js` -> `sources/flight-manoeuvre.json` (event up to 20:41:05),
`sources/flight-manoeuvre-arc2.json` (event up to 19:41:03), draft layer `data/flight-manoeuvre-draft.geojson`. The map
shows one of these routes (the "northern alternative" in the routes layer). It is not an official estimate.*

*Wind: ERA5 since 1 December 2026, as in `src/flight-paths.js`. The earlier NCEP R1 results are kept as
`sources/flight-manoeuvre-ncep.json` and `sources/flight-manoeuvre-arc2-ncep.json` (`--ncep`); the "With NCEP winds" section
below compares them.*

**Question.** Our route fit (`sources/flight-paths.md`) finds that one turn south by 18:40 and then one steady autopilot mode
ends at 37.5-38.5°S. A free-start test found a northern family (34.4°S, χ² ≈ 9; 33.0-33.4°S with NCEP winds) that cannot be
reached from the radar point with one turn. Does **one** extra event between the turn south and 20:41 (a second turn, a speed
change or a step climb or descent, then a steady mode to the end) make the north fit? Is the better fit worth the two extra
parameters?

## Data and model (unchanged from `src/flight-paths.js`)

- **Same inputs.** BTO and BFO from JON Table 6, the satellite from JON Table 4, the BFO model JON Eq. 2 with δf_sat + δf_AFC
  from JON Table 9, bias 150 Hz, noise BTO 29/62 µs and BFO 7 Hz, the JON message set (15 measurements), WMM2010
  declination, the 18:22:12 radar start on N571, and the turn window 18:25:30-18:39:53. All are cited in
  `sources/flight-paths-inputs.json`.
- **Same weather, all levels.** Wind and temperature are ERA5 (hourly, 0.25°, 10 levels 700-150 hPa; `src/era5.js`), so a
  climb or descent can be flown. With `--ncep` the script uses NCEP/NCAR Reanalysis 1 at 8 levels (700-150 hPa,
  `data/fp-src/ncep8-*.txt`, fetched free).
- **Check.** With the extra event switched off, the code reproduces `flight-paths.json`: CTT χ² 7.467 against 7.464,
  LNAV 6.963 against 6.958, and the magnetic and heading modes to 0.006 (`node src/flight-manoeuvre.js --probe`).
- **Event families.** Each adds two parameters: the event time t_E and one new value. The event is instantaneous.
  - **Turn:** a new angle in the same mode. For LNAV, a new great circle from the event point.
  - **Speed:** a new Mach number (0.60-0.90).
  - **Altitude:** a new level of 20,000-43,000 ft, flown at the same Mach.
- **Event window.** t_E runs from 1 minute after the first turn to 20:41:05 (arc 3). A second run caps it at 19:41:03 (arc 2).
- **Fit.**
  - **Seeds.** For every mode (CTT, CMT, CTH, CMH, LNAV) and family, the search starts from the 15 Mach-profile fits in
    `flight-paths.json` and the main best fit, combined with a grid of event times and new values. The best 3 are then
    refined with Nelder-Mead, in two stages.
  - **Profile by latitude.** The fit is repeated with the 00:19:29 position held (softly, ±0.03°) at each latitude
    L = 25, 26 … 31, then 31.5 … 41°S. Each fit is also continued from its neighbouring latitude. This gives, for each
    family and mode, the best χ² of any path that ends at L.
- **Complexity penalty.** BIC = χ² + k ln n, with n = 15 measurements, k = 4 without a manoeuvre and k = 6 with one, so a
  manoeuvre costs 2 ln 15 = 5.4 in χ² terms. AIC (χ² + 2k, a cost of 4) is also reported. The choice of family and mode is
  not penalised.
- **Combining with drift and the searches** works as in `src/evidence.js`:
  - per family, P(L) = Σ over the 5 modes of exp(−(χ²_profile(L) + k ln n)/2), interpolated to 0.25°;
  - multiplied by the drift factor (`drift-results.json` posterior, normalised);
  - and/or by the searched factor (mean chance a wreck within 25 NM of the arc was missed, from `data/survive-grid.json`).

## Results

### Best fit per family (event allowed up to 20:41:05)

| Family | Best mode | χ² | AIC | BIC | ΔBIC vs best | 7th-arc crossing | Event |
|---|---|---|---|---|---|---|---|
| **No manoeuvre** | LNAV | 7.0 | **15.0** | **17.8** | **0** | 38.03°S 88.37°E | – |
| No manoeuvre | CTT | 7.5 | 15.5 | 18.3 | 0.5 | 37.53°S 89.26°E | – |
| Second turn | CTT | **4.2** | 16.2 | 20.4 | 2.6 | 37.38°S 89.46°E | 20:41:05, 188.0° → 185.5° T |
| Speed change | LNAV | 4.6 | 16.6 | 20.9 | 3.0 | 37.38°S 89.52°E | 19:41:04, Mach 0.729 → 0.834 |
| Step climb/descent | LNAV | 5.6 | 17.6 | 21.9 | 4.1 | 38.48°S 87.52°E | 20:11:01, 35,000 → 26,630 ft |
| **Second turn, northern** | **CMT** | **9.1** | 21.1 | 25.3 | **7.5** | **31.54°S 96.92°E** | 20:41:05, 185.3° → 178.9° M, Mach 0.707 |
| Second turn | CTH | 15.1 | 27.1 | 31.4 | 13.6 | 32.29°S 96.17°E | 20:07:58, 193.2° → 176.0° T |
| Second turn | CMH | 19.1 | 31.1 | 35.4 | 17.6 | 28.27°S 99.82°E | 20:35:42, 181.3° → 171.2° M |

The magnetic and heading modes without a manoeuvre stay poor (χ² 30-97), and so do their speed and altitude versions
(χ² ≥ 12.8 and ≥ 21.0).

- **No manoeuvre family beats the plain steady fit once the penalty is paid.** The best improvement is a second turn at
  20:41 (CTT, χ² 7.0 → 4.2, ΔBIC +2.6, ΔAIC +1.2), and it stays at 37.4°S. A speed change at 19:41 is close behind
  (χ² 4.6, ΔBIC +3.0), also at 37.4°S.
- **A second turn is the only event that reaches the north.** It reaches 31-33°S with χ² 9.2-10.5 (profile below) in the
  magnetic-track mode, and 28-32°S with χ² 15-19 in the heading modes. The magnetic-track path:
  - flies N571 at 475 kt, turns south at 18:39:53 (7.6°N 94.2°E), and holds 185.3° magnetic at Mach 0.707 (about 418 kt
    ground speed);
  - turns about 6° left at arc 3 (20:41:05, 6.4°S 93.3°E) to 178.9° magnetic;
  - ends at 31.5°S 96.9°E;
  - its largest residuals are BTOs: +57 µs at 21:41 (2.0σ), −48 µs at 22:41 (1.6σ) and +41 µs at 00:19 (0.7σ, R600).

  It fits the data as well as the free-start northern family did (χ² ≈ 9), and it starts from the radar point. But it is
  ΔBIC 7.5 worse than the best steady fit, which is "strong" evidence against it on the usual BIC scale (6-10).
- **A speed change pulls the end north only to 35-36°S.** The fit is good: χ² 5.7-6.7 at 35.5-36°S, and 9.8-10.0 at 35°S
  (CTT, LNAV). It needs a slow first part (Mach 0.68-0.73, ~400-430 kt, after a pre-turn leg at the 540 kt limit) until
  20:28-20:41, then Mach 0.83. This is the CSIRO / Blelly-Marchand stretch (35.6-35.7°S), which the 2018 and 2025-26
  searches have covered in part.
- **Step climbs and descents do little.** The best (a descent to 26,630 ft at 20:11) moves the crossing 0.45° south of
  the steady LNAV fit, within the FL300/FL390 sensitivity range (up to 0.7°).
- **Profile, best χ² of any family and mode for an end at L:**

  | L | 29°S | 30 | 31 | 32 | 33 | 34 | 35 | 36 | 37 | 38 | 39 | 40 |
  |---|---|---|---|---|---|---|---|---|---|---|---|---|
  | no manoeuvre | 318 | 149 | 98 | 89 | 30 | 41 | 56 | 30 | 10.4 | 7.0 | 7.4 | 10.1 |
  | one event ≤ 20:41 | 22 | 17.7 | 10.5 | 9.2 | 9.4 | 15.1 | 9.8 | 5.7 | 4.3 | 4.6 | 5.8 | 7.6 |
  | one event ≤ 19:41 | 72 | 62 | 65 | 41 | 29 | 29 | 18.4 | 7.4 | 5.9 | 5.9 | 6.6 | 8.4 |

### The event must come late, at or after arc 3

- **With the event capped at 19:41:03 (arc 2), the north cannot be reached.** No family gets below χ² 29 at 33-34°S or
  χ² 41 at 29-32°S. So "one manoeuvre before 19:41" does **not** explain the free-start northern family. That family is at
  about 2.7°N on arc 2 at 19:41 (4°N with NCEP winds). From a turn south near 7°N by 18:40, getting there in one hour needs a
  hold, a detour or a very slow segment, i.e. more than one event. With the cap, the best fits per family are all LNAV at
  37.5-38.4°S (χ² 5.8-7.0).
- **The north appears only when the event is allowed until 20:41.** Most northern solutions put the event at exactly 20:41:05,
  the edge of the window, so the data would prefer it even later. We did not open the window further: the task was "up to
  20:41". A manoeuvre after 20:41 would also be allowed by DSTG's model, whose posterior has 83 % of its weight on a mean time
  between manoeuvres of more than two hours (Davey et al. 2016, p.94).

### With the drift evidence and the search coverage

Share of each family's along-arc weight by latitude band (event ≤ 20:41):

| Family | weighting | 20-30°S | 30-33°S | 33-36°S | 36-40°S | peak |
|---|---|---|---|---|---|---|
| No manoeuvre | route | 0 | 0 | 0 | 100 % | 38.0°S |
| No manoeuvre | route x searched | 0 | 0 | 0 | 100 % | 39.75°S (unsearched south end) |
| No manoeuvre | route x drift | 0 | 0.1 % | 99.9 % | 0 | 33.0°S (product ~2e-8 of the route mass) |
| Second turn | route | 0.01 % | 3.3 % | 3.2 % | 93 % | 37.5°S |
| Second turn | route x drift | 1.1 % | **88 %** | 11 % | 0 | **31.25°S** |
| Second turn | route x drift x searched | 1.3 % | **92 %** | 6.3 % | 0 | 31.25°S |
| Speed change | route | 0 | 0 | 12 % | 88 % | 37.5°S |
| Speed change | route x drift | 0 | 0 | 100 % | 0 | 35.25°S |
| Altitude | route | 0 | 0 | 0.01 % | 99.99 % | 39.0°S |
| **All families (BIC-weighted)** | route | 0 | 0.8 % | 2.9 % | 96.3 % | 38.0°S |
| All families | route x searched | 0.01 % | 1.6 % | 1.7 % | 96.8 % | 39.75°S |
| **All families** | route x drift | 1.1 % | **85 %** | 14 % | 0 | **31.25°S** |
| All families | route x drift x searched | 1.3 % | **92 %** | 7.0 % | 0 | 31.25°S |

**How to read this.**

- **The satellite data alone still say 36-40°S.** A manoeuvre route only gives the north a few per cent: 0.8 % at
  30-33°S and 2.9 % at 33-36°S, all families together.
- **After the searches, what is left is the unsearched south end.** That is 39.5-40°S, where the survive grid gives about
  a 50-100 % chance of a miss. Our searched factor along the arc (25 NM) is:
  - 0.05 at 34.5-39°S;
  - 0.11 at 33-34°S;
  - 0.2-0.26 at 27-32.5°S;
  - 0.5 at 39.5°S, 1.0 at 40°S;
  - 1.0 north of 26°S.
- **Drift and satellite data barely overlap.** The drift fit is practically zero south of 34.5°S. With it, the
  second-turn family is the only route explanation left, and it puts the aircraft at **31-32°S (peak 31.25°S)**.
  - **But the overlap is tiny.** The product keeps only 2.5e-4 of the all-family route mass, and 5.1e-5 after the
    searches. The two lines of evidence meet only in the tails of both.
  - **The drift factor is spiky.** At 0.25°, the posterior varies by a factor of ten between neighbouring latitudes
    (finite particles), so the exact peak latitude is not robust. The band 30-33°S is.
- **With the event capped at 19:41**, route x drift has nowhere good to go. Its peak drops to 35.75°S, and it keeps only
  1.5e-6 of the route mass.

### With NCEP winds (the earlier run, `flight-manoeuvre-ncep.json`)

Best per family by BIC, NCEP → ERA5: no manoeuvre LNAV 39.03 → 38.03°S (χ² 6.2 → 7.0); second turn CTT 37.98 → 37.38°S
(4.6 → 4.2); speed change LNAV 37.74 → 37.38°S (3.9 → 4.6); step climb/descent LNAV 38.42 → 38.48°S (6.1 → 5.6). The
northern second-turn CMT path: 31.88°S 96.60°E, χ² 8.5, ΔBIC 7.7 with NCEP; 31.54°S 96.92°E, χ² 9.1, ΔBIC 7.5 with ERA5.
"No manoeuvre" is the BIC best with both. In the all-family route prior, ERA5 roughly halves the share south of 39.5°S
(13.6 % → 6.4 %, 20-41°S grid; `sources/flight-paths.json` → `comparison_vs_ncep.manoeuvre_and_combined_prior`). With the
drift fit the answer stays at 30-33°S (83 % NCEP, 85 % ERA5).

## Limits

- **One instantaneous event.** No turn radius, no acceleration, no climb or descent time. The BFO at a message is computed
  for level flight, so an event that falls on a message time is idealised. The northern turn paths put the event exactly at
  the 20:41:05 handshake, at the window edge.
- **Many solutions sit at bounds.** These are the latest first turn (18:39:53), a pre-turn speed of 540 kt, and Mach
  0.60 or 0.90 in some poor fits. The model is then being stretched, and the northern solutions use the latest first turn.
- **Profile, not marginal, likelihood.** P(L) uses the best χ² at each latitude with the BIC penalty. It is not an integral
  over the parameters. The BIC penalty is a large-sample rule, and n = 15 is small. AIC gives a smaller penalty (4 instead
  of 5.4): the second-turn northern path would then be ΔAIC 6.1 instead of ΔBIC 7.5. Neither changes the ranking.
- **Equal prior per family and per mode.** A prior that favours LNAV or CMH (the First Principles Review's flight-crew advice,
  p.16) or a manoeuvre rate (DSTG) would change the weights.
- **No fuel model.** The slow first segments (Mach 0.68-0.73) are not checked against the fuel remaining, which would
  allow a longer flight at lower speed.
- **The 18:22 radar point and the N571 pre-turn leg** are as in `flight-paths.md`: derived, not published.
- **Same weather and declination** as `flight-paths.js`: ERA5 at 0.25° and 1 h; WMM2010. The wind source moves the steady
  fits by 0.6-0.9° (NCEP against ERA5), so the latitudes above carry that uncertainty too.

## Files

- `src/flight-manoeuvre.js` (about 10 minutes; `--arc2` for the 19:41 cap; `--ncep` for NCEP R1 winds; `--probe` for the
  check against flight-paths.json; `--geo` redraws the GeoJSON from the saved JSON).
  - It uses `src/flight-paths.js` through its exports (`init()` and the path building blocks); the model itself is unchanged.
- `sources/flight-manoeuvre.json` and `sources/flight-manoeuvre-arc2.json` (ERA5; `-ncep` versions with NCEP R1) hold:
  - the best fit per family and mode (parameters, χ² split into BTO and BFO, AIC, BIC, ΔBIC, crossing, residuals at every
    message, track);
  - all profile fits by latitude;
  - the along-arc factors and their combinations with drift and the searches.
- `data/flight-manoeuvre-draft.geojson` (git-ignored draft) has, per family:
  - `best-path`: the best path by BIC, with its `arc7-crossing` and `event-point`;
  - `best-north-path`: the best path ending north of 35°S;
  - 540 `profile-crossing` points: the end of the best path forced to each latitude, with its χ².
