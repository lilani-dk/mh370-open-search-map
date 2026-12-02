# Sea state on the 7th arc at the end of flight (layers/sea-state-2014.geojson)

Built by `node src/era5-sea-fetch.js` (download, needs a free Copernicus CDS account) and `node src/sea-state.js` on
2026-12-02. Numbers: `sources/sea-state-results.json`.

**Data:** ERA5 hourly reanalysis on single levels (Hersbach et al. 2020, doi:10.24381/cds.adbb2d47): significant wave height
(combined, wind waves, total swell), mean wave direction and period (0.5° grid), and 10 m wind (0.25° grid), for 8 March
2014 00:00-12:00 UTC. Values at 00:19 UTC are interpolated linearly between 00:00 and 01:00, and bilinearly in space, at
points every ~0.25° of latitude along the ATSB reference 7th arc from 20°S to 40°S. The sun's elevation uses the NOAA
low-precision formulas (about ±0.5°).

**Results (00:19 UTC, 8 March 2014):**
- Along the arc, 20-40°S: significant wave height 2.4-4.0 m (sea state 4-5, moderate to rough), mostly long swell; wind
  6-9 m/s (Beaufort 4-5). The roughest stretch was 33-37°S (about 3.9 m).
- At the end points of our route fits (`layers/flight-paths.geojson`): constant true track, 37.75°S 88.89°E: 3.7 m
  (swell 3.6 m), wind 8.6 m/s; LNAV great circle, 38.19°S 88.09°E: 3.6 m (swell 3.5 m), wind 8.6 m/s.
- Light: the sun was already above the horizon along the whole arc: about 17° at 20°S, 3-4° at our route ends near 38°S
  (just after sunrise), about 1° at 40°S.

**What it means, and what it does not:**
- A ditching attempt would have met 3.5-4 m swell near 38°S. This does not show what happened: the official reports found
  no evidence of a controlled ditching (the ATSB judged the flap debris made "a controlled ditching scenario very unlikely").
- Wave height is a model value; significant wave height is the average of the highest third of waves, and single waves can
  be about twice as high.
- The same morning, cloud covered most of the arc at 27.5-40°S (see `sources/visibility-2014.md`), so daylight did not mean
  that satellites could see the sea.

Contains modified Copernicus Climate Change Service information (2026). Layer CC BY 4.0.
