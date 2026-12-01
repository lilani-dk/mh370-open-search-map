# The 2014 aerial search as evidence (idea 1)

**Question.** From 18 March to 28 April 2014 aircraft searched the southern Indian Ocean in daylight for floating debris and
found none. For each possible crash latitude on the 7th arc: would the floating debris have drifted through the areas that
were searched, and so how much does the empty result count against that latitude?

## The search areas

AMSA never published its daily search areas as coordinates; they exist only as chart images. We traced them from the archived
AMSA charts (`sources/amsa-2014-traced.geojson`, method and per-day table in `sources/amsa-2014-traced.md`): the chart PDFs'
latitude/longitude ticks were fitted (plate carrée; the 18 March overview is Mercator), giving about 1-2 km on the reference
points (Perth lands 1.3-2.2 km from its true position) and about 5 km at the area edges (one chart pixel is ~4 km). The
traced areas match the areas AMSA printed on its own charts (e.g. 303,269 vs "304,000 km²" on 19 March) and, from 21 March,
the ATSB's daily searched areas within about ±10 %.

Used here: the area actually searched on 18-21 March, the planned area on 22-24, 26 and 28-31 March and 6 April (it matches
the ATSB daily figures), and the combined new ground of 31 March-5 April, counted once. 27 March is left out (no aircraft
flew). **Not available:** 1-5 April day by day and 7-28 April, because no charts were archived after JACC took over. The
search had moved north by then, so northern latitudes are in reality more ruled out than this analysis shows.

## Method (`src/aerial-2014.js`)

Forward drift from the ATSB reference 7th arc (`src/surface-drift.js`: OSCAR currents, MERRA-2 wind, windage 0.5-2.5 %, eddy
random walk; 20-40°S every 0.25°, 30 km either side, 1,200 particles per latitude). For each latitude and traced day: the
share of particles inside that day's area at 06 UTC (mid-search). The debris field counts as found that day with probability
POD x share; the chance it was missed on every day is the product. AMSA's own detection probabilities were never published,
so POD is an assumption: 0.5, with 0.25 and 0.75 as checks.

## What we found (POD 0.5)

- **30-33°S: strongly disfavoured.** The debris would have been under the 28-31 March searches near Broken Ridge (up to 94 % of
  it inside one day's area); the chance the field was missed is only 9-34 %. This matches CSIRO, who had AMSA's real polygons:
  the aerial search "effectively ruled out crash sites north of (about) 33°S" and "had a fairly high chance of detecting a
  debris field ... at least for the section near Broken Ridge that was searched from 28 March to 1 April".
- **35.5-37°S: the aerial search says nothing.** Debris from there was almost never inside a searched area (at most 6 % on any
  day); missed 97-100 %. This is the stretch of our suggested area and of the French satellite objects, and matches CSIRO's
  "ineffectively searched latitudes south of 34°S".
- **38-40°S** was flown over in the first days (18-19 March, the original far-south area): missed 51-65 %.
- **21-29°S**: partly, mostly in early April: missed 49-86 % (more ruled out in reality, see above).

The same pattern holds for POD 0.25 and 0.75 (`sources/aerial-2014.json`). In the map's Evidence tab this is the switch
"2014 aerial search (traced charts)"; the traced daily areas are the layer "2014 aerial search areas (traced)".
