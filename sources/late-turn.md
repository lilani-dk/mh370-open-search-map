# What if the turn south came later? (owner's question, 4 December 2026)

The main route fit (`src/flight-paths.js`, `sources/flight-paths.md`) lets MH370 turn south between 18:25:30 and 18:39:53 UTC,
because the satellite frequency (BFO) of the 18:40 phone call already says the aircraft was flying south. What if that
one value is set aside, and the aircraft kept flying north-west up the Andaman Sea for longer before turning?

**Short answer:** a turn up to about 18:45 fits as well as the main fit. From 18:50 the fit gets steadily worse, and a
turn at 19:10 or later does not fit at all. A plane that keeps flying north-west for longer is too far from the satellite
for the 19:41 timing (arc 2) and the arcs after it, whatever it does after the turn. A later turn only works if the
plane slowed down or circled before turning, which this model does not try.

## Method

`src/late-turn.js`, on the same flight model as the main fit:

- from the last radar point (18:22 UTC) the aircraft keeps flying along airway N571 at a fitted speed;
- the turn is **held** at 18:35 (the main fit's window, for reference), 18:40, 18:50, 19:00, 19:10, 19:20, 19:30 or 19:40;
- then one steady autopilot mode (LNAV, CTT, CMT or CMH) to the end, with track and Mach fitted, and the best mode kept;
- fitted to every satellite timing (BTO) and frequency (BFO) as in the main fit, **except the 18:40 phone-call BFO**,
  which is left out for every turn time, including the reference; ERA5 wind and temperature, FL350, BFO bias 150 Hz,
  BFO standard deviation 7 Hz.

## Results

| Turn (UTC) | Turn point | Mode | Track | Mach | χ² (all, 14 values) | χ² BTO | χ² BFO | At 00:19 UTC |
|---|---|---|---|---|---|---|---|---|
| 18:35 (reference) | 7.31°N, 94.84°E | LNAV | 188.4° | 0.837 | 6.85 | 3.53 | 3.32 | 38.75°S, 87.03°E |
| 18:40 | 7.44°N, 94.58°E | LNAV | 186.8° | 0.834 | 6.76 | 3.95 | 2.82 | 38.03°S, 88.39°E |
| 18:50 | 7.87°N, 93.69°E | CTT | 181.4° | 0.806 | 18.15 | 16.39 | 1.77 | 35.29°S, 92.55°E |
| 19:00 | 8.33°N, 92.73°E | CMH | 172.2° | 0.708 | 53.72 | 50.83 | 2.89 | 28.03°S, 100.06°E |
| 19:10 | 8.79°N, 91.77°E | CMH | 165.7° | 0.704 | 161.52 | 156.28 | 5.23 | 25.38°S, 101.76°E |
| 19:20 | 9.25°N, 90.81°E | CMH | 158.3° | 0.692 | 506.52 | 497.21 | 9.31 | 21.94°S, 103.59°E |
| 19:30 | 9.7°N, 89.84°E | CMH | 149.5° | 0.671 | 1227.19 | 1210.76 | 16.42 | 17.41°S, 105.49°E |
| 19:40 | 10.15°N, 88.87°E | CMH | 137.4° | 0.621 | 2567.23 | 2536.3 | 30.93 | 10.5°S, 107.41°E |

Leaving out the 18:40 frequency, turning at 18:40 is as good as turning at 18:35 (χ² 6.76 against 6.85),
and ends a little further south, at 38.03°S. On a route still flying north-west at 18:40 the phone-call frequency is off by
55 Hz, so the value that was left out does say the turn had already happened.
From 18:50 the timings (BTO) stop fitting: χ² 16.39 at 18:50, 50.83 at 19:00 and 156.28 at 19:10.
The best of these routes also slow down (Mach 0.708 at 19:00) and end further north and east on the 7th arc (28.03°S for 19:00),
which takes them out of line with the drift of the debris.

## Not covered

- Holding patterns or a slow-down before the turn (as in some published "loiter" scenarios): the turn time and pre-turn
  speed here are the only freedom before the turn.
- More than one turn after 19:41.

## Files

- `src/late-turn.js` (the fit), `sources/late-turn.json` (every fit, with positions and residuals at each handshake),
  `layers/late-turn.geojson` (the layer "If it turned south later", in What if, off by default: one line per turn time,
  yellow to dark orange as it gets later, grey dashed for 18:35, and dots where each is at 00:19 UTC; for turns at 19:10 and later that is off the 7th arc).
