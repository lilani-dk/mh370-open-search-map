# What if it was ditched? (owner's question, 4 December 2026)

A ditching is a controlled landing on the sea. For MH370 that means someone pulled out of the dive that the last two satellite
messages show (`sources/descent.md`), glided with no engines, and put the aircraft down on the water.

**Short answer:** from the point where the map's main routes meet the 7th arc, a glide reaches about **56 NM** if the dive was
stopped at 20,000 ft and **28 NM** from 10,000 ft (less after turns). The sea there was rough: waves of about **3.7 m**, almost
all swell from the south-west (220°), wind **17 kt** from 237°. The sun had just risen (3.9° at 00:19, 6.8° at 00:34 UTC), so a pilot
would have seen the sea. A ditching would land along the swell, here heading about **310°**, with a crosswind.
The ATSB thought a ditching unlikely (below), but it cannot be ruled out, and one published study proposes one.

## Method

`src/ditching.js`:

- the 00:19:29 points of the main routes (`sources/flight-paths.json`, red and cyan);
- glide reach: about 2.8 NM per 1,000 ft (glide ratio about 17:1; ATSB, *The Operational Search for MH370*, 2017), from
  20,000 or 10,000 ft, drawn as rings;
- the sea: the nearest point of the sea-state layer (ERA5 waves and wind at 00:19 UTC, `src/sea-state.js`); the sun with the same
  formula, at 00:19 and 15 minutes later, when a glide from 20,000 ft would end;
- the landing direction: along the swell (the usual ditching advice is to land parallel to the main swell), choosing the
  direction with the wind more ahead;
- the published point of Blelly and Marchand (2023), a reconstructed piloted glide and ditching, from `sources/likely-estimates.json`.

## Results

| Route | Reach from 20,000 / 10,000 ft | Waves | Swell | Wind | Land heading | Sun at 00:19 / 00:34 |
|---|---|---|---|---|---|---|
| red route (constant true track) | 56 / 28 NM | 3.7 m | 3.6 m from 220° | 17 kt from 237° | 310° | 3.9° / 6.8° |
| cyan route (great circle) | 56 / 28 NM | 3.6 m | 3.5 m from 221° | 17 kt from 241° | 311° | 3.3° / 6.2° |

## Why the ATSB thought it unlikely, and why it stays open

- The last two messages show a fast and speeding-up descent (`sources/descent.md`), not a glide.
- The flap section found was most likely retracted (ATSB, 2 November 2016); a ditching would normally use flaps.
- The debris is broken into many pieces, including cabin parts.
- Against that: a pilot could have pulled out of the dive (Ulich et al. 2020; Blelly and Marchand 2023), and a ditching in a
  3-4 m swell could break the aircraft up too. The weighing is in `sources/end-of-flight.md`: a glide or ditching keeps a
  few per cent there.

## Files

- `src/ditching.js`, `sources/ditching.json`, `layers/ditching.geojson` (the layer "If it was ditched", in What if, off by default).
