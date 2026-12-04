# What if: the descent after 00:19 (owner's question, 4 December 2026)

At 00:19:29 and 00:19:37 UTC the aircraft's satellite terminal logged on again, most likely because power came back from the
APU after both engines had run out of fuel. These are the last two messages. Their frequencies (BFO 182 Hz, then -2 Hz)
say the aircraft was going down, and faster and faster.

**Short answer:** on the map's main routes, the two frequencies mean about **4,418 ft/min** down at 00:19:29 and
**14,941 ft/min** 8 seconds later: speeding up downwards at about **0.68 g**. A dive that goes on like that reaches the
sea **48-144 seconds** after 00:19:29, **4-20 NM** further on if it kept its heading, closer if it spiralled. That agrees with
the ATSB's no-pilot simulations ending within 15 NM of the 7th arc, and with the 2014-17 search width. Only if someone pulled
out of the dive and glided could it be much further: see the layer "If it was glided" (`sources/glide-band.md`).

## Method

`src/descent.js`:

- the positions, tracks and ground speeds at 00:19:29 from the main fit (`sources/flight-paths.json`: the red constant-true-track
  and the cyan great-circle routes);
- for each message, the vertical speed that makes the predicted BFO (the same model as the route fit, bias 150 Hz) match the
  measured one; the acceleration between them;
- the time to the sea from 20,000 to 35,000 ft at 00:19:29 (not known), with the acceleration going on up to 30,000 ft/min, about 300 knots straight down (fast), or the vertical
  speed of 00:19:37 held (slow); the distance at 300-500 knots over the ground, straight on.

## Results

| Route | At 00:19:29 | Down at 00:19:29 | 8 s later | Acceleration | To the sea | Distance on |
|---|---|---|---|---|---|---|
| red route (constant true track) | 37.7501°S, 88.8898°E | 4,418 ft/min | 14,941 ft/min | 0.68 g | 48-144 s | 4-20 NM |
| cyan route (great circle) | 38.1906°S, 88.0878°E | 4,449 ft/min | 14,969 ft/min | 0.68 g | 48-144 s | 4-20 NM |

The ATSB gives wider ranges (2,900-15,200 ft/min, then 13,800-25,300 ft/min; ATSB 2017 p.101) because the track and speed at
that moment are not known; on the map's routes the answer barely moves with height or speed.

## Caveats

- The two BFOs may be affected by the terminal warming up after the power came back; the ATSB judged them usable.
- Straight on is the furthest a dive goes; a spiral or a turn ends closer to the arc. The no-pilot simulations turned.
- Engine order (ATSB fuel analysis, `sources/fuel-check.md`): the right engine stopped first; the autopilot's thrust asymmetry
  compensation keeps the aircraft straight on one engine, so a turn can only start when the second (left) engine stops, about
  00:17, and the autopilot drops out. The map's 3D view ("The last minutes") has a "Turns, no pilot" option: a left turn that
  tightens from 00:17 and ends inside the ATSB's no-pilot simulation area, "10 NM forward and 10 NM left" of the flame-out
  (ATSB, Definition of Underwater Search Areas, 2015, p.13). The simulated paths were not published as numbers, so the shape is a
  sketch; the heights are the same as "keeps speeding up".
- A pilot could have pulled out of the dive (Ulich et al. 2020; Blelly and Marchand 2023): that is the glide layer, not this one.

## Files

- `src/descent.js`, `sources/descent.json`, `layers/descent.geojson` (the layer "The descent after 00:19", in What if, off by
  default: for each route the last log-on point, the dive straight on, a thick stretch where it reaches the sea, and a dashed
  15 NM ring).
