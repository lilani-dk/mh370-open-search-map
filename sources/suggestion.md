# Our suggestion: where to look next

*Frederik Lilani and Claude, 30 November 2026. Our assessment, not an official estimate.*

## The suggestion

- **Area:** about 2,800 km² at **35.4–36.0°S, 92.7–93.4°E**, east of the 7th arc (layer `our-suggestion`).
- **Starting point:** **35.69°S 93.03°E**, about 63 km (34 NM) east of the 7th arc.

## How we got there

1. All published end-point estimates with a source were put on one grid (`src/residual.js`, `sources/residual-config.json`):
   the DST Group satellite analysis, the CSIRO drift study, the Independent Group (2020) and Blelly & Marchand (2023).
   The WSPR claims get no weight: our pre-registered blind test of the method found no signal.
2. Each cell was reduced by how well it has been searched. Detection is 95% for 2014–17, as the ATSB states, lowered to
   80% on the steepest 2,510 km² where the ATSB rated complex seabed at 50–90% (see `sources/terrain.md`), and an assumed
   80% for the 2018 Ocean Infinity boxes.
3. We reran this with ten different assumptions (`src/cases.js`), dropping one estimate at a time, doubling the
   satellite weight, widening the arc band, and changing the detection rates.
4. The area is where the top half of the remaining probability falls in at least 8 of the 10 runs (`src/suggestion.js`).
   The starting point is the cell in that area where the default run leaves the most.

## Why there

- **It has hardly been searched.** About 2% of the area lies inside the 2014–17 sonar coverage and about 1% inside the
  2018 site boxes. It lies outside the ±25 NM band both searches concentrated on.
- **Two different kinds of evidence point there.** One is ocean drift: where debris washed up and when (CSIRO's most
  likely point is 35.6°S 92.8°E). The other is a pilot-controlled glide after the engines stopped, which could carry the
  aircraft further from the arc than the 25 NM assumed for an uncontrolled descent (Blelly & Marchand: 35.70°S 93.03°E).
- **It holds up.** The area stays in the top half in at least 8 of 10 runs. Only when the satellite analysis is used alone
  does the answer move, to about 38.0°S 88.2°E (see `sources/sensitivity.md`).

## What could make it wrong

- **It may already have been searched.** About 72% of the area lies inside the zone Ocean Infinity described for its
  2025–27 search (33–36°S, out to ~45 NM from the arc). Ocean Infinity searched about 7,571 km² of that zone in 2025–26
  without a find, but no map of where has been published. If that included this area, it drops sharply.
- **It leans on two estimates.** The point is almost exactly Blelly & Marchand's own estimate, and the area depends on
  CSIRO's drift result. That result assumes some objects in the March 2014 Pleiades satellite images were aircraft debris,
  which was never confirmed. Without the drift evidence, the satellite data alone points elsewhere.
- **The glide scenario is contested.** The official analysis favoured an uncontrolled end of flight close to the arc. If
  that is right, an area this far from the arc is less likely, and the gaps along the arc matter more.
- **Simplifications.** The model spreads CSIRO's estimate as a circle, while CSIRO describes an area east of and parallel
  to the arc. The 80% detection rate for 2018 is our assumption.

## What would settle it

1. **Publish the 2025–26 coverage.** Malaysia or Ocean Infinity could publish a map of the 7,571 km² already searched.
   That alone would tell whether this area is still open.
2. **Search it in the current campaign.** If it is not covered, this area would be a strong use of part of the 7,428 km²
   still under contract to June 2027.

Everything above can be rerun and changed: `node src/suggestion.js`.
