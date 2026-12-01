# Manoeuvre routes: can one extra manoeuvre take the route north? (DRAFT, not on the map)

*Built 1 December 2026 by `src/flight-manoeuvre.js` -> `sources/flight-manoeuvre.json` (event up to 20:41:05),
`sources/flight-manoeuvre-arc2.json` (event up to 19:41:03), draft layer `data/flight-manoeuvre-draft.geojson`.
Nothing has been added to `index.html` or `layers/index.json`. It is not an official estimate.*

**Question.** Our route fit (`sources/flight-paths.md`) finds that one turn south by 18:40 and then one steady autopilot mode
ends at 38-39°S. A free-start test found a northern family (33.0-33.4°S, χ² ≈ 9) that cannot be reached from the radar point
with one turn. Does **one** extra event between the turn south and 20:41 (a second turn, a speed change or a step climb or
descent, then a steady mode to the end) make the north fit? Is the better fit worth the two extra parameters?

## Data and model (unchanged from `src/flight-paths.js`)

- **Same inputs.** BTO and BFO from JON Table 6, the satellite from JON Table 4, the BFO model JON Eq. 2 with δf_sat + δf_AFC
  from JON Table 9, bias 150 Hz, noise BTO 29/62 µs and BFO 7 Hz, the JON message set (15 measurements), WMM2010
  declination, the 18:22:12 radar start on N571, and the turn window 18:25:30-18:39:53. All are cited in
  `sources/flight-paths-inputs.json`.
- **Same weather, more levels.** Wind and temperature are NCEP/NCAR Reanalysis 1, as before, but now at 8 levels
  (700-150 hPa instead of 300-200) so a climb or descent can be flown. The files are fetched free into
  `data/fp-src/ncep8-*.txt`. At FL300-FL390 this gives the same values as the 3-level file.
- **Check.** With the extra event switched off, the new code reproduces `flight-paths.json`: CTT χ² 6.659 against 6.657,
  LNAV 6.235 against 6.214, and the magnetic and heading modes to 0.003 (`node src/flight-manoeuvre.js --probe`).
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
| **No manoeuvre** | LNAV | 6.2 | **14.2** | **17.0** | **0** | 39.03°S 86.47°E | – |
| No manoeuvre | CTT | 6.7 | 14.7 | 17.5 | 0.4 | 38.34°S 87.84°E | – |
| Speed change | LNAV | **3.9** | 15.9 | 20.2 | 3.1 | 37.74°S 88.90°E | 19:41:03, Mach 0.735 → 0.840 |
| Second turn | CTT | 4.6 | 16.6 | 20.9 | 3.8 | 37.98°S 88.45°E | 20:41:05, 188.9° → 187.0° T |
| Step climb/descent | LNAV | 6.1 | 18.1 | 22.4 | 5.3 | 38.42°S 87.74°E | 18:36:35, 35,000 → 43,000 ft |
| **Second turn, northern** | **CMT** | **8.5** | 20.5 | 24.8 | **7.7** | **31.88°S 96.60°E** | 20:41:05, 185.6° → 179.8° M, Mach 0.714 |
| Second turn | CTH | 11.0 | 23.0 | 27.3 | 10.2 | 31.92°S 96.55°E | 20:41:05, 181.4° → 174.9° T |
| Second turn | CMH | 11.7 | 23.7 | 28.0 | 10.9 | 29.57°S 98.77°E | 20:34:33, 182.5° → 174.4° M |

The magnetic and heading modes without a manoeuvre stay poor (χ² 27-56), and so do their speed and altitude versions
(χ² ≥ 11.6 and ≥ 17.8).

- **No manoeuvre family beats the plain steady fit once the penalty is paid.** The best improvement is a speed change at
  19:41 (χ² 6.2 → 3.9, ΔBIC +3.1, ΔAIC +1.7), and it stays at 37.7°S.
- **A second turn is the only event that reaches the north.** It reaches 30-33°S with χ² 8.6-13 in the magnetic-track
  and heading modes. The magnetic-track path:
  - flies N571 at 464 kt, turns south at 18:39:53 (7.6°N 94.3°E), and holds 185.6° magnetic at Mach 0.714 (about 420 kt ground speed);
  - turns about 6° left at arc 3 (20:41:05, 6.6°S 93.3°E) to 179.8° magnetic;
  - ends at 31.9°S 96.6°E;
  - its largest residuals are BTOs: +57 µs at 21:41 (2.0σ) and +43 µs at 00:19 (0.7σ, R600).

  It fits the data as well as the free-start northern family did (χ² ≈ 9), and it starts from the radar point. But it is
  ΔBIC 7.7 worse than the best steady fit, which is "strong" evidence against it on the usual BIC scale (6-10).
- **A speed change pulls the end north only to 35-36°S.** The fit is good: χ² 5.3-6.0 at 35.5-36°S, and 8.9 at 35°S
  (CTT). It needs a slow first part (Mach 0.67-0.73, ~400-430 kt) until about 20:40, then Mach 0.83. This is the
  CSIRO / Blelly-Marchand stretch (35.6-35.7°S), which the 2018 and 2025-26 searches have covered in part.
- **Step climbs and descents do almost nothing.** Altitude moves the arc crossing by <0.3°, as in the FL300/FL390
  sensitivity runs.
- **Profile, best χ² of any family and mode for an end at L:**

  | L | 29°S | 30 | 31 | 32 | 33 | 34 | 35 | 36 | 37 | 38 | 39 | 40 |
  |---|---|---|---|---|---|---|---|---|---|---|---|---|
  | no manoeuvre | 416 | 190 | 70 | 71 | 27 | 33 | 39 | 35 | 12.6 | 6.8 | 6.2 | 7.5 |
  | one event ≤ 20:41 | 13.9 | 12.7 | 13.1 | 8.6 | 9.8 | 12.8 | 8.9 | 5.3 | 4.3 | 4.0 | 5.0 | 6.3 |
  | one event ≤ 19:41 | 83.5 | 48.9 | 40.1 | 43.2 | 26.4 | 27.2 | 19.7 | 7.1 | 5.8 | 5.2 | 5.6 | 6.9 |

### The event must come late, at or after arc 3

- **With the event capped at 19:41:03 (arc 2), the north cannot be reached.** No family gets below χ² 26 at 33°S or
  χ² 40 at 29-32°S. So "one manoeuvre before 19:41" does **not** explain the free-start northern family. That family is at
  about 4°N on arc 2 at 19:41. From a turn south near 7°N by 18:40, getting there in one hour needs a hold, a detour or a
  very slow segment, i.e. more than one event.
- **The north appears only when the event is allowed until 20:41.** Most northern solutions put the event at exactly 20:41:05,
  the edge of the window, so the data would prefer it even later. We did not open the window further: the task was "up to
  20:41". A manoeuvre after 20:41 would also be allowed by DSTG's model, whose posterior has 83 % of its weight on a mean time
  between manoeuvres of more than two hours (Davey et al. 2016, p.94).

### With the drift evidence and the search coverage

Share of each family's along-arc weight by latitude band (event ≤ 20:41):

| Family | weighting | 20-30°S | 30-33°S | 33-36°S | 36-40°S | peak |
|---|---|---|---|---|---|---|
| No manoeuvre | route | 0 | 0 | 0 | 100 % | 38.5°S |
| No manoeuvre | route x searched | 0 | 0 | 0 | 100 % | 39.75°S (unsearched south end) |
| No manoeuvre | route x drift | 0 | 0 | 100 % | 0 | 33.0°S (product ~6e-8 of the route mass) |
| Second turn | route | 0.3 % | 4.9 % | 2.5 % | 92 % | 38.0°S |
| Second turn | route x drift | 5.9 % | **85 %** | 8.9 % | 0 | **31.75°S** |
| Second turn | route x drift x searched | 6.1 % | **89 %** | 5.2 % | 0 | 31.75°S |
| Speed change | route | 0 | 0 | 11 % | 89 % | 38.0°S |
| Speed change | route x drift | 0 | 0 | 100 % | 0 | 35.25°S |
| Altitude | route | 0 | 0 | 0.1 % | 99.9 % | 38.5°S |
| **All families (BIC-weighted)** | route | 0.04 % | 0.7 % | 2.5 % | 96.7 % | 38.5°S |
| All families | route x searched | 0.05 % | 0.9 % | 1.0 % | 98 % | 39.75°S |
| **All families** | route x drift | 5.7 % | **83 %** | 11 % | 0 | **31.75°S** |
| All families | route x drift x searched | 6.1 % | **88 %** | 6.0 % | 0 | 31.75°S |

**How to read this.**

- **The satellite data alone still say 37-40°S.** A manoeuvre route only gives the north a few per cent: 0.7 % at
  30-33°S and 2.5 % at 33-36°S, all families together.
- **After the searches, what is left is the unsearched south end.** That is 39.5-40°S, where the survive grid gives about
  a 50-100 % chance of a miss. Our searched factor along the arc (25 NM) is:
  - 0.05 at 34.5-39°S;
  - 0.11 at 33-34°S;
  - 0.2-0.26 at 27-32.5°S;
  - 0.5 at 39.5°S, 1.0 at 40°S;
  - 1.0 north of 26°S.
- **Drift and satellite data barely overlap.** The drift fit is practically zero south of 34.5°S. With it, the
  second-turn family is the only route explanation left, and it puts the aircraft at **31-32°S (peak 31.75°S)**.
  - **But the overlap is tiny.** The product keeps only 2.5e-4 of the all-family route mass, and 4.8e-5 after the
    searches. The two lines of evidence meet only in the tails of both.
  - **The drift factor is spiky.** At 0.25°, the posterior varies by a factor of ten between neighbouring latitudes
    (finite particles), so the exact peak latitude is not robust. The band 30-33°S is.
- **With the event capped at 19:41**, route x drift has nowhere good to go. Its peak drops to 35.75°S, and it keeps only
  1e-6 of the route mass.

## Limits

- **One instantaneous event.** No turn radius, no acceleration, no climb or descent time. The BFO at a message is computed
  for level flight, so an event that falls on a message time is idealised. The northern turn paths put the event exactly at
  the 20:41:05 handshake, at the window edge.
- **Many solutions sit at bounds.** These are the latest first turn (18:39:53), a pre-turn speed of 540 kt, and Mach
  0.60 or 0.90 in some poor fits. The model is then being stretched, and the northern solutions use the latest first turn.
- **Profile, not marginal, likelihood.** P(L) uses the best χ² at each latitude with the BIC penalty. It is not an integral
  over the parameters. The BIC penalty is a large-sample rule, and n = 15 is small. AIC gives a smaller penalty (4 instead
  of 5.4): the second-turn northern path would then be ΔAIC 6.3 instead of ΔBIC 7.7. Neither changes the ranking.
- **Equal prior per family and per mode.** A prior that favours LNAV or CMH (the First Principles Review's flight-crew advice,
  p.16) or a manoeuvre rate (DSTG) would change the weights.
- **No fuel model.** The slow first segments (Mach 0.67-0.72) are not checked against the fuel remaining, which would
  allow a longer flight at lower speed.
- **The 18:22 radar point and the N571 pre-turn leg** are as in `flight-paths.md`: derived, not published.
- **Same weather and declination** as `flight-paths.js`: NCEP R1 at 2.5° and 6 h; WMM2010.

## Files

- `src/flight-manoeuvre.js` (11 minutes; `--arc2` for the 19:41 cap; `--probe` for the check against flight-paths.json;
  `--geo` redraws the GeoJSON from the saved JSON).
  - It uses `src/flight-paths.js` through its exports. One line was added there to export `init()` and the path building
    blocks; the model itself is unchanged.
- `sources/flight-manoeuvre.json` and `sources/flight-manoeuvre-arc2.json` hold:
  - the best fit per family and mode (parameters, χ² split into BTO and BFO, AIC, BIC, ΔBIC, crossing, residuals at every
    message, track);
  - all profile fits by latitude;
  - the along-arc factors and their combinations with drift and the searches.
- `data/flight-manoeuvre-draft.geojson` (git-ignored draft) has, per family:
  - `best-path`: the best path by BIC, with its `arc7-crossing` and `event-point`;
  - `best-north-path`: the best path ending north of 35°S;
  - 540 `profile-crossing` points: the end of the best path forced to each latitude, with its χ².
