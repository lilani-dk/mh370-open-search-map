# The 2014 satellite sightings, tested by drift

**Question.** In March 2014 five countries published satellite images of "possible MH370 debris". None was ever identified.
Could any of them have been debris from the 7th arc, and if so, from which part of it?

## The sightings (positions as published)

| Sighting | Image | Position | Quality |
|---|---|---|---|
| Australia (DigitalGlobe): two objects, ~24 m and ~5 m | 16 Mar 04:16Z | object 1: 43°58'34"S 90°57'37"E; object 2: 44°03'02"S 91°13'27"E | exact (printed on the two Australian Defence/AGO sheets AMSA published on 20 March: [object 1](https://web.archive.org/web/20150210232041id_/http://www.amsa.gov.au/media/incidents/images/DIGO_00718_01_14.jpg), [object 2](https://web.archive.org/web/20150210232444id_/http://www.amsa.gov.au/media/incidents/images/DIGO_00718_02_14.jpg); "16 Mar 2014 0416Z/1216Local © DigitalGlobe") |
| China (Gaofen-1): one object ~22 x 13 m | 18 Mar ~04Z (see note) | 44°57'S 90°13'E = 44.950°S 90.217°E | exact (SASTIND via [Huanqiu](https://world.huanqiu.com/article/2014-03/4923468.html); English reports of "44.57, 90.13" are a mis-conversion) |
| France (radar) | ~21 Mar | 34-35.5°S, 90-92°E | approximate box ([Global News](https://globalnews.ca/news/1225257/malaysia-airlines-flight-mh370-french-satellite-spots-possible-debris/)) |
| France (Pléiades): 70 objects in four scenes, 12 rated "probably man-made" | 23 Mar ~04Z | 34.4-35.4°S, 90.4-91.4°E, every object exact | exact ([Geoscience Australia 2017](https://web.archive.org/web/2018id_/https://www.atsb.gov.au/media/5773373/mh370_satellite-imagery-geoscienceaust-report.pdf), Tables 1-4) |
| Malaysia/Airbus 122 objects, Thailand (THEOS), Japan | 23-26 Mar | only distances from Perth | not testable |

**Correction, 2026-12-01: the Australian position.** Until this date we used a derived position (~44.0°S 90.6°E, ±50 km),
worked back from China's statement that its object lay "about 120 km south by west" of the Australian ones, because we had
not found a published position. The two sheets AMSA posted on 20 March 2014 ("Satellite images - Source: Australian
Geospatial-Intelligence Organisation") print exact positions and the time: object 1 "COORDS: 43:58:34S 090:57:37E",
"Approx 24m"; object 2 "COORDS: 44:03:02S 091:13:27E", "Approx 5m"; both "16 Mar 2014 0416Z/1216Local". The old point was
29 km from object 1 and 50 km from object 2. The Chinese object is 123 km south-west of object 1, which matches China's
statement. The drift test now uses the two printed positions, 04:16Z and a 50 km radius (it was 100 km around the derived
point). The result is the same: no particle reaches them (the nearest is 434 km away).

**Note: the Chinese capture time.** SASTIND (via [Huanqiu](https://world.huanqiu.com/article/2014-03/4923468.html)) gave
"3月18日上午12点左右", about 12 o'clock on the morning of 18 March, Beijing time. Xinhua's English story
([archived](https://web.archive.org/web/20140322194956/http://news.xinhuanet.com/english/china/2014-03/22/c_133206426.htm))
rendered it "around 12 a.m. on March 18 Beijing Time", which in English would mean midnight (16:00 UTC on 17 March). Noon
(about 04:00 UTC) is right:
- In Chinese, 上午12点 means midday. Midnight would be written 凌晨0点 or 午夜12点.
- Gaofen-1 is an optical satellite in a sun-synchronous orbit that crosses the equator at about 10:30 local time. At 90°E
  that is about 04:30 UTC (12:30 Beijing time).
- At midnight Beijing time it was about 22:00 local time at 90°E, so dark, and no optical picture could be taken. The
  published picture is a daylight image.

We use ~04Z.

The southern sightings (43-45°S) were searched by aircraft from 20 to 27 March with no result. The French detections near the
arc were "never searched by air" (ATSB, The Operational Search for MH370, 2017, pp.23-24).

## Method

Forward drift from the ATSB reference 7th arc at 00:19 UTC on 8 March 2014 (`src/surface-drift.js`): the same open model as
`sources/drift.md` (OSCAR currents, MERRA-2 wind, eddy random walk), 20-40°S every 0.25°, 30 km either side, windage 0.5, 1,
1.5 and 2.5 %, 400 particles per start, daily positions to 29 April. For each sighting (`src/sightings.js`): the share of
particles from each arc latitude within 50 km of the object(s) at the image time (inside the box for the French radar).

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
