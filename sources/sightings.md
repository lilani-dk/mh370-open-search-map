# The 2014 satellite sightings, tested by drift

**Question.** In March 2014 five countries published satellite images of "possible MH370 debris". None was ever identified.
Could any of them have been debris from the 7th arc, and if so, from which part of it?

## The sightings (positions as published)

| Sighting | Image | Position | Quality |
|---|---|---|---|
| Australia (DigitalGlobe): two objects, ~24 m and ~5 m | 16 Mar | ~44.0°S 90.6°E | derived (AMSA gave only "185 km south-east of the original area"; the often-quoted 44.03°S 90.58°E has no primary source we could find) |
| China (Gaofen-1): one object ~22 x 13 m | 18 Mar ~04Z | 44°57'S 90°13'E = 44.950°S 90.217°E | exact (SASTIND via [Huanqiu](https://world.huanqiu.com/article/2014-03/4923468.html); English reports of "44.57, 90.13" are a mis-conversion) |
| France (radar) | ~21 Mar | 34-35.5°S, 90-92°E | approximate box ([Global News](https://globalnews.ca/news/1225257/malaysia-airlines-flight-mh370-french-satellite-spots-possible-debris/)) |
| France (Pléiades): 70 objects in four scenes, 12 rated "probably man-made" | 23 Mar ~04Z | 34.4-35.4°S, 90.4-91.4°E, every object exact | exact ([Geoscience Australia 2017](https://web.archive.org/web/2018id_/https://www.atsb.gov.au/media/5773373/mh370_satellite-imagery-geoscienceaust-report.pdf), Tables 1-4) |
| Malaysia/Airbus 122 objects, Thailand (THEOS), Japan | 23-26 Mar | only distances from Perth | not testable |

The southern sightings (43-45°S) were searched by aircraft from 20 to 27 March with no result. The French detections near the
arc were "never searched by air" (ATSB, The Operational Search for MH370, 2017, pp.23-24).

## Method

Forward drift from the ATSB reference 7th arc at 00:19 UTC on 8 March 2014 (`src/surface-drift.js`): the same open model as
`sources/drift.md` (OSCAR currents, MERRA-2 wind, eddy random walk), 20-40°S every 0.25°, 30 km either side, windage 0.5, 1,
1.5 and 2.5 %, 400 particles per start, daily positions to 29 April. For each sighting (`src/sightings.js`): the share of
particles from each arc latitude within 50 km of the object(s) at the image time (100 km for the derived Australian position;
inside the box for the French radar).

## What we found

- **The Australian (16 March) and Chinese (18 March) objects cannot be MH370 debris.** No particle from anywhere on the arc,
  20-40°S, gets to 44-45°S in 8-10 days. This agrees with the empty aerial searches there.
- **The French detections near the arc point to one stretch.** The 12 "probably man-made" Pléiades objects can only be reached
  from **34.5-36.5°S** (mean **35.3°S**); all 70 objects give 34.5-37°S (mean 35.4°S); the French radar box gives 34.5-36.75°S
  (best 35.5°S). The Pléiades result is the same for search radii of 25, 50 and 100 km and for every windage (mean
  35.30-35.39°S).
- **It agrees with CSIRO** (Griffin et al., Part III, 2017), who drifted the same Pléiades objects with a different model and
  got 35.6°S 92.8°E. Two models, same answer.

## What it means, and what it does not

- The two far-south sightings can be set aside: they were not from MH370 if MH370 ended anywhere on the arc.
- The French objects were never identified. *If* some were aircraft debris, the aircraft ended near 35.3°S, the latitude of our
  suggested area. Our suggestion already leaned on CSIRO's Pléiades analysis, so this is a check, not new evidence; the
  French radar detection is a second, independent sensor pointing the same way, but its published position is only a box.
- Ocean Infinity's 2018 search covered CSIRO's point (35.6°S 92.8°E) and found nothing; the unsearched ground nearby is what
  our suggestion is about.

## Reproduce

```
node src/surface-drift.js && node src/sightings.js && node src/sightings-layer.js && node src/build-web.js
```
The sighting positions, quotes and sources are in `sources/satellite-sightings-2014.json`.
